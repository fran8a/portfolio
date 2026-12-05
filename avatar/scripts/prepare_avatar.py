from pathlib import Path
import json

import cv2
import numpy as np
from PIL import Image, ImageDraw
from scipy.interpolate import PchipInterpolator, RBFInterpolator
from scipy.ndimage import distance_transform_edt
from psd_tools import PSDImage

ROOT = Path(__file__).resolve().parents[1]
REFERENCES = ROOT / "originals/references"
SOURCE = ROOT / "source"
ASSETS = ROOT / "assets"
PREVIEWS = ROOT / "previews"
REF = {path.stem: np.asarray(Image.open(path).convert("RGBA")) for path in REFERENCES.glob("*.png")}
ORIGINAL_PSD = PSDImage.open(SOURCE / "avatar-master.psd")
NEUTRAL = np.asarray(next(layer for layer in ORIGINAL_PSD if layer.name == "original-backup").topil().convert("RGBA"))
H, W = NEUTRAL.shape[:2]
Y, X = np.indices((H, W), np.float32)
LANDMARKS = json.loads((ROOT / "metadata/facial-landmarks.json").read_text(encoding="utf-8"))

# Points follow the inner edge of the lash line at the source's native resolution.
EYES = {
    "Right": {
        "upper": [(512,420),(520,416),(530,411),(543,407),(553,407),(567,407.5),(582,412),(596,419),(603,422)],
        "lower": [(512,420),(520,423),(530,426),(542,428.5),(554,429.4),(568,428.8),(582,426),(595,423.8),(603,422)],
        "iris": (550.5,410.5,20.5,19.6), "samples": (523,577),
    },
    "Left": {
        "upper": [(701,421),(711,415),(724,409),(737,406.5),(751,406.8),(764,408),(776,411),(785,416),(791,420)],
        "lower": [(701,421),(711,424.3),(724,426.5),(738,429),(751,429.5),(765,428),(776,426),(785,423),(791,420)],
        "iris": (749.7,410.3,20.5,19.3), "samples": (722,776),
    },
}


def smoothstep(value):
    value = np.clip(value, 0, 1)
    return value * value * (3 - 2 * value)


def u8(array):
    return np.rint(np.clip(array, 0, 255)).astype(np.uint8)


def rgba(rgb, alpha):
    return np.dstack((u8(rgb), u8(alpha * 255)))


def remap(img, x, y, method=cv2.INTER_LINEAR):
    return cv2.remap(img, np.asarray(x, dtype=np.float32), np.asarray(y, dtype=np.float32),
                     method, borderMode=cv2.BORDER_REFLECT_101)


def curves(config):
    return tuple(PchipInterpolator(*np.array(config[key]).T) for key in ("upper", "lower"))


def eye_opening(config, upper, lower):
    left, right = config["upper"][0][0], config["upper"][-1][0]
    alpha = np.zeros((H, W), dtype=np.float32)
    x0, x1 = int(left)-2, int(right)+3
    y0, y1 = 394, 442
    x, y = X[y0:y1, x0:x1], Y[y0:y1, x0:x1]
    for dx in (-.375, -.125, .125, .375):
        for dy in (-.375, -.125, .125, .375):
            a = x + dx
            alpha[y0:y1, x0:x1] += ((a >= left) & (a <= right) &
                                     (y+dy >= upper(a)) & (y+dy <= lower(a))) / 16
    return alpha


