import * as THREE from "/three/three.module.js";

const canvas = document.querySelector("#portrait");
const stage = document.querySelector("#stage");
const status = document.querySelector("#status");
const controls = document.querySelector("#controls");
const slider = document.querySelector("#yaw");
const degrees = document.querySelector("#value");
const wire = document.querySelector("#wire");
let player;

async function get(path, kind) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`No se pudo leer ${path} (${response.status})`);
  return response[kind]();
}

const vertexShader = /* glsl */ `
  attribute vec2 neutralUv;
  attribute vec2 rightUv;
  attribute vec2 leftUv;
  attribute vec3 weights;
  attribute float back;
  varying vec2 nUv;
  varying vec2 rUv;
  varying vec2 lUv;
  varying vec3 weight;
  varying float rear;
  void main() {
    nUv = neutralUv;
    rUv = rightUv;
    lUv = leftUv;
    weight = weights;
    rear = back;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D sourceNeutral;
  uniform sampler2D sourceRight;
  uniform sampler2D sourceLeft;
  uniform sampler2D silhouette;
  uniform sampler2D sideFill;
  uniform vec3 correctionRight;
  uniform vec3 correctionLeft;
  varying vec2 nUv;
  varying vec2 rUv;
  varying vec2 lUv;
  varying vec3 weight;
  varying float rear;

  float inPicture(vec2 uv) {
    return step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  }

  void main() {
    float sourceAlpha = texture2D(silhouette, nUv).r;
    float neckline = 1.0 - smoothstep(775.0, 832.0, (1.0 - nUv.y) * 1199.0);
    float alpha = min(neckline, max(sourceAlpha, 0.98 * neckline));
    if (alpha < 0.012) discard;
    vec4 n = texture2D(sourceNeutral, nUv);
    vec4 r = texture2D(sourceRight, rUv);
    vec4 l = texture2D(sourceLeft, lUv);
    vec3 w = weight;
    w.y *= inPicture(rUv) * smoothstep(0.68, 0.98, r.a);
    w.z *= inPicture(lUv) * smoothstep(0.68, 0.98, l.a);
    vec3 fallback = texture2D(sideFill, nUv).rgb;
    vec3 right = max(vec3(0.0), r.rgb + correctionRight);
    vec3 left = max(vec3(0.0), l.rgb + correctionLeft);
    float rearBlend = smoothstep(.0, 1.0, rear);
    w.x *= 1.0 - rearBlend;
    vec3 base = mix(fallback, n.rgb, (1.0 - rearBlend) * smoothstep(.2,.95,n.a));
    // Exposure and alignment of the synthetic side references are imperfect.
    // Suppress projections from a nearby but anatomically different region.
    w.y *= 1.0 - smoothstep(0.10, 0.30, distance(right, base));
    w.z *= 1.0 - smoothstep(0.10, 0.30, distance(left, base));
    float neutralWeight = max(w.x, mix(0.16, 0.33, rearBlend));
    vec3 rgb = (neutralWeight * base + w.y * right + w.z * left) / (neutralWeight + w.y + w.z);
    gl_FragColor = vec4(rgb, alpha);
    #include <colorspace_fragment>
  }
`;

