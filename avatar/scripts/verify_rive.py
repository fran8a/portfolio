"""Render and verify the authored Rive state machine without a cloud session."""
from __future__ import annotations

import argparse
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

AVATAR = Path(__file__).resolve().parents[1]
PROJECT = AVATAR / "rive/source"
EYES = np.s_[388:450,485:818]
FACE = np.s_[250:771,445:864]


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def rgb(file):
    return np.asarray(Image.open(file).convert("RGB"),dtype=np.int16)


def mae(a,b,where=None):
    diff = np.abs(a-b)
    return float(diff.mean() if where is None else diff[where].mean())


def capture(rive, project, work, commands):
    script=work/"poses.txt"
    script.write_text("\n".join([*commands,"quit"])+"\n",encoding="utf-8")
    proc=subprocess.run([str(rive),str(project),f"--commands={script}"],text=True,capture_output=True,
                        encoding="utf-8",errors="replace")
    require(proc.returncode==0 and not any(line.startswith("err ") for line in proc.stdout.splitlines()),
            proc.stdout+"\n"+proc.stderr)


def run(rive, work):
    commands = []
    def render(name,*steps):
        commands.extend(steps)
        commands.append(f"screenshot {(work / (name+'.png')).as_posix()}")
    render("neutral","data breathing=false","advance 22")
    for tag,x,y in [
        ("left",-1,0),("right",1,0),("up",0,-1),("down",0,1),
        ("ul",-1,-1),("ur",1,-1),("dl",-1,1),("dr",1,1),
    ]:
        render(tag,f"data lookX={x}",f"data lookY={y}","advance 2")
    render("head-left","data lookX=0","data lookY=0","data headX=-1","advance 3")
    render("head-right","data headX=1","advance 3")
    render("head-up","data headX=0","data headY=-1","advance 3")
    render("head-down","data headY=1","advance 3")
    render("tilt","data headY=0","data headTilt=-1","advance 3")
    render("combo","data lookX=0.65","data lookY=-0.8","data headX=0.8","data headY=-0.65","advance 3")
    render("blink-partial","data blink=1","advance 2")
    render("blink-closed","advance 3")
    render("blink-return","advance 15")
    render("react","data react=1","advance 11")
    render("react-return","advance 65")
    render("reduced","data reducedMotion=true","data react=1","data blink=1","advance 5")
    render("idle","data reducedMotion=false","data lookX=0","data lookY=0","data headX=0",
           "data headY=0","data headTilt=0","data breathing=true","advance 128")
    capture(rive,PROJECT,work,commands)
    base = rgb(work/"neutral.png")
    ref = Image.open(AVATAR/"previews/original.png").convert("RGBA")
    reference = Image.alpha_composite(Image.new("RGBA",ref.size,(*map(int,base[0,0]),255)),ref)
    reference = np.asarray(reference.convert("RGB"),dtype=np.int16)
    report = {"canvas":list(reversed(base.shape[:2])),"neutralVsMasterRgbMae":round(mae(base,reference),3),
              "neutralEyeRgbMae":round(mae(base,reference,EYES),3)}
    require(report["neutralVsMasterRgbMae"] < .6 and report["neutralEyeRgbMae"] < 1.8,
            f"Neutral differs from the PSD portrait: {report}")
    directions = {}
    for tag in ("left","right","up","down","ul","ur","dl","dr"):
        sample = rgb(work/(tag+".png"))
        motion = mae(sample,base,EYES)
        require(motion > .15 and mae(sample,base)>0, f"Missing ocular motion: {tag}")
        require(mae(sample,base,np.s_[500:700,:]) < .025,f"Face moves during gaze only: {tag}")
        directions[tag] = round(motion,3)
    report["gazeEyeRoiRgbMae"] = directions
    for name in ("head-left","head-right","head-up","head-down","tilt"):
        require(mae(rgb(work/(name+".png")),base,FACE)>.4,f"Missing {name}")
    yy,xx=np.indices(base.shape[:2])
    torso=(yy>=962)|((yy>=790)&((xx<=443)|(xx>=872)))
    collar=(yy>=797)&(yy<=867)&(((xx>=452)&(xx<=489))|((xx>=826)&(xx<=863)))
    report["horizontalTurnTorsoRgbMae"]={}
    report["horizontalTurnCollarRgbMae"]={}
    for name in ("head-left","head-right"):
        sample=rgb(work/(name+".png"))
        difference=round(mae(sample,base,torso),5)
        require(difference<.04,f"Torso moved during {name}: {difference}")
        report["horizontalTurnTorsoRgbMae"][name]=difference
        edge=round(mae(sample,base,collar),5)
        require(edge<.15,f"Neckline shifted during {name}: {edge}")
        report["horizontalTurnCollarRgbMae"][name]=edge
    combined = rgb(work/"combo.png")
    for name in ("blink-partial","blink-closed"):
        delta = round(mae(rgb(work/(name+".png")),combined,EYES),3)
        require(delta > .65,f"Missing {name}")
        report[name+"EyeRgbMae"] = delta
    for name in ("blink-return","react-return"):
        diff = round(mae(rgb(work/(name+".png")),combined),5)
        require(diff < .06,f"{name} does not restore the combined pose: {diff}")
        report[name+"RgbMae"] = diff
    reaction = round(mae(rgb(work/"react.png"),combined,FACE),3)
    require(reaction > .8,"Missing reaction")
    report["reactFaceRgbMae"] = reaction
    reduced = round(mae(rgb(work/"reduced.png"),base),5)
    require(reduced < .07,"Reduced motion must restore the neutral pose")
    report["reducedRgbMae"] = reduced
    rest = round(mae(rgb(work/"idle.png"),base),4)
    require(rest > .035,"Missing respiration")
    report["breathingRgbMae"] = rest
    return report