def eye_assets(side, rgb):
    config = EYES[side]
    upper, lower = curves(config)
    mask = eye_opening(config, upper, lower)
    cx, cy, rx, ry = config["iris"]
    radius = np.hypot((X-cx)/rx, (Y-cy)/ry)
    disk = smoothstep((1.03-radius)/.055)
    organic = smoothstep((Y-upper(X)-.45)/2.45) * smoothstep((lower(X)-Y-1.05)/2.25)
    valid = disk * organic
    # Sample radially from inside the exposed iris. The safety margins inside
    # both lids keep pink waterline pixels and the dark lash line out of the disc.
    proxy_x = np.clip(X,cx-.947*rx,cx+.947*rx)
    span = ry*np.sqrt(np.maximum(0,.960**2-((proxy_x-cx)/rx)**2))
    sample_bottom = np.minimum(lower(proxy_x)-3.9,cy+span)
    sample_top = np.maximum(upper(proxy_x)+3.1,cy-span)
    sample_y = np.minimum(np.maximum(cy+.92*np.abs(Y-cy),sample_top),sample_bottom)
    donor_highlight = ((np.min(rgb,axis=2)>90) & (np.abs(X-cx)<11) &
                       (Y>405) & (Y<418) & (radius<.74))
    donor_highlight = cv2.dilate(donor_highlight.astype(np.uint8),np.ones((3,3),np.uint8))
    donor = cv2.inpaint(rgb,donor_highlight,2.2,cv2.INPAINT_TELEA)
    synthetic = remap(donor,proxy_x,sample_y).astype(np.float32)
    synthetic *= np.clip(1-(cy-Y)*.012,.71,1)[...,None]
    synthetic *= (1-.20*smoothstep((radius-.81)/.21))[...,None]
    iris_rgb = (valid[...,None]*rgb + (1-valid[...,None])*synthetic).astype(np.float32)

    low, high = config["samples"]
    t = np.clip((Y-upper(X))/np.maximum(1., lower(X)-upper(X)), 0., 1.)
    def sample(x):
        dx = np.array([-2., -1., 0., 1., 2.], np.float32)
        return np.median([remap(rgb, np.full_like(X, x+j), upper(x+j)+t*(lower(x+j)-upper(x+j)))
                          for j in dx], axis=0)
    ramp = smoothstep((X-low)/(high-low))[...,None]
    sclera = sample(low)*(1-ramp) + sample(high)*ramp
    sclera += (2.7*np.sin(np.pi*np.clip((X-low)/(high-low),0,1)))[..., None]
    # Replace the iris and its optical edge. The aperture protects lashes and tear ducts.
    # The original rim bleeds into antialiased lash/tear-line pixels. Extend the
    # repair by about one pixel there and mix back the darkest lash pixels.
    t_low = smoothstep((Y-upper(X)+.25)/1.5)
    t_high = smoothstep((lower(X)-Y+1.35)/1.95)
    guards = t_low*t_high
    removal = smoothstep((1.26-radius)/.16) * guards
    removal[(X < config["upper"][0][0]) | (X > config["upper"][-1][0])] = 0
    shadow = 1-.32*smoothstep((upper(X)+2.4-Y)/2.8)
    sclera *= shadow[...,None]
    patched = rgb * (1-removal[...,None]) + sclera * removal[...,None]
    # Recover the original neutral color through the feathered iris edge.
    coverage = (disk*mask)[...,None]
    recoverable = (smoothstep((coverage[...,0]-.37)/.32)*organic)[...,None]
    solved = (rgb - (1-coverage)*patched) / np.maximum(coverage,.40)
    iris_rgb += (np.clip(solved,0,255)-iris_rgb)*recoverable
    # Tiny corneal highlights are held by a stationary overlay in the clipping group.
    # Keep reflected waterline highlights attached to the lower lid.
    waterline = smoothstep((Y-lower(X)+2.4)/1.6)*smoothstep((radius-.78)/.18)
    iris_rgb += (synthetic-iris_rgb)*waterline[...,None]
    rim_luma = iris_rgb @ np.array([.2126,.7152,.0722],dtype=np.float32)
    rim_cap = 89-26*smoothstep((radius-.76)/.27)
    rim_scale = 1-smoothstep((radius-.76)/.27)*(1-np.minimum(1,rim_cap/np.maximum(1,rim_luma)))
    iris_rgb *= rim_scale[...,None]
    highlight = ((np.min(iris_rgb,axis=2) > 93) & (np.abs(X-cx-3)<9) &
                 (Y >= 407) & (Y <= 416) & (radius < .65) & (mask > .98))
    highlight = (cv2.dilate(highlight.astype(np.uint8), np.ones((3,3),np.uint8)) > 0) & (disk > .99) & (mask > .96)
    iris_clean = cv2.inpaint(u8(iris_rgb), highlight.astype(np.uint8), 2.2, cv2.INPAINT_TELEA)
    glint = rgba(iris_rgb, highlight.astype(np.float32))
    clip_path = open_path(upper, lower, config)
    return {"mask":mask, "disk":rgba(iris_clean,disk), "glint":glint,
            "patch":u8(patched), "removal":removal, "path":clip_path}


def open_path(upper, lower, config):
    # Exact cubic Hermite segments from the same splines used to rasterize the aperture.
    def segment(spline, a, b):
        h = (b-a)/3
        return (f"C {a+h:.2f} {spline(a)+h*spline.derivative()(a):.2f} "
                f"{b-h:.2f} {spline(b)-h*spline.derivative()(b):.2f} {b:.2f} {spline(b):.2f}")
    top = [p[0] for p in config["upper"]]
    bottom = [p[0] for p in reversed(config["lower"])]
    parts = [segment(upper,a,b) for a,b in zip(top,top[1:])]
    parts += [segment(lower,a,b) for a,b in zip(bottom,bottom[1:])]
    return f"M {top[0]} {upper(top[0]):.2f} " + " ".join(parts) + " Z"


def put_over(bottom, top, opacity=1.):
    im = Image.fromarray(top)
    if isinstance(opacity, np.ndarray) or opacity != 1.0:
        im.putalpha(Image.fromarray(u8(top[...,3] * opacity)))
    return np.asarray(Image.alpha_composite(Image.fromarray(bottom), im))


def move(img, dx, dy):
    return cv2.warpAffine(img, np.array([[1,0,dx],[0,1,dy]], dtype=float), (W,H))


def gaze_preview(base, eyes, dx, dy, glints=True):
    result = base
    for eye in eyes.values():
        result = put_over(result, move(eye["disk"],dx,dy), eye["mask"])
        if glints:
            eye_glint = eye["glint"]
            cover = move(eye["disk"],dx,dy)[...,3] / 255.
            result = put_over(result, eye_glint, cover)
    return result


