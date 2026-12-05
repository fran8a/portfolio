from __future__ import annotations

import argparse
import base64
import json
import math
import re
from bisect import bisect_right
from pathlib import Path
from xml.etree import ElementTree as XML

AVATAR = Path(__file__).resolve().parents[1]
SOURCE = AVATAR / "rive/source"
MANIFEST = json.loads((AVATAR / "metadata/assets-manifest.json").read_text(encoding="utf-8"))
ASSETS = {item["name"]: item for item in MANIFEST["assets"]}
LANDMARKS = json.loads((AVATAR / "metadata/facial-landmarks.json").read_text(encoding="utf-8"))
GUIDES = json.loads((AVATAR / "metadata/mesh-guides.json").read_text(encoding="utf-8"))
W, H = (MANIFEST["canvas"][axis] for axis in ("width", "height"))
PIVOT = GUIDES["headPivot"]
GAZE_X = MANIFEST["validatedGazeDeltas"]["right"][0]
GAZE_Y = MANIFEST["validatedGazeDeltas"]["down"][1]
PROPERTIES = {
    "lookX": ("Number",0), "lookY": ("Number",0), "headX": ("Number",0),
    "headY": ("Number",0), "headTilt": ("Number",0), "isHovered": ("Boolean",False),
    "reducedMotion": ("Boolean",False), "breathing": ("Boolean",True),
    "react": ("Trigger",None), "blink": ("Trigger",None),
}


def val(value):
    if isinstance(value,bool):
        return str(value).lower()
    if isinstance(value,float):
        return f"{value:.5f}".rstrip("0").rstrip(".")
    return str(value)


def element(parent, tag, **attrs):
    return XML.SubElement(parent,tag,{k:val(v) for k,v in attrs.items()})


def smooth(t):
    t = min(1,max(0,t))
    return t*t*(3-2*t)


def varuint(values):
    data = bytearray()
    for value in values:
        while value > 127:
            data.append((value & 127) | 128)
            value >>= 7
        data.append(value)
    return base64.b64encode(data).decode("ascii")


def add_key(keys,obj,key,frame,value,eased=True):
    keys.setdefault(obj.get("id"),{}).setdefault(key,[]).append((frame,value,eased))


def sample_rows(rows,x,key):
    columns = [p["x"] for p in rows]
    index = max(0,min(len(rows)-2,bisect_right(columns,x)-1))
    a,b = rows[index:index+2]
    weight = max(0,min(1,(x-a["x"])/(b["x"]-a["x"])))
    if key == "upper":
        return a["open"][0]*(1-weight)+b["open"][0]*weight
    if key == "lower":
        return a["open"][1]*(1-weight)+b["open"][1]*weight
    return a[key]*(1-weight)+b[key]*weight


