from pathlib import Path
import argparse
import json

import mediapipe as mp
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
REFERENCES = ROOT / "originals/references"
POSES = ["neutral", "head-left-15", "head-right-15", "eyes-closed", "subtle-smile"]
GROUPS = {
    "faceContour": [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109],
    "jaw": [234,93,132,58,172,136,150,149,176,148,152,377,400,378,379,365,397,288,361,323,454],
    "chin": [152,175,199],
    "nose": [168,6,1,2,98,327,4,5],
    "eyeRight": [33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7],
    "eyeLeft": [362,398,384,385,386,387,388,466,263,249,390,373,374,380,381,382],
    "irisRight": [468,469,470,471,472],
    "irisLeft": [473,474,475,476,477],
    "eyebrowRight": [70,63,105,66,107,55,65,52,53,46],
    "eyebrowLeft": [336,296,334,293,300,276,283,282,295,285],
    "lips": [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146,13,14,78,308],
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("model", type=Path)
    args = parser.parse_args()
    outline = json.loads((ROOT / "scripts/silhouette-points.json").read_text(encoding="utf-8"))
    options = mp.tasks.vision.FaceLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=str(args.model)),
        output_facial_transformation_matrixes=True,
    )
    output = {"origin": "top-left", "units": "source pixels", "groups": GROUPS,
              "method": "MediaPipe Face Landmarker, face mesh; hair/ear/neck manually marked in native reference coordinates",
              "convention": "Left/Right are anatomical. Pose names are the source filenames. zRaw uses MediaPipe units.",
              "poses": {}}
    with mp.tasks.vision.FaceLandmarker.create_from_options(options) as detector:
        for pose in POSES:
            im = Image.open(REFERENCES / f"{pose}.png").convert("RGBA")
            rgb = Image.alpha_composite(Image.new("RGBA", im.size, (90,90,90,255)), im).convert("RGB")
            result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.array(rgb)))
            if not result.face_landmarks:
                raise ValueError(f"Face detection failed: {pose}")
            points = [[round(p.x*im.width, 2), round(p.y*im.height, 2), round(p.z, 5)]
                      for p in result.face_landmarks[0]]
            output["poses"][pose] = {"canvas": list(im.size), "pointsXYZ": points,
                                      "manualXY": outline.get(pose, {})}
    (ROOT / "metadata/facial-landmarks.json").write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
