"""Fit the ICT-FaceKit 3D identity to three photographs and build the portrait shell."""
from __future__ import annotations

import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

from fetch_model import MODES, REV, ensure_model

ROOT = Path(__file__).resolve().parent
AVATAR = ROOT.parent
REF = AVATAR / "originals/references"
W, H = 1312, 1199
CX, CY = 655, 600
POSES = ("neutral", "head-right-15", "head-left-15")
# iBUG 68 correspondence with MediaPipe screen observations.
MP = np.array([
    234,93,132,58,172,136,150,176,152,400,379,365,397,288,361,323,454,
    70,63,105,66,107,336,296,334,293,300,
    168,6,195,1,98,97,2,326,327,
    33,160,158,133,153,144,362,385,387,263,373,380,
    61,40,37,0,267,270,291,321,314,17,84,91,78,82,13,312,308,317,14,87,
])
# These are cuts in the original projection, in pixels. The scalp is a
# volumetric envelope above this fringe, not part of the bare ICT prior.
FRINGE = [(391,378),(426,387),(451,394),(466,352),(486,313),(507,316),(531,303),
          (550,307),(570,294),(592,306),(612,286),(636,301),(659,287),(682,310),
          (702,296),(728,312),(747,290),(772,310),(794,299),(816,323),(840,335),
          (852,373),(865,407),(888,396),(925,375)]


def picture(path):
    with Image.open(path) as image:
        return np.asarray(image.convert("RGBA"))


def obj(path, topology=False):
    verts, faces = [], []
    with path.open(encoding="utf-8") as handle:
        for line in handle:
            if line.startswith("v "):
                verts.append([float(part) for part in line.split()[1:4]])
            if topology and line.startswith("f "):
                polygon = [int(corner.split("/")[0])-1 for corner in line.split()[1:]]
                faces.extend((polygon[0],polygon[i],polygon[i+1]) for i in range(1,len(polygon)-1))
    return np.asarray(verts), np.asarray(faces,dtype=np.int32)


def smooth(a):
    t=np.clip(a,0,1)
    return t*t*(3-2*t)


def project(vertices, params):
    rot=Rotation.from_rotvec(params[:3]).as_matrix()
    cam=vertices@rot.T
    image=cam[:,:2]*[params[3],-params[3]]+params[4:]
    return image,cam[:,2]*params[3],rot