class Scene:
    def __init__(self):
        self.next_id = 1
        self.doc = XML.Element("Rive",{"version":"1","kind":"fragment"})
        self.images = {}
        self.data = {}

        self.art = self.obj(self.doc,"Artboard","Avatar",width=W,height=H)
        self.machine = self.obj(self.art,"StateMachine","AvatarController")
        self.vm = self.obj(self.doc,"ViewModel","AvatarViewModel")
        self.default = self.obj(self.vm,"ViewModelInstance","Neutral",exports=True)
        self.vm.set("defaultInstanceId",self.id(self.default))
        for name,(kind,initial) in PROPERTIES.items():
            prop = self.obj(self.vm,"ViewModelProperty"+kind,name)
            self.data[name] = self.id(prop)
            attrs = {"viewModelPropertyId": self.id(prop)}
            if initial is not None:
                attrs["propertyValue"] = initial
            element(self.default,"ViewModelInstance"+kind,**attrs)
        self.art.attrib.update(defaultStateMachineId=self.id(self.machine),
                             viewModelId=self.id(self.vm),viewModelInstanceId=self.id(self.default))
        self.root = self.node(self.art,"Root")

    def obj(self,parent,tag,name=None,**attrs):
        attrs["id"] = f"0:{self.next_id}"
        self.next_id += 1
        if name is not None:
            attrs["name"] = name
        return element(parent,tag,**attrs)

    @staticmethod
    def id(node):
        return node.get("id")

    def node(self,parent,name,x=0,y=0):
        return self.obj(parent,"Node",name,x=x,y=y)

    def image(self,parent,name,opacity=1):
        item = ASSETS[name]
        if name not in self.images:
            self.images[name] = self.id(self.obj(self.doc,"ImageAsset",name,
                                                file="../../"+item["optimized"]))
        x,y = item["pivotCanvas"].values()
        px,py = item["pivotLocal"].values()
        return self.obj(parent,"Image",name,assetId=self.images[name],samplerFilter="bilinear",x=x,y=y,
                        originX=px/item["width"],originY=py/item["height"],opacity=opacity)

    def clip(self,scope,parent,side):
        mask_name = f"Eye_Mask_{side}"
        svg = AVATAR / ASSETS[mask_name]["svg"]
        path = XML.parse(svg).find("{*}path").get("d")
        tokens = re.findall(r"[MCZ]|-?\d+(?:\.\d+)?",path)
        points = [([float(tokens[1]),float(tokens[2])],None,None)]
        k = 3
        while tokens[k] == "C":
            a,b,c,d,x,y = map(float,tokens[k+1:k+7])
            start,incoming,_ = points[-1]
            points[-1] = (start,incoming,(a,b))
            points.append(([x,y],(c,d),None))
            k += 7
        # Last cubic closes at the start point, so its in-handle belongs there.
        points[0] = (points[0][0],points[-1][1],points[0][2])
        points.pop()
        source = self.obj(scope,"Shape",mask_name)
        contour = self.obj(source,"PointsPath",mask_name+" contour",isClosed=True)
        vertices = []
        for point,incoming,outgoing in points:
            def handle(coord):
                dx,dy = coord[0]-point[0],coord[1]-point[1]
                return math.atan2(dy,dx),math.hypot(dx,dy)
            angle_in,length_in = handle(incoming)
            angle_out,length_out = handle(outgoing)
            vertex = self.obj(contour,"CubicDetachedVertex",x=point[0],y=point[1],
                              inRotation=angle_in,inDistance=length_in,
                              outRotation=angle_out,outDistance=length_out)
            vertices.append((vertex,*point))
        element(parent,"ClippingShape",sourceId=self.id(source),name=mask_name)
        return vertices

    def mesh(self,image,step_x,step_y,extra_x=(),extra_y=()):
        item = ASSETS[image.get("name")]
        x,y,w,h = (item[key] for key in ("x","y","width","height"))
        px,py = item["pivotCanvas"].values()
        def grid(start,length,step,extra):
            return sorted({start,start+length,*range(start,start+length,step),
                           *(round(n,2) for n in extra if start+1 < n < start+length-1)})
        xs,ys = grid(x,w,step_x,extra_x),grid(y,h,step_y,extra_y)
        nx,ny = len(xs),len(ys)
        boundary = ([(i,0) for i in range(nx-1)] + [(nx-1,j) for j in range(ny-1)]
                    + [(i,ny-1) for i in range(nx-1,0,-1)] + [(0,j) for j in range(ny-1,0,-1)])
        interior = [(i,j) for j in range(1,ny-1) for i in range(1,nx-1)]
        indices = {point:index for index,point in enumerate(boundary+interior)}
        triangles = []
        for j in range(ny-1):
            for i in range(nx-1):
                a,b,c,d = (indices[k] for k in ((i,j),(i+1,j),(i+1,j+1),(i,j+1)))
                triangles.extend((a,b,c,a,c,d))
        mesh = self.obj(image,"Mesh","Texture mesh",triangleIndexBytes=varuint(triangles))
        vertices = []
        for i,j in boundary+interior:
            x0,y0 = xs[i],ys[j]
            kind = "ContourMeshVertex" if i in (0,nx-1) or j in (0,ny-1) else "MeshVertex"
            point = self.obj(mesh,kind,x=x0-px,y=y0-py,u=(x0-x)/w,v=(y0-y)/h)
            vertices.append((point,x0,y0))
        return vertices

    def layer(self,name):
        return self.obj(self.machine,"StateMachineLayer",name)

    def animation(self,name,duration,keys,loop=False):
        anim = self.obj(self.art,"LinearAnimation",name,duration=duration,fps=60,loopValue=int(loop))
        for oid,props in keys.items():
            target = element(anim,"KeyedObject",objectId=oid)
            for key,frames in props.items():
                prop = element(target,"KeyedProperty",propertyKey=key)
                for frame,value,eased in frames:
                    item = element(prop,"KeyFrameDouble",value=value,frame=frame,
                                   interpolationType="cubic" if eased else "linear")
                    if eased:
                        element(item,"CubicEaseInterpolator",x1=.42,y1=0,x2=.58,y2=1)
        return anim

    def bind(self,target,prop,kind):
        bindable = element(target,"BindableProperty"+kind)
        element(bindable,"DataBindContext",sourcePathIds=self.id(self.vm)+"-"+self.data[prop],
                propertyKey={"Number":636,"Boolean":634,"Trigger":686}[kind])
        return bindable

    def condition(self,transition,prop,kind,expected=None):
        comparison = element(transition,"TransitionViewModelCondition")
        left = element(comparison,"TransitionPropertyViewModelComparator")
        self.bind(left,prop,kind)
        attrs = {} if expected is None else {"value":expected}
        element(comparison,"TransitionValue"+kind+"Comparator",**attrs)

    def blend(self,prop,label,states):
        layer = self.layer(label)
        blend = self.obj(layer,"BlendState1DViewModel",x=220,y=0)
        self.bind(blend,prop,"Number")
        neutral = None
        for value,keys in zip((-1,0,1),states,strict=True):
            timeline = self.animation(f"{label} {value:+d}",1,
                        {oid:{attr:[(0,v,False)] for attr,v in props.items()} for oid,props in keys.items()})
            element(blend,"BlendAnimation1D",animationId=self.id(timeline),value=value)
            if value == 0:
                neutral = timeline
        entry = element(layer,"EntryState",x=0,y=0)
        element(entry,"StateTransition",stateToId=self.id(blend))
        stationary = self.obj(layer,"AnimationState",x=455,y=0,animationId=self.id(neutral))
        pause = element(blend,"BlendStateTransition",stateToId=self.id(stationary))
        self.condition(pause,"reducedMotion","Boolean",True)
        resume = element(stationary,"StateTransition",stateToId=self.id(blend))
        self.condition(resume,"reducedMotion","Boolean",False)

    def gaze(self,iris):
        for prop,key,amount,title in (("lookX",13,GAZE_X,"Mirada horizontal"),("lookY",14,GAZE_Y,"Mirada vertical")):
            states = [{oid:{key:base+amount*sign} for oid,base in iris[key]} for sign in (-1,0,1)]
            self.blend(prop,title,states)

    def shot(self,prop,label,duration,tracks):
        layer = self.layer(label)
        neutral = {oid:{prop:[curve[0]] for prop,curve in props.items()} for oid,props in tracks.items()}
        hold = self.animation(f"{label} neutral",1,neutral)
        active = self.animation(label,duration,tracks)
        entry = element(layer,"EntryState",x=0,y=0)
        rest = self.obj(layer,"AnimationState",x=215,y=0,animationId=self.id(hold))
        run = self.obj(layer,"AnimationState",x=435,y=0,animationId=self.id(active),reset=True)
        element(entry,"StateTransition",stateToId=self.id(rest))
        start = element(rest,"StateTransition",stateToId=self.id(run))
        self.condition(start,prop,"Trigger")
        self.condition(start,"reducedMotion","Boolean",False)
        stop = element(run,"StateTransition",stateToId=self.id(rest))
        self.condition(stop,"reducedMotion","Boolean",True)
        element(run,"StateTransition",stateToId=self.id(rest),enableExitTime=True,
                exitTimeIsPercetange=True,exitTime=100)

    def idle(self,tracks):
        layer = self.layer("Reposo")
        pose = {oid:{prop:[curve[0]] for prop,curve in props.items()} for oid,props in tracks.items()}
        hold = self.animation("Reposo quieto",1,pose)
        breathe = self.animation("Respiración",312,tracks,loop=True)
        entry = element(layer,"EntryState",x=0,y=0)
        off = self.obj(layer,"AnimationState",x=215,y=0,animationId=self.id(hold))
        on = self.obj(layer,"AnimationState",x=450,y=0,animationId=self.id(breathe),reset=True)
        element(entry,"StateTransition",stateToId=self.id(off))
        start = element(off,"StateTransition",stateToId=self.id(on),duration=220)
        self.condition(start,"breathing","Boolean",True)
        self.condition(start,"reducedMotion","Boolean",False)
        for flag,state in (("breathing",False),("reducedMotion",True)):
            stop = element(on,"StateTransition",stateToId=self.id(off),duration=220)
            self.condition(stop,flag,"Boolean",state)

    def save(self):
        if not len(self.machine):
            layer = self.layer("Neutral")
            element(layer,"EntryState")
        # The manifest is back-to-front and RML declares front-to-back.
        # Reverse the drawable siblings only; vertex and keyframe order is geometric.
        for node in self.art.iter("Node"):
            children = list(node)
            drawables = [child for child in children if child.tag in ("Node","Shape","Image")]
            ordered = iter(reversed(drawables))
            node[:] = [next(ordered) if child in drawables else child for child in children]
        XML.indent(self.doc,space="  ")
        (SOURCE/"scene.rml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n'+
                                        XML.tostring(self.doc,encoding="unicode")+"\n",encoding="utf-8")


