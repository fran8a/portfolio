from pathlib import Path
import json
from PIL import Image
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parent
OUT = REPO / "src/assets/avatar-v1"
MANIFEST = json.loads((ROOT / "metadata/assets-manifest.json").read_text(encoding="utf-8"))
ENTRIES = {entry["name"]: entry for entry in MANIFEST["assets"]}
SIZE = (MANIFEST["canvas"]["width"], MANIFEST["canvas"]["height"])


def load(entry):
    with Image.open(ROOT / entry["optimized"]) as image:
        return image.convert("RGBA")


def composite(names):
    stack = Image.new("RGBA", SIZE)
    for name in names:
        entry = ENTRIES[name]
        stack.alpha_composite(load(entry), (entry["x"], entry["y"]))
    return stack


def crop(image):
    bounds = image.getchannel("A").getbbox()
    return image.crop(bounds), bounds[:2]


def main():
    idle = Image.open(ROOT / "previews/neutral.png").convert("RGBA")
    idle.save(REPO / "public/portrait-v1.webp", quality=95, method=6, exact=True)
    stationary = ["Torso_and_Shoulders", "Neck"]
    moving = [entry["name"] for entry in ENTRIES.values() if entry["neutralVisible"]
              and not entry["mask"] and entry["name"] not in stationary]
    torso, torso_xy = crop(composite(stationary))
    face, face_xy = crop(composite(moving))
    sprites = [("torso", torso, torso_xy), ("head", face, face_xy)]
    eyelids = []
    info = {"width": SIZE[0], "height": SIZE[1], "pivot": [655, 786], "eyes": []}
    for side in ["Right", "Left"]:
        iris, glint, clipping = (ENTRIES[f"{name}_{side}"] for name in ["Iris", "Corneal_Highlights", "Eye_Mask"])
        for entry in [iris, glint]:
            sprites.append((entry["name"], load(entry), (entry["x"], entry["y"])))
        for name in ["Upper_Eyelid_Half", "Eyelids_Closed"]:
            entry = ENTRIES[f"{name}_{side}"]
            eyelids.append((entry["name"], load(entry), (entry["x"], entry["y"])))
        path = ElementTree.parse(ROOT / clipping["svg"]).find("{*}path").get("d")
        info["eyes"].append({"iris": iris["name"], "glint": glint["name"], "path": path,
                             "center": [iris["pivotCanvas"]["x"], iris["pivotCanvas"]["y"]]})

    def pack(items, width, destination):
        gap = 3
        x, y, row = gap, gap, 0
        rects = {}
        placed = []
        for key, image, (left, top) in items:
            if x + image.width + gap > width:
                x, y, row = gap, y + row + gap, 0
            rects[key] = [x, y, image.width, image.height, left, top]
            placed.append((image, (x, y)))
            x += image.width + gap
            row = max(row, image.height)
        atlas = Image.new("RGBA", (width, y + row + gap))
        for image, offset in placed:
            atlas.paste(image, offset)
        atlas.save(destination, quality=95, method=6, exact=True)
        return rects

    info["sprites"] = pack(sprites, SIZE[0] + 6, OUT / "portrait.webp")
    info["gazeRange"] = [MANIFEST["validatedGazeDeltas"]["right"][0],
                         MANIFEST["validatedGazeDeltas"]["down"][1]]
    (OUT / "portrait.json").write_text(json.dumps(info, indent=2) + "\n", encoding="utf-8")
    blink = REPO / "avatar/playground"
    blink_layers = pack(eyelids, 305, blink / "v1-blink.webp")
    (blink / "v1-blink.json").write_text(json.dumps(blink_layers, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
