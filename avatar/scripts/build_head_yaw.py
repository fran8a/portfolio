"""Register the torso, reconstruct horizontal pose geometry and render a local proof."""
from __future__ import annotations

import argparse
import json
import subprocess
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageChops, ImageDraw
from scipy.interpolate import RBFInterpolator, RegularGridInterpolator
from scipy.ndimage import gaussian_filter
from scipy.optimize import isotonic_regression, least_squares
from scipy.spatial import Delaunay
from scipy.spatial.transform import Rotation

AVATAR = Path(__file__).resolve().parents[1]
REFERENCES = AVATAR / "originals/references"
LANDMARKS = AVATAR / "metadata/facial-landmarks.json"
OUTPUT = AVATAR / "metadata/head-yaw.json"
W, H = 1312, 1199
ANGLES = (-15,-10,-5,0,5,10,15)
POSE_NAMES = ("head-right-15","neutral","head-left-15")
STABLE_INDICES = [6,1,2,4,5,168,195,197,33,133,263,362,61,291,152,199,98,327,50,280,10]
SURFACE_IDS = [10,54,67,284,297,109,338,151,9,8,6,1,2,4,5,168,195,197,
               33,133,263,362,159,145,386,374,70,105,107,336,334,300,
               61,291,0,13,14,17,40,270,84,314,152,199,175,98,327,50,280,
               116,345,123,352,187,411,127,356,234,454,58,288,172,397,136,365,
               132,361,150,379,176,400]
# Center and blend ellipse on the native prepared anatomy.
FEATURES = {
    "eyeRight":(550,420,66,33), "eyeLeft":(750,420,66,33),
    "browRight":(540,371,79,24), "browLeft":(767,371,79,24),
    "mouth":(655,620,135,65),
}


def smooth(x):
    t = np.clip(x,0,1)
    return t*t*(3-2*t)


def read_rgba(path):
    return np.asarray(Image.open(path).convert("RGBA"))


def similarity(points,q):
    scale,angle,tx,ty=q
    c,s=np.cos(angle),np.sin(angle)
    return points @ (scale*np.array([[c,s],[-s,c]])) + [tx,ty]


def registration(neutral, turned, neutral_manual, manual):
    # Sample shirt edges where no moving face or ear can enter the fit.
    columns=[125,175,225,275,325,375,940,990,1040,1090,1140,1190]
    def shoulder_edge(image):
        visible=image[805:,:,3]>128
        return np.where(visible.any(axis=0),805+visible.argmax(axis=0),H)
    source=np.c_[columns,shoulder_edge(turned)[columns]].astype(float)
    collar=["rightCollar","leftCollar","collarCenter"]
    target_collar=np.array([neutral_manual["neck"][key] for key in collar])
    source_collar=np.array([manual["neck"][key] for key in collar])
    curve=shoulder_edge(neutral)
    def error(q):
        edge=similarity(source,q)
        y=np.interp(edge[:,0],np.arange(W),curve)
        collar_error=(similarity(source_collar,q)-target_collar).ravel()
        return np.r_[edge[:,1]-y,collar_error*.6,(q[0]-1)*120,(q[1])*160]
    opt=least_squares(error,[1,0,0,0],loss="soft_l1",f_scale=4,
                      bounds=([.975,-.022,-30,-24],[1.025,.022,30,24]))
    return opt.x,float(np.sqrt(np.mean(error(opt.x)**2)))


def face_fit(neutral_xyz, registered):
    center=neutral_xyz[2]
    xyz=neutral_xyz[STABLE_INDICES]-center
    target=registered[STABLE_INDICES]
    def error(q):
        transform=Rotation.from_euler("YXZ",q[:3]).as_matrix()
        return (((xyz@transform.T)[:,:2]*q[3]+q[4:])-target).ravel()
    q=least_squares(error,[0,0,0,1,*registered[2]],loss="soft_l1",f_scale=4.5,
                    bounds=([-1.35,-.35,-.35,.8,390,430],[1.35,.35,.35,1.25,955,660])).x
    return q,float(np.sqrt(np.mean(error(q)**2)))