def blink_track(scene,eyelids):
    tracks = {}
    progress = [(0,0),(2,.56),(4,.95),(5,1),(7,.52),(9,0)]
    for side,(contour,upper,lower,closed) in eyelids.items():
        rows = GUIDES["blink"][side]
        for vertex,x,y in contour:
            opening = sample_rows(rows,x,"lower")-sample_rows(rows,x,"upper")
            if opening < .06:
                continue
            closer = y < (sample_rows(rows,x,"upper")+sample_rows(rows,x,"lower"))/2
            for frame,factor in progress:
                add_key(tracks,vertex,25,frame,y+opening*factor*(.92 if closer else -.08))
        for surface,is_upper in ((upper,True),(lower,False)):
            grid = scene.mesh(surface,12,7,extra_x=(r["x"] for r in rows),
                              extra_y=(396,404,410,416,422,428,436))
            for vertex,x,y in grid:
                top,bot = sample_rows(rows,x,"upper"),sample_rows(rows,x,"lower")
                reach = max(0,bot-top)
                if is_upper:
                    travel = .93*reach*smooth((y-top+27)/27)
                else:
                    travel = -.095*reach*smooth((bot+18-y)/18)
                if abs(travel) < .065:
                    continue
                base = float(vertex.get("y"))
                for frame,factor in progress:
                    add_key(tracks,vertex,25,frame,base+travel*factor)
            for frame,alpha in [(0,0),(2,1),(7,1),(9,0)]:
                add_key(tracks,surface,18,frame,alpha)
        for frame,alpha in [(0,0),(2,0),(4,.72),(5,1),(7,.02),(9,0)]:
            add_key(tracks,closed,18,frame,alpha)
    scene.shot("blink","Parpadeo",9,tracks)