def fit(cache):
    base, triangles = obj(cache/"generic_neutral_mesh.obj",True)
    landmark_file=json.loads((cache/"vertex_indices.json").read_text(encoding="utf-8"))
    indices=np.asarray(landmark_file["idx_to_landmark_verts"])
    data=json.loads((AVATAR/"metadata/facial-landmarks.json").read_text(encoding="utf-8"))["poses"]
    observations=np.array([np.asarray(data[pose]["pointsXYZ"])[MP,:2] for pose in POSES])
    basis=np.array([obj(cache/f"identity{i:03d}.obj")[0]-base for i in range(MODES)])
    base_lm=base[indices]
    basis_lm=basis[:,indices,:]
    weight=np.ones((3,68))
    weight[1:,:17]=.07  # Contour labels change physical vertex under yaw.
    weight[1:,8]=.63
    weight[:,:17]*=.67
    weight[:,17:27]*=.55
    weight[:,60:]*=.25
    weight[:,[27,28,29]]*=.56
    weight[:,[30,36,39,42,45,48,54]]*=1.4
    pose0=np.array([[0,0,0,22,652,438],[0,-.34,0,22,590,449],[0,.62,0,23,745,449]],dtype=float)
    coeff0=np.zeros(MODES)
    def params(x):
        return x[:MODES],x[MODES:].reshape(3,6)
    def residual(x):
        coef,camera=params(x)
        vertices=base_lm+np.einsum("i,ijk->jk",coef,basis_lm)
        errors=np.array([project(vertices,q)[0] for q in camera])-observations
        # 5px per coefficient keeps depth in the scan distribution where views
        # have weak triangulation. All views optimize the same identity vector.
        return np.r_[(errors*np.sqrt(weight)[...,None]).ravel(),coef*5.]
    low=np.r_[np.full(MODES,-2.5),np.tile([-.55,-1.05,-.35,12,380,240],3)]
    high=np.r_[np.full(MODES,2.5),np.tile([.55,1.05,.35,37,960,700],3)]
    result=least_squares(residual,np.r_[coeff0,pose0.ravel()],bounds=(low,high),
                         loss="soft_l1",f_scale=6,x_scale="jac",max_nfev=160)
    coef, cameras=params(result.x)
    vertices=base+np.einsum("i,ijk->jk",coef,basis)
    reprojected=np.array([project(vertices[indices],p)[0] for p in cameras])
    rms=np.sqrt(np.sum(np.linalg.norm(reprojected-observations,axis=2)**2*weight,axis=1)/weight.sum(axis=1))
    frontal,depth,rotation=project(vertices,cameras[0])
    # A small regularized identity refinement aligns the 3D surface's eye,
    # nasal and lip relief to the frontal texture. It is baked into XYZ once.
    chosen=list(range(17,60))+[0,3,5,8,11,13,16]
    loc=frontal[indices[chosen]]
    residuals=np.clip(observations[0,chosen]-loc,-18,18)
    root=np.array([[380,380],[930,380],[390,600],[925,600],[440,280],
                   [855,280],[652,155],[655,813],[470,850],[836,850]],dtype=float)
    correct=RBFInterpolator(np.vstack((loc,root))/100,
                            np.vstack((residuals,np.zeros((len(root),2)))),
                            smoothing=.15,kernel="thin_plate_spline")
    frontal+=correct(frontal/100)
    camera_points=np.column_stack((frontal[:,0]-CX,CY-frontal[:,1],depth))
    angles=[Rotation.from_matrix(project(vertices,q)[2]@rotation.T).as_euler("YXZ",degrees=True)
            for q in cameras]
    metrics={"template":"ICT FaceKit Light", "revision":REV,"identityModes":MODES,
             "activeModeL2":round(float(np.linalg.norm(coef)),3),
             "reprojectionRmsPx":dict(zip(POSES,rms.round(2).tolist(),strict=True)),
             "relativeYawDeg":dict(zip(POSES,[round(float(a[0]),1) for a in angles],strict=True))}
    return camera_points,triangles,cameras,rotation,indices,metrics


def zbuffer(positions, faces, width, height):
    z=np.full((height,width),-np.inf,dtype=np.float32)
    for ids in faces:
        p=positions[ids].astype(np.float32)
        lo=np.maximum(0,np.floor(p[:,:2].min(axis=0)).astype(int))
        hi=np.minimum([width-1,height-1],np.ceil(p[:,:2].max(axis=0)).astype(int))
        x0,y0=lo
        x1,y1=hi+1
        if x0>=x1 or y0>=y1:
            continue
        ac,ab=p[2]-p[0],p[1]-p[0]
        det=ab[0]*ac[1]-ab[1]*ac[0]
        if abs(det)<.0001:
            continue
        xs,ys=np.meshgrid(np.arange(x0,x1)-p[0,0],np.arange(y0,y1)-p[0,1])
        u=(xs*ac[1]-ys*ac[0])/det
        v=(ys*ab[0]-xs*ab[1])/det
        visible=(u>=-.0001)&(v>=-.0001)&(u+v<=1.0001)
        local=z[y0:y1,x0:x1]
        depth=p[0,2]+u*ab[2]+v*ac[2]
        local[visible]=np.maximum(local[visible],depth[visible])
    return z


