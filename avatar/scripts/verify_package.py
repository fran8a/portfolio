from pathlib import Path
import hashlib
import json

import cv2
import numpy as np
from PIL import Image
from psd_tools import PSDImage

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "source"
INPUTS = ROOT / "originals"
METADATA = ROOT / "metadata"


def read_json(filename):
    return json.loads((METADATA/filename).read_text(encoding="utf-8"))


def check(condition, message):
    if not condition:
        raise ValueError(message)


def rgba(path):
    with Image.open(path) as image:
        check(image.mode == "RGBA", f"{path.name} must be RGBA.")
        return np.asarray(image).copy()


def sha(path):
    return hashlib.file_digest(path.open("rb"), "sha256").hexdigest()


def premultiply(image):
    pixels = np.asarray(image,dtype=np.float32)
    pixels[..., :3] *= pixels[...,3:]/255
    return pixels


def difference(a,b):
    error = np.abs(premultiply(a)-premultiply(b))
    visible = (a[...,3] > 0) | (b[...,3] > 0)
    changed = error[visible]
    return {"maeRgbVisible": round(float(changed[:,:3].mean()),3),
            "p99RgbVisible": round(float(np.percentile(changed[:,:3],99)),3),
            "maeAlphaVisible": round(float(changed[:,3].mean()),3)}


def inspection(original):
    resolution = original.image_resources.get_data(1005)
    refs = {}
    for file in sorted((INPUTS/"references").glob("*.png")):
        with Image.open(file) as im:
            refs[file.stem] = {"size":list(im.size),"format":im.format,"mode":im.mode,
                              "dpi":im.info.get("dpi"),"alphaRange":im.getchannel("A").getextrema(),
                              "alphaBounds":im.getchannel("A").getbbox(),"sha256":sha(file)}
    lm = read_json("facial-landmarks.json")
    neutral = np.array(lm["poses"]["neutral"]["pointsXYZ"],np.float32)[:,:2]
    anchors=[33,133,362,263,2,98,327,152]
    for name,ref in refs.items():
        points=np.array(lm["poses"][name]["pointsXYZ"],np.float32)[:,:2]
        mapping,_=cv2.estimateAffinePartial2D(points[anchors],neutral[anchors],method=cv2.LMEDS)
        aligned = np.c_[points[anchors],np.ones(len(anchors))]@mapping.T
        ref.update({"referenceNoseDeltaXY":(points[2]-neutral[2]).round(2).tolist(),
                    "similarityScaleOnStableFaceAnchors": round(float(np.linalg.norm(mapping[0,:2])),4),
                    "rmsResidualPx": round(float(np.sqrt(np.mean(np.sum((aligned-neutral[anchors])**2,axis=1)))),2)})
    return {"savedPsd":{"size":list(original.size),"format":"PSD", "depth":original.depth,
                        "dpi":[resolution.horizontal/65536,resolution.vertical/65536],
                        "sha256":sha(SOURCE/"avatar-master.psd"),
                        "layers":[{"name":layer.name, "bounds":list(layer.bbox), "visible":layer.visible,
                                   "lockedFlags":int(layer.locks or 0), "hasMask":layer.has_mask()}
                                  for layer in original.descendants()]},
            "references":refs}


def main():
    old = SOURCE/"avatar-master.psd"
    check(sha(old)==sha(INPUTS/"avatar-master.psd"),"The PSD backup differs from the original.")
    original = PSDImage.open(old)
    psd = PSDImage.open(SOURCE/"avatar-rig-ready.psd")
    check(psd.size==original.size,"PSD dimensions changed.")
    layers = {layer.name:layer for layer in psd.descendants()}
    check(layers["References"].visible is False and layers["Original_Backup"].visible is False,
          "Original/ref must be hidden.")
    check(bool(layers["Original_Backup"].locks),"PSD backup must be locked.")
    check(len([layer for layer in psd.descendants() if layer.name=="Clipped" and layer.has_mask()])==2,
          "Missing native masks on eye clipping groups.")
    manifest = read_json("assets-manifest.json")
    count = 0
    for entry in manifest["assets"]:
        full = rgba(ROOT/entry["fullCanvas"])
        cropped = rgba(ROOT/entry["optimized"])
        x,y,w,h = (entry[n] for n in ("x","y","width","height"))
        check(full.shape==(psd.height,psd.width,4),entry["name"])
        check(cropped.shape==(h,w,4) and np.array_equal(full[y:y+h,x:x+w],cropped),entry["name"])
        check(Image.fromarray(full[...,3]).getbbox()==(x,y,x+w,y+h),entry["name"])
        check(np.any(full[...,3]==0) and np.any(full[...,3]>0),entry["name"])
        check(layers[entry["name"]].visible == entry["neutralVisible"],entry["name"])
        if entry["mask"]:
            check(entry["mask"] in layers and layers[entry["mask"]].visible is False,entry["mask"])
        count+=1
    original_preview = rgba(ROOT/"previews/original.png")
    expected = rgba(ROOT/"previews/neutral.png")
    old_art = np.asarray(next(l for l in original if l.name=="original-backup").topil().convert("RGBA"))
    check(np.array_equal(old_art,original_preview),"Original preview differs from master art.")
    merged = np.asarray(psd.topil().convert("RGBA"))
    recomposed = np.asarray(psd.composite(force=True).convert("RGBA"))
    merged_diff = difference(expected, merged)
    recomposed_diff = difference(expected, recomposed)
    check(merged_diff["maeRgbVisible"] < 2 and recomposed_diff["maeRgbVisible"] < 2,
          f"PSD and working composite diverge. Merged {merged_diff}. Flattened {recomposed_diff}.")
    master_diff = difference(original_preview,expected)
    check(master_diff["maeRgbVisible"] < 1 and master_diff["p99RgbVisible"] < 4,
          f"Reconstructed neutral differs from the original: {master_diff}")
    report = {"inputs":inspection(original),"verifiedPngPairs":count,
              "nativeEyeGroupMasks":2, "originalVsReconstructed":master_diff,
              "previewVsPsdMerged":merged_diff,"previewVsPsdRecomposited":recomposed_diff}
    (METADATA/"validation.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
    print(json.dumps({k:v for k,v in report.items() if k!="inputs"},indent=2))


if __name__ == "__main__":
    main()