def yaw_field(pose):
    import numpy as np
    from scipy.interpolate import RBFInterpolator

    model = GUIDES["yaw"][pose]
    source = np.array(LANDMARKS["poses"]["neutral"]["pointsXYZ"])[:,:2]
    aligned = dict(zip(model["indices"],np.array(model["registeredXY"])))
    indices = [10,54,284,127,356,234,454,93,323,172,397,136,365,152,
               33,133,362,263,159,386,105,334,1,2,98,327,61,291,0,17]
    start = source[indices]
    target = np.array([aligned[i] for i in indices])
    src_hair = LANDMARKS["poses"]["neutral"]["manualXY"]["hair"]
    dst_hair = LANDMARKS["poses"][pose]["manualXY"]["hair"]
    hair = ["crown","rightOuter","leftOuter","fringeCenter"]
    src = np.array([src_hair[k] for k in hair])
    dst = np.c_[[dst_hair[k] for k in hair],np.ones(len(hair))] @ np.array(model["referenceToNeutral"]).T
    fixed = np.array([(0,0),(W-1,0),(0,650),(W-1,650),(455,848),(550,872),
                      (655,894),(760,872),(855,848),(0,H-1),(W-1,H-1)])
    control = np.vstack((start,src,fixed))
    motion = np.r_[(target-start)[:,0],(dst-src)[:,0],np.zeros(len(fixed))]
    # The asymmetric source poses set the shape. Calibrate both to a modest
    # 19 px nose displacement on the original 1312 px canvas.
    weight = 19/abs(float(aligned[2][0]-source[2][0]))
    interpolate = RBFInterpolator(control/100,motion*weight,smoothing=.04,kernel="thin_plate_spline")
    def project(points):
        output = interpolate(np.asarray(points)/100)
        return [max(-25,min(25,float(d)))*smooth((866-y)/125) for d,(_,y) in zip(output,points,strict=True)]
    return project