def masks(neutral):
    ys,xs=np.indices((H,W),dtype=np.float32)
    raw=neutral[:,:,3].astype(np.float32)/255
    # Keep the shoulders in the static plate and overlap the two projections
    # only along the lower neck where the color and width are nearly constant.
    lx=np.interp(ys[:,0],[740,774,810,848,875],[467,469,454,460,475])[:,None]
    rx=np.interp(ys[:,0],[740,774,810,848,875],[827,827,849,841,823])[:,None]
    neck=smooth((xs-lx)/10)*smooth((rx-xs)/10)
    cut=1-smooth((ys-750)/32)*(1-neck)
    moving=raw*cut*(1-smooth((ys-775)/57))
    static=raw*(1-np.where(ys<774,cut,
                          cut*(1-smooth((ys-774)/30))))
    # A thin pixel margin of the neck remains available behind the mesh.
    static=np.maximum(static,raw*neck*smooth((ys-756)/28))
    return moving,static


def frontal_depth(fit_vertices, fit_faces, fitted_landmarks, neutral, moving):
    vertices=fit_vertices.copy()
    # Use the complete head, eye spheres and mouth socket to seed dense depth.
    scalp=np.all(fit_faces<11248,axis=1)
    skin=np.all(fit_faces<14062,axis=1)|np.all((fit_faces>=21451)&(fit_faces<24590),axis=1)
    photo=vertices.copy()
    photo[:,0]+=CX
    photo[:,1]=CY-photo[:,1]
    near=zbuffer(photo,fit_faces[skin],W,H)
    inverse=photo.copy()
    inverse[:,2]*=-1
    far=-zbuffer(inverse,fit_faces[scalp],W,H)
    rim=moving>.08
    yy,xx=np.indices((H,W),dtype=np.float32)
    left=np.where(rim,xx,W).min(axis=1)
    right=np.where(rim,xx,0).max(axis=1)
    center=(left+right)/2
    width=np.maximum(1,(right-left)/2)
    radial=np.clip((xx-center[:,None])/width[:,None],-1,1)
    arch=np.sqrt(np.maximum(0,1-radial**2))
    jaw_z=float(fitted_landmarks[8,2])
    ear_depth=float(np.mean(fitted_landmarks[[0,16],2]))
    skull_mid=float(np.median(vertices[:11248,2]))-17
    section=vertices[:11248]
    section=section[(section[:,1]<-135)&(section[:,1]>-210)&(abs(section[:,0])<150),2]
    # Use opposite surfaces of the cervical cross-section instead of the
    # vertex median, which is biased toward the dense facial half.
    pivot_z=float((np.quantile(section,.025)+np.quantile(section,.94))/2)
    depth0=pivot_z-62+gaussian_filter(np.interp(yy[:,0],[22,86,180,325,462,605,740,827],
                 [0,19,24,30,31,36,25,8]),4)
    depth0=depth0[:,None]
    front_span=np.interp(yy[:,0],[23,88,170,250,340,420,535,680,765,825],
                        [12,92,141,154,168,170,215,174,125,100])[:,None]
    near_proxy=depth0+front_span*arch
    far_proxy=depth0-1.08*front_span*arch
    valid=np.isfinite(near)
    distance,idx=distance_transform_edt(~valid,return_indices=True)
    nearest=near[tuple(idx)]
    sampled=np.where(valid,near,nearest)
    # Small holes in the face model correspond to eye and lip boundaries. Use
    # the neighboring dense surface for the static skin/iris photograph.
    holes=(~valid)&(distance<10)&(yy>350)&(yy<655)
    repaired=cv2.inpaint(sampled.astype(np.float32),holes.astype(np.uint8),3,cv2.INPAINT_TELEA)
    near_fit=gaussian_filter(np.where(holes,repaired,sampled),1.5)
    observation=smooth((29-distance)/24)
    hair_floor=np.interp(xx[0],[p[0] for p in FRINGE],[p[1] for p in FRINGE])[None,:]
    hair_weight=smooth((hair_floor+24-yy)/63)
    # Use scan-derived depth below the fringe. Expand the cranial envelope
    # to the observed haircut above it.
    weight=observation*(1-.94*hair_weight)
    front=near_proxy+(near_fit-near_proxy)*weight
    interior=distance_transform_edt(rim)
    edge=smooth(interior/32)
    # Join the caps to the photograph silhouette at one ring in 3D. Ear
    # relief remains shallow there rather than forming detached planes.
    seam=depth0+(ear_depth-depth0)*smooth((yy-340)/120)*(1-smooth((yy-551)/160))
    front=seam+(front-seam)*edge
    valid_back=np.isfinite(far)
    bd,bi=distance_transform_edt(~valid_back,return_indices=True)
    far_near=np.where(valid_back,far,far[tuple(bi)])
    rear_weight=smooth((34-bd)/29)*(1-.86*hair_weight)
    back=far_proxy+(far_near-far_proxy)*rear_weight
    back=seam+(np.minimum(back,front-9)-seam)*edge
    neck_blend=smooth((yy-732)/79)
    neck_radius=np.minimum(width,165)[:,None]*.78
    front+=(pivot_z+neck_radius*arch-front)*neck_blend
    back+=(pivot_z-neck_radius*arch-back)*neck_blend
    safe_pivot=pivot_z
    metrics={"noseZPx":round(float(fitted_landmarks[30,2]),1),"chinZPx":round(jaw_z,1),
             "earAnchorZPx":round(ear_depth,1),"skullPriorMidZPx":round(skull_mid,1),
             "rotationPivotZPx":round(safe_pivot,1),
             "scalp":"closed silhouette envelope above the scan-derived frontal surface"}
    return front,back,safe_pivot,metrics