def dedupe(points,deltas,distances,point,delta,regularization=1.):
    if not points or float(np.min(np.linalg.norm(np.asarray(points)-point,axis=1))) > 6:
        points.append(np.asarray(point,dtype=float))
        deltas.append(np.asarray(delta,dtype=float))
        distances.append(regularization)


class YawModel:
    def __init__(self):
        self.data=json.loads(LANDMARKS.read_text(encoding="utf-8"))["poses"]
        self.images={name:read_rgba(REFERENCES/(name+".png")) for name in POSE_NAMES}
        self.xyz=np.array(self.data["neutral"]["pointsXYZ"],dtype=float)
        self.xyz[:,2]*=W
        self.xy=self.xyz[:,:2]
        self.manual=self.data["neutral"]["manualXY"]
        self.fields={}
        self.metrics={}
        for sign,name in [(-1,POSE_NAMES[0]),(1,POSE_NAMES[-1])]:
            self.fields[sign],self.metrics[name]=self._field(name)
        self.vertices=self._scaffold()
        self.delaunay=Delaunay(self.vertices)

    def _field(self,name):
        source=self.data[name]
        q,shoulder_error=registration(self.images["neutral"],self.images[name],
                                      self.manual,source["manualXY"])
        registered=similarity(np.array(source["pointsXYZ"])[:,:2],q)
        fitted,face_error=face_fit(self.xyz,registered)
        signed_yaw=fitted[0]
        # Use the relative depth differences of the two measured poses.
        # Only the horizontal angle is normalized, so neither camera roll nor
        # the reference's downward pitch is imported into the headX control.
        fraction=min(1.12,np.sin(np.radians(15))/abs(np.sin(signed_yaw)))
        pivot=self.xyz[2]
        full=Rotation.from_euler("YXZ",fitted[:3]).as_matrix()
        yaw=Rotation.from_euler("Y",signed_yaw).as_matrix()
        removal=((self.xyz-pivot)@(full-yaw).T)[:,:2]*fitted[3]
        displacement=(registered-self.xy-removal)*fraction
        # Topology correspondences at the occluding oval are noisier than the
        # ridge, canthi and lips. Their vector is retained with softer fitting.
        P,D,S=[],[],[]
        for i in SURFACE_IDS:
            d=displacement[i]
            regular=.19 if i in (127,356,234,454,58,288,132,361) else .035
            dedupe(P,D,S,self.xy[i],d,regular)
        for group in ("hair","neck","earLeft","earRight"):
            src=self.manual[group]
            dst=source["manualXY"].get(group)
            for key,point in src.items():
                point=np.asarray(point,dtype=float)
                if group=="neck" and ("Collar" in key or key=="collarCenter"):
                    delta=np.zeros(2)
                elif group=="neck" and "JawJoin" in key:
                    # The visible edge at this height changes anatomical
                    # identity in the profile. Neighboring jaw controls guide it.
                    continue
                elif dst and key in dst:
                    delta=(similarity(np.array([dst[key]]),q)[0]-point)*fraction
                    if group=="hair" and key in ("fringeCenter","leftTemple","rightTemple"):
                        delta*=.72
                elif group.startswith("ear"):
                    # The hidden ear follows the far cheek tangent, not a
                    # hallucinated corresponding ear landmark.
                    rim=(dst or {}).get("visibleRim")
                    offset=np.array([(-1 if point[0]>655 else 1)*44,5])
                    if rim and key=="outer":
                        offset=similarity(np.array([rim]),q)[0]-point
                    delta=offset*fraction
                else:
                    continue
                dedupe(P,D,S,point,delta,.08 if group in ("neck","earLeft","earRight") else .13)
        anchors=[(0,0),(330,30),(980,30),(W,0),(300,240),(1020,240),
                 (0,535),(280,525),(1050,525),(W,535),(0,790),(350,802),(962,802),(W,790),
                 (0,866),(435,856),(505,877),(570,901),(655,922),(740,901),(805,877),(880,856),
                 (W,866),(0,H),(W,H)]
        for xy in anchors:
            dedupe(P,D,S,xy,[0,0],.035)
        rbf=RBFInterpolator(np.array(P)/100,np.array(D),smoothing=np.array(S),kernel="thin_plate_spline")
        def raw(points):
            points=np.asarray(points,dtype=float)
            x,y=points.T
            side=smooth((x-300)/112)*smooth((1012-x)/112)
            collar=865+64*np.exp(-((x-655)/123)**2)
            falloff=smooth((collar-y)/104)
            return rbf(points/100)*(side*falloff)[:,None]
        # Occluding cheek/ear correspondences can otherwise swap horizontal
        # order. Solve for an order-preserving row map near those contours.
        # Keep the interior landmarks heavier than the occlusion boundaries.
        gx,gy=np.linspace(0,W,133),np.linspace(0,H,121)
        xx,yy=np.meshgrid(gx,gy)
        field=raw(np.c_[xx.ravel(),yy.ravel()]).reshape(len(gy),len(gx),2)
        weights=1+7*np.exp(-((gx-655)/139)**4)
        weights[[0,-1]]=100
        for j,row in enumerate(field[:,:,0]):
            target=gx+row
            for _ in range(3):
                target=isotonic_regression(target-.42*gx,weights=weights).x+.42*gx
                target=1.9*gx-isotonic_regression(1.9*gx-target,weights=weights).x
            field[j,:,0]=target-gx
        field[:,:,0]=gaussian_filter(field[:,:,0],(1.15,1.18),mode="nearest")
        field[:,:,1]=gaussian_filter(field[:,:,1],(1.15,1.18),mode="nearest")
        # Pin skin before the shirt's U-shaped cutout. At the outer collar
        # it meets the neck above the centerline and needs a shorter falloff.
        collar=778+110*np.exp(-((xx-655)/132)**4)
        field*=smooth((collar-yy)/64)[...,None]
        interpolate=RegularGridInterpolator((gy,gx),field,bounds_error=False,fill_value=0)
        def evaluate(points):
            return interpolate(np.asarray(points)[:,::-1])
        metrics={"torsoSimilarity":q.round(6).tolist(),"torsoRmsPx":round(shoulder_error,3),
                 "estimatedReferenceYawDeg":round(float(-np.degrees(signed_yaw)),2),
                 "landmarkFitRmsPx":round(face_error,3),"normalizedMotionFraction":round(fraction,4),
                 "sourceNoseMotionPx":(registered[1]-self.xy[1]).round(2).tolist()}
        return evaluate,metrics

    def _scaffold(self):
        points=[]
        for x in (0,300,380,440,500,550,600,655,710,760,810,870,930,1010,W):
            for y in (0,80,165,245,310,365,412,449,502,563,619,685,739,790,835,875,922,H):
                points.append((x,y))
        fine=[self.xy[i] for i in SURFACE_IDS]
        fine.extend(point for group in self.manual.values() for point in group.values())
        for cx,cy,rx,ry in FEATURES.values():
            fine.extend([(cx,cy),(cx-rx,cy),(cx+rx,cy),(cx,cy-ry),(cx,cy+ry)])
        for point in fine:
            distances=np.linalg.norm(np.asarray(points)-point,axis=1)
            if float(distances.min())>16:
                points.append(tuple(point))
        return np.array(points,dtype=float)

    def _pose(self,angle):
        delta=self.fields[-1 if angle<0 else 1](self.vertices)*abs(np.sin(np.radians(angle))/np.sin(np.radians(15)))
        points=self.vertices+delta
        # Rigid detail inside the eye aperture follows its local tangent plane.
        # The eyelids, mouth and surrounding face retain the shared warp.
        feature_data={}
        for name,(cx,cy,rx,ry) in FEATURES.items():
            center=np.array([cx,cy],dtype=float)
            samples=center+np.array([[0,0],[-rx*.55,0],[rx*.55,0],[0,-ry*.58],[0,ry*.58]])
            observed=samples+self.fields[-1 if angle<0 else 1](samples)*abs(np.sin(np.radians(angle))/np.sin(np.radians(15)))
            ux=(observed[2]-observed[1])/(rx*1.1)
            vy=(observed[4]-observed[3])/(ry*1.16)
            theta=np.arctan2(ux[1]-vy[0],ux[0]+vy[1])
            dx,dy=observed[0]-center
            sx=float(np.clip(np.linalg.norm(ux),.76,1.23))
            sy=float(np.clip(np.linalg.norm(vy),.85,1.18))
            feature_data[name]=[float(dx),float(dy),float(theta),sx,sy]
        return points,feature_data

    def poses(self):
        triangles=self.delaunay.simplices
        neutral=self.vertices
        def edges(points):
            a,b,c=points[triangles].transpose(1,0,2)
            return np.stack((b-a,c-a),axis=2)
        source=edges(neutral)
        inverse=np.linalg.inv(source)
        poses={}
        metrics={}
        for angle in range(-15,16):
            points,features=self._pose(angle)
            jacobian=edges(points)@inverse
            stretch=np.linalg.svd(jacobian,compute_uv=False)
            determinants=np.linalg.det(jacobian)
            metrics[str(angle)]={"inverted":int(np.sum(determinants<=0)),
                                 "areaMin":round(float(determinants.min()),4),
                                 "areaMax":round(float(determinants.max()),4),
                                 "minSingular":round(float(stretch[:,1].min()),4),
                                 "maxSingular":round(float(stretch[:,0].max()),4)}
            if angle in ANGLES:
                poses[str(angle)]={"xy":points.round(5).tolist(),"features":features}
        segments={}
        for a,b in zip(ANGLES,ANGLES[1:]):
            first=edges(np.array(poses[str(a)]["xy"]))@inverse
            last=edges(np.array(poses[str(b)]["xy"]))@inverse
            constant=np.linalg.det(first)
            quadratic=np.linalg.det(last-first)
            linear=np.linalg.det(last)-constant-quadratic
            critical=np.divide(-linear,2*quadratic,out=np.zeros_like(linear),where=quadratic>0)
            critical=np.clip(critical,0,1)
            center=constant+linear*critical+quadratic*critical**2
            minimum=np.minimum(np.minimum(constant,np.linalg.det(last)),center)
            segments[f"{a}:{b}"]=round(float(minimum.min()),5)
        return {"canvas":[W,H],"angles":list(ANGLES),"vertices":neutral.round(5).tolist(),
                "triangles":triangles.tolist(),"poses":poses,"fit":self.metrics,"quality":metrics,
                "minimumInterpolatedAreaRatio":segments}