def pitch_values(points):
    return [(4.6*math.exp(-((x-655)/133)**2-((y-533)/136)**2) +
             2.5*math.exp(-((x-655)/260)**2-((y-475)/315)**2) -
             1.2*math.exp(-((x-655)/340)**2-((y-124)/90)**2))*smooth((860-y)/123)
            for x,y in points]


def head_tracks(scene,grids,features,tilt):
    points = [(x,y) for grid in grids for _,x,y in grid]
    feature_centers = [(x,y) for _,x,y,_,_ in features]
    def pose(field,sign,which):
        displacement = field(points+feature_centers)
        fixed = displacement[len(points):]
        keys = {}
        all_vertices = [pt for grid in grids for pt in grid]
        for (point,x,y),delta in zip(all_vertices,displacement[:len(points)],strict=True):
            # Make the face warp locally rigid around the separate ocular and
            # mouth plates so their split borders move as a continuous surface.
            for (_,cx,cy,rx,ry),d in zip(features,fixed,strict=True):
                distance = math.hypot((x-cx)/rx,(y-cy)/ry)
                blend = smooth((1.45-distance)/.55)
                delta += (d-delta)*blend
            axis,key = ("x",24) if which=="x" else ("y",25)
            keys[scene.id(point)] = {key:float(point.get(axis))+sign*delta}
        for (node,_,_,_,_),delta in zip(features,fixed,strict=True):
            axis,key = ("x",13) if which=="x" else ("y",14)
            keys[scene.id(node)] = {key:float(node.get(axis))+sign*delta}
        return keys
    neutral = lambda pts: [0]*len(pts)
    scene.blend("headX","Giro horizontal",
                (pose(yaw_field("head-right-15"),1,"x"),pose(neutral,1,"x"),
                 pose(yaw_field("head-left-15"),1,"x")))
    scene.blend("headY","Giro vertical",
                (pose(pitch_values,-1,"y"),pose(neutral,1,"y"),pose(pitch_values,1,"y")))
    scene.blend("headTilt","Inclinación",
                [{scene.id(tilt):{15:math.radians(1.7*axis)}} for axis in (-1,0,1)])


def rest_tracks(scene,torso,idle):
    tracks = {}
    for vertex,x,y in scene.mesh(torso,78,53,extra_x=(440,655,875),extra_y=(780,830,875,950,1000,1100)):
        # The collar stays in place and the shoulder cap lifts first.
        rise = 1.9*smooth((abs(x-655)-140)/280)*smooth((1140-y)/210)*smooth((y-724)/61)
        y0 = float(vertex.get("y"))
        if rise > .02:
            for frame,t in ((0,0),(128,1),(312,0)):
                add_key(tracks,vertex,25,frame,y0-rise*t)
    for frame,t in ((0,0),(128,1),(312,0)):
        add_key(tracks,idle,14,frame,PIVOT[1]-.52*t)
    scene.idle(tracks)