def shell(front,back,alpha,pivot):
    # A single welded rim follows the observed silhouette. The shell therefore
    # stays connected as the two sides become visible in the rotating camera.
    foreground=(alpha>.25).astype(np.uint8)
    _,labels,stats,_=cv2.connectedComponentsWithStats(foreground,8)
    component=labels==(1+np.argmax(stats[1:,cv2.CC_STAT_AREA]))
    x=np.arange(W)
    left=np.where(component,x,W).min(axis=1)
    right=np.where(component,x,-1).max(axis=1)
    rows=np.flatnonzero(right-left>4)
    y=np.linspace(rows[0],rows[-1],158)
    lo=np.interp(y,rows,gaussian_filter(left[rows].astype(float),1.15))
    hi=np.interp(y,rows,gaussian_filter(right[rows].astype(float),1.15))
    t=np.linspace(0,1,89)
    gx=lo[:,None]+(hi-lo)[:,None]*t
    gy=np.broadcast_to(y[:,None],gx.shape)
    near=cv2.remap(front.astype(np.float32),gx.astype(np.float32),gy.astype(np.float32),cv2.INTER_LINEAR)
    far=cv2.remap(back.astype(np.float32),gx.astype(np.float32),gy.astype(np.float32),cv2.INTER_LINEAR)
    border=np.zeros_like(gx,dtype=bool)
    border[[0,-1],:]=True
    border[:,[0,-1]]=True
    near[border]=(near[border]+far[border])*.5
    index=np.arange(gx.size,dtype=np.int32).reshape(gx.shape)
    rear=index.copy()
    rear[~border]=gx.size+np.arange(np.sum(~border),dtype=np.int32)
    coords=np.stack((gx-CX,CY-gy,near-pivot),axis=2)
    backs=np.stack((gx-CX,CY-gy,far-pivot),axis=2)
    positions=np.concatenate((coords.reshape(-1,3),backs[~border]),axis=0)
    def quads(ids):
        tl,tr,bl,br=ids[:-1,:-1],ids[:-1,1:],ids[1:,:-1],ids[1:,1:]
        return np.stack((tl,bl,tr,tr,bl,br),axis=2).reshape(-1,3)
    front_tri=quads(index)
    rear_tri=quads(rear)[:,[0,2,1]]
    # The four corner triangles would otherwise consist entirely of shared
    # rim vertices on both caps. Use the other diagonal of those cells.
    for row,col in ((0,0),(0,-1),(-1,0),(-1,-1)):
        r=row if row>=0 else len(y)-2
        c=col if col>=0 else len(t)-2
        k=2*(r*(len(t)-1)+c)
        for ids,tri,flip in ((index,front_tri,False),(rear,rear_tri,True)):
            a,b,c0,d=ids[r,c],ids[r,c+1],ids[r+1,c],ids[r+1,c+1]
            local=np.array([[a,c0,d],[a,d,b]]) if (row==col) else np.array([[a,c0,b],[b,c0,d]])
            tri[k:k+2]=local[:,[0,2,1]] if flip else local
    triangles=np.concatenate((front_tri,rear_tri),axis=0)
    behind=np.arange(len(positions))>=gx.size
    return positions,triangles,behind