def eyes_state(neutral):
    rgb = neutral[..., :3].copy()
    eyes = {side:eye_assets(side,rgb) for side in EYES}
    sclera_base = neutral.copy()
    for eye in eyes.values():
        region = eye["removal"] > 0
        sclera_base[region, :3] = eye["patch"][region]
    return sclera_base, eyes


def eye_sheet(neutral, base, eyes, dest):
    cards = [("Original",neutral),("Neutral",gaze_preview(base,eyes,0,0)),("Sin iris",base),
             ("Izquierda",gaze_preview(base,eyes,-7,0)),("Derecha",gaze_preview(base,eyes,7,0)),
             ("Arriba",gaze_preview(base,eyes,0,-4)),("Abajo",gaze_preview(base,eyes,0,4))]
    sheet = Image.new("RGB",(990, len(cards)*172),"#252c35")
    draw = ImageDraw.Draw(sheet)
    for i,(label,card) in enumerate(cards):
        row = i*172
        draw.text((10,row+2),label, fill="white")
        image = Image.fromarray(card).crop((480,380,810,432)).resize((990,156), Image.Resampling.LANCZOS)
        sheet.paste(image,(0,row+16),image)
    sheet.save(dest)


def point_set(pose):
    return np.array(LANDMARKS["poses"][pose]["pointsXYZ"],dtype=np.float32)[:, :2]


def ellipse(cx, cy, rx, ry, feather=.30):
    d = np.hypot((X-cx)/rx, (Y-cy)/ry)
    return smoothstep((1-d)/feather)


def polygon(points, blur=0):
    mask = np.zeros((H,W), np.uint8)
    cv2.fillPoly(mask, [np.array(points, np.int32)], 255)
    if blur:
        mask = cv2.GaussianBlur(mask,(0,0),blur)
    return mask.astype(np.float32)/255


def simple_alpha(image, multiplier):
    return rgba(image[..., :3], image[...,3]/255. * multiplier)


def split(image, weight):
    """Split a straight-alpha layer into an upper layer and its exact underlay."""
    total = image[...,3].astype(np.float32)/255
    upper = total * weight
    lower = np.divide(total-upper,1-upper,out=np.zeros_like(total),where=upper < 1)
    return rgba(image[..., :3], lower), rgba(image[..., :3], upper)


def clean_edge(image):
    rgb = image[..., :3].astype(np.float32)
    alpha = image[..., 3].astype(np.float32)/255
    distance, (iy, ix) = distance_transform_edt(alpha < .92, return_indices=True)
    inner = rgb[iy, ix]
    luma = rgb @ np.array([.2126,.7152,.0722], dtype=np.float32)
    inner_luma = luma[iy, ix]
    pale = (luma - inner_luma)
    correction = smoothstep((pale-7)/28) * smoothstep((.97-alpha)/.47) * (distance <= 9)
    # The original pale matte is strongest in the first few low-coverage pixels.
    rgb += (inner-rgb)*(correction*.88)[...,None]
    alpha *= 1 - .50*correction*smoothstep((.75-alpha)/.62)
    alpha *= 1 - smoothstep((distance-8)/12)*smoothstep((10-255*alpha)/8)
    return rgba(rgb,alpha)


BROWS = {
    "Right": [(454,392),(463,379),(477,368),(494,356),(518,348),(545,348),(566,351),
              (589,356),(610,364),(625,377),(608,391),(589,383),(561,377),(531,375),
              (504,377),(480,386),(462,403)],
    "Left": [(678,377),(690,365),(718,354),(746,348),(773,346),(799,347),(820,354),
             (838,368),(848,388),(852,401),(843,402),(830,390),(810,379),(788,374),
             (759,373),(738,376),(710,384),(692,390)],
}