def reaction_tracks(scene,plate,brows,nod):
    tracks = {}
    mesh = GUIDES["mouth"]
    neutral = dict(zip(mesh["indices"],mesh["neutralXY"],strict=True))
    smile = dict(zip(mesh["indices"],mesh["smileXY"],strict=True))
    left,right = neutral[61],neutral[291]
    center = neutral[13]
    moment = [(0,0),(9,1),(20,.8),(33,.25),(49,0)]
    grid = scene.mesh(plate,20,13,extra_x=(left[0],center[0],right[0]),
                      extra_y=(587,604,center[1],628,649,673))
    for vertex,x,y in grid:
        left_lift = max(1.2,min(3.5,neutral[61][1]-smile[61][1]+1.2))
        right_lift = max(1.2,min(3.5,neutral[291][1]-smile[291][1]+1.2))
        edge = smooth((1-math.hypot((x-655)/153,(y-620)/85))/.43)
        lift = (left_lift*math.exp(-((x-left[0])/32)**2-((y-left[1])/29)**2) +
                right_lift*math.exp(-((x-right[0])/32)**2-((y-right[1])/29)**2))
        mid = neutral[0][1]-smile[0][1]
        lift += max(-.7,min(.7,mid))*math.exp(-((x-center[0])/52)**2-((y-center[1])/30)**2)
        if abs(lift*edge) < .035:
            continue
        for frame,power in moment:
            add_key(tracks,vertex,25,frame,float(vertex.get("y"))-power*lift*edge)
    for side,brow in brows.items():
        for frame,power in moment:
            add_key(tracks,brow,14,frame,float(brow.get("y"))-(2.7 if side=="Right" else 3.1)*power)
    for frame,power in [(0,0),(7,1),(18,.76),(32,.18),(49,0)]:
        add_key(tracks,nod,15,frame,math.radians(1.35)*power)
        add_key(tracks,nod,14,frame,.92*power)
    scene.shot("react","Sonrisa y saludo",49,tracks)


def make_rig(stage):
    scene = Scene()
    body = scene.node(scene.root,"BodyRig")
    torso = scene.image(body,"Torso_and_Shoulders")
    neck = scene.image(body,"Neck")
    full = stage=="full"
    idle = scene.node(scene.root,"Reposo de cabeza",*PIVOT)
    tilt = scene.node(idle,"Inclinación de cabeza")
    nod = scene.node(tilt,"Inclinación de saludo")
    head = scene.node(nod,"HeadRig",-PIVOT[0],-PIVOT[1])
    face = scene.image(head,"Face_Base")
    mouth = scene.node(head,"MouthRig")
    plate = scene.image(mouth,"Mouth_Neutral")
    features = [(mouth,655,620,153,88)]
    iris_axes = {13:[],14:[]}
    eyelids = {}
    for side in ("Right","Left"):
        eye = scene.node(head,f"EyeRig_{side}")
        features.append((eye,550 if side=="Right" else 750,420,72,37))
        scene.image(eye,"Sclera_"+side)
        clip = scene.node(eye,"Ocular aperture")
        contour = scene.clip(eye,clip,side)
        iris = scene.image(clip,"Iris_"+side)
        scene.image(clip,"Corneal_Highlights_"+side)
        for key,axis in ((13,"x"),(14,"y")):
            iris_axes[key].append((scene.id(iris),float(iris.get(axis))))
        if full:
            lid = scene.node(eye,"EyelidRig_"+side)
            upper,lower,closed = (scene.image(lid,name+"_"+side,opacity=0)
                                  for name in ("Upper_Eyelid_Open","Lower_Eyelid_Open","Eyelids_Closed"))
            eyelids[side] = (contour,upper,lower,closed)
    brows = {}
    for side in ("Right","Left"):
        brow = scene.node(head,"EyebrowRig_"+side)
        brows[side] = scene.image(brow,"Eyebrow_"+side)
        features.append((brow,540 if side=="Right" else 767,370,85,26))
    if stage!="neutral":
        scene.gaze(iris_axes)
    if full:
        blink_track(scene,eyelids)
        cols = (480,510,550,590,620,655,690,715,750,785,825)
        rows = (333,368,390,405,430,451,485,528,568,604,639,676,722,780,818,863)
        grids = [scene.mesh(face,58,52,extra_x=cols,extra_y=rows),
                 scene.mesh(neck,58,52,extra_x=cols,extra_y=rows)]
        head_tracks(scene,grids,features,tilt)
        rest_tracks(scene,torso,idle)
        reaction_tracks(scene,plate,brows,nod)
    return scene


if __name__=="__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--stage",choices=("neutral","eyes","full"),default="full")
    make_rig(cli.parse_args().stage).save()