def projections(positions,faces,behind,cameras,rotation,pivot,refs):
    dimensions=np.array([W,H])
    t0=cameras[0,4:]
    local=positions+np.array([CX-t0[0],t0[1]-CY,pivot])
    columns=[]
    visibility=[]
    fixes=[]
    for k,camera in enumerate(cameras):
        relative=Rotation.from_rotvec(camera[:3]).as_matrix()@rotation.T
        space=(local@relative.T)*(camera[3]/cameras[0,3])
        uv=space[:,:2]*[1,-1]+camera[4:]
        projected=np.column_stack((uv,space[:,2]))
        # Expanded visibility margin stays stable on grazing angles; depth is
        # from this very mesh in the original photo camera, independent of yaw.
        buffer=zbuffer(projected,faces,W,H)
        integer=np.rint(uv).astype(int)
        inside=((integer>=0)&(integer<dimensions)).all(axis=1)
        x,y=np.clip(integer,0,dimensions-1).T
        photo=refs[k]
        sample_alpha=photo[y,x,3]/255
        depth=buffer[y,x]
        visible=inside*smooth((23-(depth-space[:,2]))/18)*smooth((sample_alpha-.35)/.60)
        if k==0:
            visible*=~behind
        else:
            facing=relative[2]@np.array([0.,0.,1.])
            lateral=relative[2,0]*(positions[:,0]/235)
            visible*=smooth((lateral+.57)/.65)*(1 if facing>0 else 0)
        # Unreliable lower projection behind the turning cheeks gets the
        # observed frontal color. Do not paste the source shirt onto the neck.
        visible*=smooth((839-uv[:,1])/31)
        columns.append(np.column_stack((uv[:,0]/W,1-uv[:,1]/H)))
        visibility.append(visible)
        if k>0:
            compare=(visible>.65)&(~behind)&(abs(positions[:,0])<120)&(positions[:,1]>39)&(positions[:,1]<222)
            p=columns[0]
            nx=np.clip(np.rint(p[:,0]*W).astype(int),0,W-1)
            ny=np.clip(np.rint((1-p[:,1])*H).astype(int),0,H-1)
            adjustment=np.median(refs[0][ny[compare],nx[compare],:3].astype(float)-photo[y[compare],x[compare],:3],axis=0) if np.any(compare) else np.zeros(3)
            fixes.append(np.clip(adjustment,-22,22))
    weights=np.array(visibility).T
    # Frontal interior remains the original portrait. Side views contribute
    # primarily to the spatial flanks or points hidden in the neutral view.
    center_weight=1-smooth((abs(positions[:,0])-135)/105)
    weights[:,0]*=1+4*center_weight
    weights[:,1:]*=(1-.96*center_weight)[:,None]
    weights[:,0]=np.where(behind,0,np.maximum(weights[:,0],.19))
    channel=np.column_stack([*columns,weights])
    return channel,np.array(fixes)