def eyebrow_asset(img, side):
    poly = polygon(BROWS[side],2)
    x0, x1 = (448,632) if side=="Right" else (672,856)
    sl = np.s_[335:417,x0:x1]
    rgb = img[sl][...,:3].astype(np.float32)
    edge = poly[sl]
    gray = cv2.cvtColor(u8(rgb), cv2.COLOR_RGB2GRAY).astype(np.float32)
    # Use adjacent skin to seed reconstruction, then solve the foreground matte
    # against the reconstructed skin so fine hair and baseline color survive.
    local = cv2.dilate(gray,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(19,17)))
    depth = (local-gray)*edge
    cut = (depth > 17).astype(np.uint8)
    cut = cv2.morphologyEx(cut,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    cut = cv2.dilate(cut,np.ones((5,5),np.uint8))
    cut[edge < .12] = 0
    inpaint = cv2.inpaint(u8(rgb),cut,6,cv2.INPAINT_TELEA).astype(np.float32)
    y, x = np.indices(gray.shape,np.float32)
    sample_y = np.minimum(y+29, gray.shape[0]-1)
    donor = remap(rgb, x, sample_y)
    texture = donor-cv2.GaussianBlur(donor,(0,0),1.6)
    repair = cv2.GaussianBlur(cut.astype(np.float32),(0,0),1.2)*edge
    skin = rgb + (inpaint-rgb+.48*texture)*repair[...,None]
    minimum = np.maximum(np.max((skin-rgb)/np.maximum(skin,1),axis=2),
                         np.max((rgb-skin)/np.maximum(255-skin,1),axis=2))
    alpha = np.clip(np.maximum(minimum+.015*repair, .83*smoothstep((depth-4)/100)*repair), 0, 1)
    tex = (rgb - (1-alpha[...,None])*skin)/np.maximum(alpha[...,None],.001)
    asset = np.zeros_like(img)
    asset[sl] = rgba(tex,alpha)
    clean = img.copy()
    clean[sl][...,:3] = u8(skin)
    return clean,asset


def matched_patch(reference, neutral, xmap, ymap, support):
    source = remap(reference[..., :3], xmap, ymap).astype(np.float32)
    rgb = neutral[..., :3].astype(np.float32)
    ring = (support > .08) & (support < .55)
    # Let color vary locally across the border, to preserve the neutral lighting.
    weights = cv2.GaussianBlur(ring.astype(np.float32),(0,0),13)
    observed_delta = np.clip(rgb-source,-32,32)*ring[...,None]
    delta = cv2.GaussianBlur(observed_delta,(0,0),13)/np.maximum(weights[...,None],.0001)
    global_delta = np.median((rgb-source)[ring],axis=0)
    mix = smoothstep(weights/.11)[...,None]
    return rgba(source + mix*delta + (1-mix)*global_delta, support)


def eye_endpoints(side):
    return (33,133) if side=="Right" else (362,263)


def eyelids(side, neutral, config):
    upper, lower = curves(config)
    x0,x1 = config["upper"][0][0],config["upper"][-1][0]
    cx = config["iris"][0]
    weight = ellipse((x0+x1)/2,421,73,35,.36)
    opens = {}
    for label, boundary in [("Upper",upper),("Lower",lower)]:
        y_curve = boundary(np.clip(X,x0,x1))
        if label=="Upper":
            falloff = smoothstep((Y-y_curve+24)/11)*smoothstep((y_curve-Y+.20)/1.4)
        else:
            falloff = smoothstep((y_curve-Y+21)/12)*smoothstep((Y-y_curve+.3)/1.4)
        opens[label] = simple_alpha(neutral,weight*falloff)
    a,b = eye_endpoints(side)
    ref = point_set("eyes-closed")
    tx = ref[a,0]+(X-x0)*(ref[b,0]-ref[a,0])/(x1-x0)
    center_id = 159 if side=="Right" else 386
    target_seam = (lower(cx)-2.1)
    dx = np.clip((X-x0)/(x1-x0),0,1)
    target_to_source_y = PchipInterpolator([0,.5,1],[ref[a,1]-upper(x0),
                                                   ref[center_id,1]-target_seam,
                                                   ref[b,1]-upper(x1)])(dx)
    closed = matched_patch(REF["eyes-closed"], neutral, tx, Y+target_to_source_y, weight)
    # Upper lid travels through the aperture while the iris itself stays fixed.
    # The anchored mapping follows only the skin and lashes framed by the upper curve.
    clamp_x = np.clip(X,x0,x1)
    line = upper(clamp_x)
    progress = .55
    travel = progress*(lower(clamp_x)-line)
    taper = smoothstep((Y-(line-29))/29)
    source_y = Y-travel*taper
    moved_skin = remap(neutral[..., :3], X, source_y)
    lower_edge = line+travel
    moving_plate = rgba(moved_skin, smoothstep((lower_edge-Y+.65)/1.25)*weight)
    return opens, closed, moving_plate


def tilt(image, angle):
    # Inverse mapping. At the collar influence reaches zero, so the shirt stays fixed.
    theta = np.radians(angle)
    px,py = 655,786
    influence = smoothstep((875-Y)/192)
    sx = px+(X-px)*np.cos(theta*influence)+(Y-py)*np.sin(theta*influence)
    sy = py-(X-px)*np.sin(theta*influence)+(Y-py)*np.cos(theta*influence)
    alpha = image[...,3].astype(np.float32)/255
    premul = image[..., :3].astype(np.float32)*alpha[...,None]
    warped_alpha = remap(alpha,sx,sy)
    warped_rgb = remap(premul,sx,sy)/np.maximum(warped_alpha[...,None],.0001)
    return rgba(warped_rgb,warped_alpha)


def neck_and_body(img):
    # The upper portion of the neck stays with the head. A wide blend across
    # opaque skin pins the deformation between the jaw and collar.
    jaw = PchipInterpolator([440,482,526,588,656,725,785,826,870],
                             [666,673,716,762,786,758,717,673,665])
    seam = jaw(np.clip(X,440,870))
    head_weight = smoothstep((seam+39-Y)/77)
    lower, head = split(img,head_weight)
    collar = PchipInterpolator([445,461,482,523,575,623,656,705,753,797,831,856,875],
                               [813,813,882,919,944,955,959,955,940,913,877,812,810])
    collar_line = collar(np.clip(X,445,875))
    lateral = smoothstep((X-442)/15)*smoothstep((872-X)/15)
    neck_weight = smoothstep((collar_line+1-Y)/4)*lateral
    torso,neck = split(lower,neck_weight)
    return torso,neck,head


def smile_layers(neutral):
    x, y = 655,620
    region = ellipse(x,y,163,91,.32)
    ids = [33,133,362,263,2,98,327,152]
    source = point_set("subtle-smile")
    target = point_set("neutral")
    mapping,_ = cv2.estimateAffinePartial2D(target[ids],source[ids],method=cv2.LMEDS)
    rx = X*mapping[0,0]+Y*mapping[0,1]+mapping[0,2]
    ry = X*mapping[1,0]+Y*mapping[1,1]+mapping[1,2]
    smile = matched_patch(REF["subtle-smile"],neutral,rx,ry,region)
    return region,smile,mapping


def nodal_mesh_data(smile_matrix):
    points = point_set("neutral")
    output = {"canvas": [W,H], "origin": "top-left", "units": "px",
              "headPivot": [655,786], "collarPinBandY": [770,875],
              "blink": {}, "mouth": {}, "yaw": {}}
    for side, config in EYES.items():
        top, lower = curves(config)
        xs = np.linspace(config["upper"][0][0],config["upper"][-1][0],13)
        rows = []
        for x in xs:
            op, lo = float(top(x)),float(lower(x))
            rows.append({"x":round(x,2),"open":[round(op,2),round(lo,2)],
                         "half":[round(op+.55*(lo-op),2),round(lo,2)],
                         "closedY":round(op+.92*(lo-op),2)})
        output["blink"][side] = rows
    smile = point_set("subtle-smile")
    inverse = cv2.invertAffineTransform(smile_matrix)
    ids = LANDMARKS["groups"]["lips"]+[50,101,205,206,280,330,425,426,2,152]
    smile_aligned = np.c_[smile[ids],np.ones(len(ids))]@inverse.T
    output["mouth"] = {"indices":ids, "neutralXY":points[ids].round(2).tolist(),
                       "smileXY":smile_aligned.round(2).tolist()}
    for pose in ("head-left-15","head-right-15"):
        ref = point_set(pose)
        # Remove framing offsets against collar landmarks. Preserve facial variation
        # and offer small interpolation weights because the references yaw more.
        neck = LANDMARKS["poses"]["neutral"]["manualXY"]["neck"]
        turned = LANDMARKS["poses"][pose]["manualXY"]["neck"]
        keys = ["rightCollar","leftCollar","collarCenter"]
        mapping,_ = cv2.estimateAffinePartial2D(np.float32([turned[k] for k in keys]),
                                                np.float32([neck[k] for k in keys]))
        indices = sorted(set(sum((LANDMARKS["groups"][key] for key in
                                  ("faceContour","eyeRight","eyeLeft","eyebrowRight","eyebrowLeft","nose","lips")),[])))
        output["yaw"][pose] = {"referenceToNeutral":mapping.round(6).tolist(),
                              "indices":indices,"previewStrengthRange":[.08,.18],
                              "registeredXY":(np.c_[ref[indices],np.ones(len(indices))]@mapping.T).round(2).tolist()}
    return output

def yaw_preview(image, pose, data):
    """Preview a small continuous warp using the corresponding pose landmarks."""
    original = point_set("neutral")
    aligned = dict(zip(data["indices"],np.array(data["registeredXY"])))
    indices = [10,54,284,127,356,234,454,93,323,172,397,136,365,152,
               33,133,362,263,159,386,105,334,1,2,98,327,61,291,0,17]
    # Wide reference rotations include little or no texture on one side.
    # Limit the proof to 10% of the aligned landmark displacement.
    src = original[indices].astype(np.float64)
    dst = src + .10*(np.array([aligned[i] for i in indices])-src)
    poses = LANDMARKS["poses"]
    front = poses["neutral"]["manualXY"]["hair"]
    turned = poses[pose]["manualXY"]["hair"]
    outline = ["crown","rightOuter","leftOuter","fringeCenter"]
    mapping = np.array(data["referenceToNeutral"])
    hair_src = np.float64([front[k] for k in outline])
    hair_ref = np.c_[[turned[k] for k in outline],np.ones(len(outline))]@mapping.T
    hair_dst = hair_src + .10*(hair_ref-hair_src)
    fixed = np.array([(0,0),(655,0),(W-1,0),(0,600),(W-1,600),
                      (0,875),(455,875),(550,875),(655,875),(760,875),
                      (855,875),(W-1,875),(0,H-1),(W-1,H-1)])
    start = np.vstack([src,hair_src,fixed])
    end = np.vstack([dst,hair_dst,fixed])
    interpolate = RBFInterpolator(end/100,(start-end),kernel="thin_plate_spline",smoothing=.011)
    grid_y,grid_x = np.mgrid[0:H:8,0:W:8]
    vector = interpolate(np.stack((grid_x.ravel(),grid_y.ravel()),axis=1)/100)
    coarse = vector.reshape(*grid_x.shape,2)
    disp = remap(coarse,X/8,Y/8,cv2.INTER_CUBIC)*smoothstep((875.-Y)/103.)[...,None]
    alpha = image[...,3].astype(np.float32)/255
    premul = image[...,:3].astype(np.float32)*alpha[...,None]
    a = remap(alpha,X+disp[...,0],Y+disp[...,1])
    rgb = remap(premul,X+disp[...,0],Y+disp[...,1])/np.maximum(a[...,None],.0001)
    return rgba(rgb,a)


class Package:
    def __init__(self):
        self.entries = []

    @staticmethod
    def layer(group,name,array,visible=True):
        from psd_tools.api.layers import PixelLayer

        im = Image.fromarray(array)
        bounds = im.getchannel("A").getbbox()
        if bounds is None:
            raise ValueError(f"Empty layer: {name}")
        layer = PixelLayer.frompil(im.crop(bounds),group,name=name,left=bounds[0],top=bounds[1])
        layer.visible = visible
        return layer

    def export(self, name, img, group, order, pivot, *, mask=None, neutral=True, usage="render"):
        pixels = img.copy()
        pixels[pixels[...,3] == 0] = 0
        im = Image.fromarray(pixels)
        bounds = im.getchannel("A").getbbox()
        if bounds is None:
            raise ValueError(f"Empty asset: {name}")
        x,y,x1,y1 = bounds
        filename = name + ".png"
        for folder in ("full-canvas","optimized"):
            dest = ASSETS/folder/filename
            dest.parent.mkdir(parents=True,exist_ok=True)
            (im if folder=="full-canvas" else im.crop(bounds)).save(dest,optimize=True)
        self.entries.append({"name":name, "filename":filename, "fullCanvas":f"assets/full-canvas/{filename}",
                             "optimized":f"assets/optimized/{filename}", "x":x,"y":y,"width":x1-x,"height":y1-y,
                             "pivotCanvas":{"x":pivot[0],"y":pivot[1]},
                             "pivotLocal":{"x":round(pivot[0]-x,2),"y":round(pivot[1]-y,2)},
                             "renderOrder":order, "group":group, "mask":mask,
                             "neutralVisible":neutral, "usage":usage})
        return im

    def save(self):
        report = {"canvas":{"width":W,"height":H,"dpi":72}, "origin":"top-left", "axes":"x right; y down",
                  "coordinates":"Pixel edges on native canvas. Local pivot = canvas pivot minus crop X/Y.",
                  "renderOrder":"Ascending = back to front. null and neutralVisible=false are setup or pose assets.",
                  "anatomicalSides":True,
                  "validatedGazeDeltas":{"left":[-7,0],"right":[7,0],"up":[0,-4],"down":[0,4]},
                  "assets":sorted(self.entries,key=lambda a:(a["renderOrder"] is None,a["renderOrder"] or 0))}
        (ROOT/"metadata/assets-manifest.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
        build_psd(report)


def build_psd(report):
    from psd_tools.api.layers import Group
    from psd_tools.constants import ProtectedFlags, Resource, Tag
    from psd_tools.psd.layer_and_mask import ChannelDataList

    psd = PSDImage.new("RGBA",(W,H))
    psd.background_color = None
    # In PSD, a negative layer count identifies the merged alpha as transparency.
    psd._merged_alpha = True
    resolution = Resource.RESOLUTION_INFO
    psd.image_resources[resolution] = ORIGINAL_PSD.image_resources[resolution]
    avatar = Group.new(psd,"Avatar")
    backup = Package.layer(avatar,"Original_Backup",NEUTRAL,visible=False)
    backup.tagged_blocks.set_data(Tag.PROTECTED_SETTING,int(ProtectedFlags.COMPLETE))
    refs = Group.new(avatar,"References",open_folder=False)
    refs.visible = False
    for name,img in REF.items():
        layer = Package.layer(refs,name,img)
        layer.tagged_blocks.set_data(Tag.PROTECTED_SETTING,int(ProtectedFlags.COMPLETE))
    groups = {"Body":Group.new(avatar,"Body"),"Head":Group.new(avatar,"Head")}
    entries = {entry["name"]:entry for entry in report["assets"]}
    for entry in report["assets"]:
        path = entry["group"]
        nodes = path.split("/")
        for i in range(1,len(nodes)):
            parent = "/".join(nodes[:i])
            child = "/".join(nodes[:i+1])
            if child not in groups:
                groups[child] = Group.new(groups[parent],nodes[i])
        group = groups[path]
        with Image.open(ROOT/entry["fullCanvas"]) as im:
            Package.layer(group,entry["name"],np.asarray(im),visible=entry["neutralVisible"])
        mask_name = entry["mask"]
        if mask_name and not group.has_mask():
            guide = entries[mask_name]
            with Image.open(ROOT/guide["optimized"]) as im:
                # The psd-tools group factory shares the opening and closing
                # channel list. Masks belong on the opening record only.
                group._bounding_channels = ChannelDataList(list(group._bounding_channels))
                group.create_mask(im.getchannel("A"),top=guide["y"],left=guide["x"])
    dest = SOURCE/"avatar-rig-ready.psd"
    temp = dest.with_suffix(".tmp")
    try:
        psd.save(temp)
        candidate = PSDImage.open(temp)
        if candidate.topil().mode != "RGBA":
            raise RuntimeError("The PSD preview lost canvas transparency.")
        temp.replace(dest)
    finally:
        temp.unlink(missing_ok=True)


def add_mask(package,side,eye,group,config):
    mask = eye["mask"]
    mask_img = rgba(np.broadcast_to(255,(H,W,3)),mask)
    name = f"Eye_Mask_{side}"
    clip = package.export(name,mask_img,group,None,config["iris"][:2],
                          neutral=False,usage="vector clipping guide")
    masks_dir = ASSETS/"masks"
    masks_dir.mkdir(parents=True,exist_ok=True)
    clip.save(masks_dir/f"{name}.png",optimize=True)
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">\n  <path id="{name}" d="{eye["path"]}" fill="#fff"/>\n</svg>\n'
    (masks_dir/f"{name}.svg").write_text(svg,encoding="utf-8")
    package.entries[-1].update({"svg":f"assets/masks/{name}.svg", "maskPng":f"assets/masks/{name}.png"})
    return name


def display(image, bg, size=450):
    im = Image.fromarray(image)
    im.thumbnail((size,size),Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA",(size,size),bg)
    canvas.alpha_composite(im,((size-im.width)//2,(size-im.height)//2))
    return canvas.convert("RGB")


def preview_sheets(poses):
    for name,value in poses.items():
        Image.fromarray(value).save(PREVIEWS/f"{name}.png",optimize=True)
    labels = {
        "original":"Original del PSD","neutral":"Neutral reconstruido","sin-iris":"Sin iris",
        "mirada-izquierda":"Mirada a la izquierda","mirada-derecha":"Mirada a la derecha",
        "mirada-arriba":"Mirada arriba","mirada-abajo":"Mirada abajo",
        "parpadeo-parcial":"Cierre parcial","ojos-cerrados":"Ojos cerrados","sonrisa":"Sonrisa leve",
        "inclinacion":"InclinaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n de 1,5ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â°","cejas-elevadas":"Cejas elevadas 3 px",
    }
    names = list(labels)
    overview = Image.new("RGB",(1350,472*((len(names)+2)//3)),"#252c35")
    draw = ImageDraw.Draw(overview)
    for i,name in enumerate(names):
        x,y = (i%3)*450,(i//3)*472
        draw.text((x+12,y+5),labels[name],fill="white")
        overview.paste(display(poses[name],"#3e4753"),(x,y+22))
    overview.save(PREVIEWS/"validacion-450.jpg",quality=95,subsampling=0)
    comparison = Image.new("RGB",(900,944),"#252c35")
    draw = ImageDraw.Draw(comparison)
    for i,bg in enumerate(("#17212c","#faf7f4")):
        for j,name in enumerate(("original","neutral")):
            draw.text((j*450+10,i*472+5),labels[name],fill="white")
            comparison.paste(display(poses[name],bg),(j*450,i*472+22))
    comparison.save(PREVIEWS/"comparacion-original-neutral.jpg",quality=96,subsampling=0)
    details = Image.new("RGB",(1000,735),"#252c35")
    draw = ImageDraw.Draw(details)
    for j,name in enumerate(("neutral","parpadeo-parcial","ojos-cerrados","cejas-elevadas")):
        row=j*149
        draw.text((10,row+2),labels[name],fill="white")
        im=Image.fromarray(poses[name]).crop((452,344,852,397+2)).resize((1000,132),Image.Resampling.LANCZOS)
        if name in ("parpadeo-parcial","ojos-cerrados"):
            im=Image.fromarray(poses[name]).crop((452,391,852,444)).resize((1000,132),Image.Resampling.LANCZOS)
        details.paste(im,(0,row+15),im)
    for j,name in enumerate(("neutral","sonrisa")):
        draw.text((10+j*500,602),labels[name],fill="white")
        im=Image.fromarray(poses[name]).crop((531,583,781,642)).resize((500,118),Image.Resampling.LANCZOS)
        details.paste(im,(j*500,616),im)
    details.save(PREVIEWS/"expresiones-zoom.jpg",quality=95,subsampling=0)
    turns = Image.new("RGB",(1350,472),"#252c35")
    for i,(label,name) in enumerate((("Giro leve a la izquierda","giro-left"),
                                      ("Neutral","neutral"),
                                      ("Giro leve a la derecha","giro-right"))):
        ImageDraw.Draw(turns).text((i*450+10,5),label,fill="white")
        turns.paste(display(poses[name],"#3e4753"),(i*450,22))
    turns.save(PREVIEWS/"giros-450.jpg",quality=95,subsampling=0)

def seam_sheet(poses):
    crops = [
        ("Cabello", (355,25,940,115)),
        ("Orejas y sienes", (387,386,922,544)),
        ("MandÃƒÂ­bula y cuello de la remera", (440,682,875,972)),
    ]
    sheet = Image.new("RGB",(1200,1134),"#252c35")
    draw = ImageDraw.Draw(sheet)
    for i,(name,box) in enumerate(crops):
        for j,(key,bg) in enumerate((("original","#162330"),("neutral","#162330"),
                                     ("neutral","#f5f2ef"),("inclinacion","#f5f2ef"))):
            x = (j%2)*600
            y = i*378 + (j//2)*189
            draw.text((x+8,y+4),f"{name} / {key}",fill="white")
            im = Image.fromarray(poses[key]).crop(box)
            im.thumbnail((600,171),Image.Resampling.LANCZOS)
            canvas = Image.new("RGBA",(600,171),bg)
            canvas.alpha_composite(im,((600-im.width)//2,(171-im.height)//2))
            sheet.paste(canvas,(x,y+18))
    sheet.save(PREVIEWS/"contornos-detalle.jpg",quality=95,subsampling=0)



def main():
    clean = clean_edge(NEUTRAL)
    base, eyes = eyes_state(clean)
    eye_sheet(clean,base,eyes,PREVIEWS/"ojos-zoom.png")
    torso,neck,head = neck_and_body(base)
    region,smile,smile_mapping = smile_layers(clean)
    head,mouth = split(head,region)
    brows = {}
    lids = {}
    scleras = {}
    for side, eye in eyes.items():
        head,brows[side] = eyebrow_asset(head,side)
        lids[side] = eyelids(side,clean,EYES[side])
        coverage = np.maximum(eye["mask"],eye["removal"])
        head,scleras[side] = split(head,coverage)

    pack = Package()
    pack.export("Torso_and_Shoulders",torso,"Body",0,(655,962))
    pack.export("Neck",neck,"Body",10,(655,845))
    pack.export("Face_Base",head,"Head",20,(655,786))
    pack.export("Mouth_Neutral",mouth,"Head/Mouth",30,(655,616))
    pack.export("Smile_Reference",smile,"Head/Mouth",31,(655,616),neutral=False,usage="pose guide")
    for side, offset in [("Right",0),("Left",20)]:
        eye = eyes[side]
        config = EYES[side]
        pivot = config["iris"][:2]
        pack.export(f"Eyebrow_{side}",brows[side],"Head",74+offset,pivot)
        group_name=f"Head/Eye_{side}"
        pack.export(f"Sclera_{side}",scleras[side],group_name,40+offset,pivot)
        mask_name = add_mask(pack,side,eye,group_name,config)
        clip_group = f"{group_name}/Clipped"
        pack.export(f"Iris_{side}",eye["disk"],clip_group,41+offset,pivot,mask=mask_name)
        pack.export(f"Corneal_Highlights_{side}",eye["glint"],clip_group,42+offset,pivot,mask=mask_name)
        opens,closed,half = lids[side]
        for label,plate in opens.items():
            pack.export(f"{label}_Eyelid_Open_{side}",plate,group_name,43+offset,pivot,
                     neutral=False,usage="mesh surface from open pose")
        pack.export(f"Upper_Eyelid_Half_{side}",half,group_name,44+offset,pivot,
                 neutral=False,usage="partial closure pose guide")
        pack.export(f"Eyelids_Closed_{side}",closed,group_name,45+offset,pivot,
                 neutral=False,usage="aligned closed pose guide")

    pack.save()
    for directory in (PREVIEWS,ROOT/"metadata"):
        directory.mkdir(parents=True,exist_ok=True)
    mesh = nodal_mesh_data(smile_mapping)
    (ROOT/"metadata/mesh-guides.json").write_text(json.dumps(mesh,indent=2),encoding="utf-8")
    no_iris = np.zeros_like(clean)
    for img in [torso,neck,head,mouth,*scleras.values(),*brows.values()]:
        no_iris = put_over(no_iris,img)
    neutral = gaze_preview(no_iris,eyes,0,0)
    poses = {"original":NEUTRAL,"neutral":neutral,"sin-iris":no_iris}
    for label,(dx,dy) in {"izquierda":(-7,0),"derecha":(7,0),"arriba":(0,-4),"abajo":(0,4)}.items():
        poses[f"mirada-{label}"] = gaze_preview(no_iris,eyes,dx,dy)
    poses["parpadeo-parcial"] = neutral
    poses["ojos-cerrados"] = no_iris
    for _,closed,half in lids.values():
        poses["parpadeo-parcial"] = put_over(poses["parpadeo-parcial"],half)
        poses["ojos-cerrados"] = put_over(poses["ojos-cerrados"],closed)
    poses["sonrisa"] = put_over(neutral,smile)
    moving = np.zeros_like(clean)
    for img in [neck,head,mouth,*scleras.values(),*brows.values()]:
        moving = put_over(moving,img)
    moving = gaze_preview(moving,eyes,0,0)
    poses["inclinacion"] = put_over(torso,tilt(moving,angle=1.5))
    for pose,data in mesh["yaw"].items():
        poses[f"giro-{pose.split('-')[1]}"] = put_over(torso,yaw_preview(moving,pose,data))
    raised = np.zeros_like(clean)
    for img in [torso,neck,head,mouth,*scleras.values(),*(move(img,0,-3) for img in brows.values())]:
        raised = put_over(raised,img)
    poses["cejas-elevadas"] = gaze_preview(raised,eyes,0,0)
    preview_sheets(poses)
    seam_sheet(poses)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--psd-only",action="store_true",help="Rebuild the PSD from the current PNGs and manifest.")
    args = parser.parse_args()
    if args.psd_only:
        build_psd(json.loads((ROOT/"metadata/assets-manifest.json").read_text(encoding="utf-8")))
    else:
        main()