async function loadMesh() {
  const paths = ["/model/head.json", "/model/vertices.bin", "/model/triangles.bin"];
  const loader = new THREE.TextureLoader();
  const images = ["/photos/neutral.png", "/photos/head-right-15.png", "/photos/head-left-15.png",
    "/model/mask.png", "/model/body.png", "/model/side-fill.jpg"];
  const [[spec, vertices, triangles], textures] = await Promise.all([
    Promise.all([get(paths[0], "json"), get(paths[1], "arrayBuffer"), get(paths[2], "arrayBuffer")]),
    Promise.all(images.map(path => loader.loadAsync(path))),
  ]);
  const data = new Float32Array(vertices);
  if (data.length !== spec.vertices * spec.stride) throw new Error("Tamaño de malla inesperado");
  const buffer = new THREE.InterleavedBuffer(data, spec.stride);
  const mesh = new THREE.BufferGeometry();
  for (const [key, count, offset] of [
    ["position", 3, 0], ["neutralUv", 2, 3], ["rightUv", 2, 5],
    ["leftUv", 2, 7], ["weights", 3, 9], ["back", 1, 12],
  ]) {
    mesh.setAttribute(key, new THREE.InterleavedBufferAttribute(buffer, count, offset));
  }
  mesh.setIndex(new THREE.BufferAttribute(new Uint32Array(triangles), 1));
  mesh.computeBoundingSphere();
  const [neutral, right, left, mask, body, fill] = textures;
  for (const tex of [neutral, right, left, body, fill]) {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
  }
  mask.colorSpace = THREE.NoColorSpace;
  const delta = v => new THREE.Vector3(...v.map(x => x * .46 / 255));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      sourceNeutral: {value: neutral}, sourceRight: {value: right}, sourceLeft: {value: left},
      silhouette: {value: mask}, sideFill: {value: fill}, correctionRight: {value: delta(spec.correction[0])},
      correctionLeft: {value: delta(spec.correction[1])},
    },
    vertexShader, fragmentShader, transparent: true, side: THREE.DoubleSide, forceSinglePass: true,
  });
  return { spec, mesh, body, material, textures };
}

async function start() {
  const { spec, mesh, body, material, textures } = await loadMesh();
  const renderer = new THREE.WebGLRenderer({canvas, alpha:true, antialias:true});
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const [cx, cy] = spec.center;
  const camera = new THREE.OrthographicCamera(-cx, spec.width-cx, cy, cy-spec.height, 5, 1900);
  camera.position.z = 1300;
  const torso = new THREE.Mesh(new THREE.PlaneGeometry(spec.width, spec.height),
    new THREE.MeshBasicMaterial({ map: body, transparent: true, depthTest: false, depthWrite: false }));
  torso.position.set(spec.width/2-cx, cy-spec.height/2, -500);
  torso.renderOrder = 0;
  scene.add(torso);
  const head = new THREE.Mesh(mesh, material);
  head.renderOrder = 1;
  scene.add(head);
  // Two views of the same rigid XYZ buffer. Draw only the front-facing
  // wireframe for inspection, as the cap behind it would obscure the relief.
  const wireMaterial = new THREE.MeshBasicMaterial({
    color: 0xa4e9dc, wireframe: true, transparent: true, opacity: .62,
  });
  const grid = new THREE.Mesh(mesh, wireMaterial);
  grid.renderOrder = 2;
  scene.add(grid);

  function draw() {
    const angle = Number(slider.value);
    head.rotation.y = THREE.MathUtils.degToRad(angle);
    grid.rotation.y = head.rotation.y;
    grid.visible = wire.checked;
    renderer.render(scene, camera);
    const formatted = angle.toLocaleString("es-AR", {maximumFractionDigits: 1});
    degrees.value = `${angle > 0 ? "+" : ""}${formatted}°`;
    stage.dataset.angle = String(angle);
  }
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2.5));
    const { width, height } = canvas.getBoundingClientRect();
    renderer.setSize(Math.round(width), Math.round(height), false);
    draw();
  }
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);
  window.addEventListener("resize", resize);
  slider.addEventListener("input", draw);
  wire.addEventListener("change", draw);
  document.querySelector("#reset").addEventListener("click", () => {
    slider.value = "0";
    draw();
  });
  document.querySelector("#tone").addEventListener("change", event => {
    stage.dataset.tone = event.currentTarget.value;
  });
  player = () => {
    watcher.disconnect();
    window.removeEventListener("resize", resize);
    wireMaterial.dispose();
    material.dispose();
    torso.material.dispose();
    torso.geometry.dispose();
    mesh.dispose();
    for (const texture of textures) texture.dispose();
    renderer.dispose();
  };
  resize();
  controls.disabled = false;
  status.textContent = "WebGL2";
  stage.dataset.ready = "true";
}

start().catch(error => {
  console.error(error);
  status.textContent = "No se pudo iniciar el retrato";
  stage.dataset.ready = "error";
});
window.addEventListener("pagehide", (event) => { if (!event.persisted) player?.(); });
