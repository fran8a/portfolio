import assert from "node:assert/strict";
import { once } from "node:events";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { createViewerServer } from "./server.mjs";

const server=createViewerServer().listen(0,"127.0.0.1");
await once(server,"listening");
const origin=`http://127.0.0.1:${server.address().port}`;
const brave="C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe";
let browser;

function closedSurface() {
  const model = JSON.parse(readFileSync(new URL("./model/head.json", import.meta.url), "utf8"));
  const xyz = readFileSync(new URL("./model/vertices.bin", import.meta.url));
  const tris = readFileSync(new URL("./model/triangles.bin", import.meta.url));
  assert.equal(xyz.length, model.vertices * model.stride * 4);
  assert.equal(tris.length, model.triangles * 12);
  const edges = new Map();
  for (let k = 0; k < tris.length; k += 12) {
    const a = tris.readUInt32LE(k), b = tris.readUInt32LE(k + 4), c = tris.readUInt32LE(k + 8);
    for (const [u,v] of [[a,b],[b,c],[c,a]]) {
      assert.ok(u < model.vertices && v < model.vertices && u !== v);
      const key = Math.min(u,v) * model.vertices + Math.max(u,v);
      const edge = edges.get(key) || [0,0];
      edges.set(key,[edge[0]+1,edge[1]+Math.sign(v-u)]);
    }
  }
  assert.ok([...edges.values()].every(([count, direction]) => count === 2 && direction === 0),
    "The front and rear caps must share the same closed, oriented rim");
  return { vertices:model.vertices, triangles:model.triangles, weldedEdges:edges.size };
}

function pixels(a,b,x0,y0,x1,y1) {
  let sum=0;
  for (let y=y0;y<y1;y++) {
    for (let x=x0;x<x1;x++) {
      const i=(y*a.width+x)*4;
      for (let c=0;c<3;c++) sum+=Math.abs(a.data[i+c]-b.data[i+c]);
    }
  }
  return sum/((x1-x0)*(y1-y0)*3);
}

try {
  const geometry=closedSurface();
  browser=await chromium.launch({
    executablePath:process.env.FACE3D_CHROMIUM || (existsSync(brave)?brave:undefined),
    args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"],
  });
  const page=await browser.newPage({viewport:{width:1060,height:930},deviceScaleFactor:2});
  const errors=[];
  page.on("pageerror", e=>errors.push(e.message));
  page.on("console", msg=>{ if (msg.type()==="error") errors.push(msg.text()); });
  page.on("response", response=>{
    if (new URL(response.url()).origin!==origin || response.status()>=400) {
      errors.push(`${response.status()} ${response.url()}`);
    }
  });
  await page.goto(origin);
  await page.locator("#stage[data-ready=true]").waitFor({timeout:25000});
  const view=page.locator("#stage");
  const tilt=page.locator("#yaw");
  const dump=process.env.FACE3D_CAPTURE_DIR;
  if (dump) mkdirSync(dump,{recursive:true});
  async function capture(filename, wholePage=false) {
    if (dump && filename) {
      const target=wholePage?page:view;
      await target.screenshot({path:join(dump,filename),scale:"css"});
    }
    return PNG.sync.read(await view.screenshot({scale:"css"}));
  }
  async function angle(value) {
    await tilt.evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event("input",{bubbles:true}));},value);
    assert.equal(await view.getAttribute("data-angle"),String(value));
  }
  const neutral=await capture("neutral.png");
  const w=neutral.width,h=neutral.height;
  const lower=[Math.round(w*.31),Math.round(h*.87),Math.round(w*.69),Math.round(h*.97)];
  const face=[Math.round(w*.3),Math.round(h*.21),Math.round(w*.69),Math.round(h*.69)];
  const center=(Math.round(h*.51)*w+Math.round(w*.5))*4;
  assert.ok(neutral.data[center]>135 && neutral.data[center]>neutral.data[center+2]+22,"neutral portrait must be visible");
  assert.ok(await page.locator("canvas").evaluate(c=>c.width>=c.clientWidth*1.9),"DPR 2");
  const turns={};
  for(const v of [-15,-10,-5,5,10,15]) {
    await angle(v);
    const sample=await capture(v===-15?"menos-15.png":v===15?"mas-15.png":undefined);
    const facialChange=pixels(sample,neutral,...face);
    const bodyChange=pixels(sample,neutral,...lower);
    assert.ok(facialChange>1.2,`head still at ${v}°`);
    assert.ok(bodyChange<.035,`torso moves at ${v}°`);
    turns[v]={facialChange:Number(facialChange.toFixed(3)),torsoChange:Number(bodyChange.toFixed(5))};
  }
  await page.locator("#reset").click();
  assert.equal(await view.getAttribute("data-angle"),"0");
  assert.ok(pixels(await capture(),neutral,...face)<.02,"neutral must be reversible");
  await angle(15);
  await page.locator("#tone").selectOption("light");
  await capture("visor-claro.png",true);
  await page.locator("#wire").check();
  await capture("malla.png");
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"mobile layout");
  assert.deepEqual(errors,[]);
  const report=JSON.stringify({renderer:"Three.js WebGL2",geometry,turns,reset:true,dpr:2,mobile:true},null,2);
  if (dump) writeFileSync(join(dump,"validation.json"),report+"\n");
  console.log(report);
} finally {
  await browser?.close();
  server.close();
}
