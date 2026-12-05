from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen

ROOT=Path(__file__).resolve().parent
CACHE=ROOT/".cache"
REV="da5f95a607f5e6b37755b38d3385d7f2853732e5"
BASE=f"https://raw.githubusercontent.com/USC-ICT/ICT-FaceKit/{REV}/"
MODES=28


def ensure_model():
    CACHE.mkdir(parents=True,exist_ok=True)
    files=["FaceXModel/generic_neutral_mesh.obj","FaceXModel/vertex_indices.json","LICENSE"]
    files.extend(f"FaceXModel/identity{i:03d}.obj" for i in range(MODES))
    def fetch(source):
        filename=Path(source).name
        target=(ROOT/"model"/"ICT-FaceKit-LICENSE.txt") if source=="LICENSE" else CACHE/filename
        if target.exists():
            return
        with urlopen(BASE+source,timeout=60) as response:
            data=response.read()
        tmp=target.with_suffix(target.suffix+".download")
        tmp.write_bytes(data)
        tmp.replace(target)
    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(fetch,files))
    return CACHE


if __name__=="__main__":
    ensure_model()