def unseen_side_texture(neutral,moving):
    """Derive only unseen lateral color from confirmed opaque photo pixels."""
    yy,xx=np.indices((H,W))
    covered=(moving>.5)&(neutral[:,:,3]>244)
    left=np.where(covered,xx,W).min(axis=1)
    right=np.where(covered,xx,0).max(axis=1)
    rows=np.flatnonzero(right>left+17)
    left=np.interp(np.arange(H),rows,left[rows])
    right=np.interp(np.arange(H),rows,right[rows])
    mid=(left+right)*.5
    width=right-left
    # Sample at varied inboard distances, safely inside the observed
    # silhouette. Avoid grabbing an eye or the mouth onto the rear cap.
    reach=np.clip((abs(xx-mid[:,None])/np.maximum(width[:,None],1)),0,.5)
    inward=(.077+.16*(.5-reach))*width[:,None]+5
    x=np.where(xx<mid[:,None],left[:,None]+inward,right[:,None]-inward)
    y=np.clip(yy,rows[0],rows[-1])
    indices=distance_transform_edt(~covered,return_distances=False,return_indices=True)
    sampled=neutral[tuple(indices[:,y,np.clip(x,0,W-1).astype(int)])][...,:3].astype(np.float32)
    # On the unobserved side of the cranial cap, keep scalp color above the
    # measured hairline. Close-to-edge forehead is not a valid donor there.
    fringe=np.interp(xx[0],[point[0] for point in FRINGE],[point[1] for point in FRINGE])[None,:]
    scalp=smooth((fringe-yy-1)/27)
    hx=np.clip(mid[:,None]+.55*(xx-mid[:,None]),0,W-1).astype(int)
    hy=np.clip(y,rows[0],276)
    hair=neutral[tuple(indices[:,hy,hx])][...,:3].astype(np.float32)
    bright=np.mean(sampled-hair,axis=2)
    amount=scalp*smooth((bright-19)/48)
    sampled+=(hair-sampled)*amount[...,None]
    return np.rint(gaussian_filter(sampled,(2.3,1.25,0))).astype(np.uint8)


def main():
    cv2.setNumThreads(2)
    cache=ensure_model()
    photos=[picture(REF/(name+".png")) for name in POSES]
    fit_vertices,faces,cameras,rotation,indices,metrics=fit(cache)
    moving,static=masks(photos[0])
    front,back,pivot,depth=frontal_depth(fit_vertices,faces,fit_vertices[indices],photos[0],moving)
    positions,triangles,behind=shell(front,back,moving,pivot)
    channels,correction=projections(positions,triangles,behind,cameras,rotation,pivot,photos)
    data=np.c_[positions,channels,behind.astype(float)]
    path=ROOT/"model"
    path.mkdir(exist_ok=True)
    data.astype("<f4").tofile(path/"vertices.bin")
    triangles.astype("<u4").tofile(path/"triangles.bin")
    body=photos[0].copy()
    body[:,:,3]=np.rint(static*255).astype(np.uint8)
    Image.fromarray(body).save(path/"body.png",optimize=True)
    Image.fromarray(np.rint(moving*255).astype(np.uint8)).save(path/"mask.png",optimize=True)
    Image.fromarray(unseen_side_texture(photos[0],moving)).save(path/"side-fill.jpg",quality=95,subsampling=0)
    report={"width":W,"height":H,"center":[CX,CY],"stride":13,
            "vertices":len(positions),"triangles":len(triangles),
            "fit":metrics,"depth":depth,"correction":correction.round(3).tolist(),
            "zRangePx":positions[:,2].min().round(2).item(),
            "zMaxPx":positions[:,2].max().round(2).item(),
            "rearCoverageFromSides":round(float(np.mean(channels[behind,7:].max(axis=1)>.35)),3)}
    (path/"head.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(report,ensure_ascii=True,indent=2))


if __name__=="__main__":
    main()