def draw_pose(texture,source,target,triangles):
    alpha=texture[:,:,3:4].astype(np.float32)/255
    pixels=np.concatenate((texture[:,:,:3]*alpha,alpha*255),axis=2)
    xmap=np.full((H,W),-1,dtype=np.float32)
    ymap=xmap.copy()
    for tri in triangles:
        uv=source[tri].astype(np.float32)
        xy=target[tri].astype(np.float32)
        mat=cv2.getAffineTransform(xy,uv)
        x,y,w,h=cv2.boundingRect(xy)
        x0,x1=max(0,x),min(W,x+w)
        y0,y1=max(0,y),min(H,y+h)
        if x1<=x0 or y1<=y0:
            continue
        inside=np.zeros((y1-y0,x1-x0),dtype=np.uint8)
        poly=np.rint((xy-[x0,y0])*256).astype(np.int32)
        cv2.fillConvexPoly(inside,poly,1,shift=8)
        yy,xx=np.mgrid[y0:y1,x0:x1]
        select=inside.astype(bool)
        for a,out in enumerate((xmap,ymap)):
            out[y0:y1,x0:x1][select]=(mat[a,0]*xx+mat[a,1]*yy+mat[a,2])[select]
    values=cv2.remap(pixels,xmap,ymap,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
    a=values[:,:,3:4]
    rgb=np.divide(values[:,:,:3]*255,a,where=a>.4,out=np.zeros_like(values[:,:,:3]))
    return np.dstack((rgb.clip(0,255),a)).round().astype(np.uint8)


def proof(report,model,output):
    output.mkdir(parents=True,exist_ok=True)
    src=np.array(report["vertices"])
    triangles=np.array(report["triangles"])
    original=read_rgba(AVATAR/"previews/neutral.png")
    manifest=json.loads((AVATAR/"metadata/assets-manifest.json").read_text(encoding="utf-8"))
    assets={item["name"]:item for item in manifest["assets"]}
    def plate(item):
        with Image.open(AVATAR/item["fullCanvas"]) as im:
            return im.convert("RGBA")
    torso=plate(assets["Torso_and_Shoulders"])
    moving=Image.new("RGBA",(W,H))
    for asset in sorted((item for item in assets.values() if item["neutralVisible"]),
                        key=lambda item:item["renderOrder"]):
        if asset["name"]=="Torso_and_Shoulders":
            continue
        layer=plate(asset)
        if asset["mask"]:
            mask=plate(assets[asset["mask"]]).getchannel("A")
            layer.putalpha(ImageChops.multiply(layer.getchannel("A"),mask))
        moving.alpha_composite(layer)
    textures=np.asarray(moving)
    def at(angle):
        if angle==0:
            return original
        target,_=model._pose(angle)
        art=Image.fromarray(draw_pose(textures,src,target,triangles))
        return np.asarray(Image.alpha_composite(torso,art))
    def composite(frame,size,shade="#252e3b"):
        im=Image.fromarray(frame)
        im.thumbnail((size,size),Image.Resampling.LANCZOS)
        background=Image.new("RGBA",(size,size),shade)
        background.alpha_composite(im,((size-im.width)//2,(size-im.height)//2))
        return background.convert("RGB")
    contact=Image.new("RGB",(1400,574),"#1d2630")
    draw=ImageDraw.Draw(contact)
    for i,angle in enumerate(ANGLES):
        image=at(angle)
        Image.fromarray(image).save(output/f"pose_{angle:+03d}.png")
        contact.paste(composite(image,200),(i*200,20))
        draw.text((i*200+9,5),f"{angle:+d}°",fill="white")
    for i,name in enumerate(POSE_NAMES):
        image=model.images[name]
        if name!="neutral":
            q=model.metrics[name]["torsoSimilarity"]
            matrix=similarity(np.eye(2),[q[0],q[1],0,0]).T
            transform=np.c_[matrix,q[2:]]
            image=cv2.warpAffine(image,transform,(W,H))
        x=175+i*415
        contact.paste(composite(image,324),(x,250))
        estimate=0 if name=="neutral" else model.metrics[name]["estimatedReferenceYawDeg"]
        draw.text((x+7,232),f"{name} / giro estimado {estimate:+.1f}°",fill="white")
    contact.save(output/"poses-y-referencias.jpg",quality=94,subsampling=0)
    from imageio_ffmpeg import get_ffmpeg_exe

    command=[get_ffmpeg_exe(),"-hide_banner","-loglevel","error","-y","-f","rawvideo","-pix_fmt","rgb24",
             "-s","480x480","-r","24","-i","-","-c:v","libx264","-crf","17",
             "-pix_fmt","yuv420p","-movflags","+faststart",str(output/"giro-continuo.mp4")]
    with subprocess.Popen(command,stdin=subprocess.PIPE) as clip:
        for frame in range(96):
            angle=float(15*np.sin(frame*2*np.pi/96))
            clip.stdin.write(composite(at(angle),480).tobytes())
        clip.stdin.close()
        if clip.wait():
            raise RuntimeError("El codificador local no pudo crear el MP4.")


def main():
    cli=argparse.ArgumentParser()
    cli.add_argument("--proof",type=Path)
    cli.add_argument("--model",type=Path,default=OUTPUT)
    args=cli.parse_args()
    model=YawModel()
    report=model.poses()
    print(json.dumps(report["fit"],indent=2))
    extremes={i:report["quality"][i] for i in ("-15","0","15")}
    print(json.dumps(extremes,indent=2))
    if (any(item["inverted"] or item["minSingular"]<.24 or item["maxSingular"]>2.4
            for item in report["quality"].values()) or min(report["minimumInterpolatedAreaRatio"].values())<=0):
        raise RuntimeError("Deformación fuera de tolerancia. Revisar los controles antes de exportar.")
    args.model.write_text(json.dumps(report,separators=(",",":"))+"\n",encoding="utf-8")
    if args.proof:
        proof(report,model,args.proof)


if __name__=="__main__":
    main()