def unaffected(rive, old_scene, work):
    backup=work/"baseline-project"
    backup.mkdir(exist_ok=True)
    xml=old_scene.read_text(encoding="utf-8")
    xml=xml.replace('file="../../assets/',f'file="{(AVATAR/"assets").as_posix()}/')
    (backup/"scene.rml").write_text(xml,encoding="utf-8")
    (backup/"rive.yaml").write_text("name: Baseline yaw\n",encoding="utf-8")
    names_commands={
        "neutral":["data breathing=false","advance 22"],
        "gaze":["data lookX=-0.75","data lookY=0.55","advance 5"],
        "pitch":["data lookX=0","data lookY=0","data headY=-0.8","advance 5"],
        "tilt":["data headY=0","data headTilt=0.6","advance 5"],
        "blink":["data headTilt=0","data blink=1","advance 5"],
        "reaction":["advance 17","data react=1","advance 10"],
        "idle":["advance 60","data breathing=true","advance 95"],
    }
    paths=[]
    for name,project in (("before",backup),("after",PROJECT)):
        directory=work/name
        directory.mkdir(exist_ok=True)
        commands=[]
        for key,steps in names_commands.items():
            commands.extend(steps)
            commands.append(f"screenshot {(directory/(key+'.png')).as_posix()}")
        capture(rive,project,directory,commands)
        paths.append(directory)
    results={}
    for name in names_commands:
        a,b=(rgb(directory/(name+".png")) for directory in paths)
        difference=round(mae(a,b),5)
        require(difference<.06,f"{name} changed outside headX: {difference}")
        results[name]=difference
    return results


def contact_sheet(work,target):
    captions=[("head-left","Giro -15°"),("neutral","Neutral"),("head-right","Giro +15°"),
              ("combo","Giro y mirada"),("blink-closed","Giro y parpadeo"),("react","Giro y saludo")]
    page=Image.new("RGB",(1350,880),"#212933")
    draw=ImageDraw.Draw(page)
    for i,(name,label) in enumerate(captions):
        image=Image.open(work/(name+".png")).convert("RGB")
        image.thumbnail((450,450),Image.Resampling.LANCZOS)
        x,y=450*(i%3),440*(i//3)
        draw.text((x+8,y+5),label,fill="white")
        page.paste(image,(x,y+22))
    page.save(target,quality=95,subsampling=0)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("rive",type=Path,help="CLI 1.12 or later with headless commands")
    parser.add_argument("--capture-dir",type=Path)
    parser.add_argument("--report",type=Path)
    parser.add_argument("--baseline",type=Path,help="Previous scene.rml for the headX=0 regression comparison")
    parser.add_argument("--contact",type=Path)
    args=parser.parse_args()
    if args.capture_dir:
        work=args.capture_dir.resolve()
        work.mkdir(parents=True,exist_ok=True)
        report=run(args.rive,work)
        if args.baseline:
            report["otherAnimationsHeadXZeroRgbMae"]=unaffected(args.rive,args.baseline,work)
        if args.contact:
            contact_sheet(work,args.contact)
    else:
        with tempfile.TemporaryDirectory(prefix="portfolio-rive-") as directory:
            work=Path(directory)
            report=run(args.rive,work)
            if args.baseline:
                report["otherAnimationsHeadXZeroRgbMae"]=unaffected(args.rive,args.baseline,work)
            if args.contact:
                contact_sheet(work,args.contact)
    data=json.dumps(report,indent=2)+"\n"
    if args.report:
        args.report.write_text(data,encoding="utf-8")
    print(data,end="")


if __name__=="__main__":
    main()
