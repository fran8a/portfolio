const canvas = document.querySelector("#avatar");
const stage = document.querySelector("#stage");
const settings = document.querySelector("#inputs");
const status = document.querySelector("#status");
const systemMotion = matchMedia("(prefers-reduced-motion: reduce)");
const axes = ["lookX", "lookY", "headX", "headY", "headTilt"];
const state = Object.fromEntries(axes.map(name => [name, 0]));
const motion = {
  lookX: 0, lookY: 0, headX: 0, headY: 0, headTilt: 0,
  eyeGain: 1, headGain: .9, limit: 1, easing: 1,
};
const toggles = Object.fromEntries(["track", "breathing", "autoBlink", "reducedMotion"]
  .map(id => [id, document.getElementById(id)]));
const buttons = Object.fromEntries(["blink", "react", "reset"]
  .map(id => [id, document.getElementById(id)]));

const sliderGroups = [
  ["Mirada", [["lookX", "Horizontal", -1, 1], ["lookY", "Vertical", -1, 1]]],
  ["Cabeza", [["headX", "Horizontal", -1, 1], ["headY", "Vertical", -1, 1], ["headTilt", "Inclinación", -1, 1]]],
  ["Respuesta", [
    ["eyeGain", "Sens. ojos", .25, 2], ["headGain", "Sens. cabeza", .25, 2],
    ["limit", "Límite", .2, 1], ["easing", "Velocidad", .25, 2],
  ]],
];
const sliders = new Map();
for (const [title, controls] of sliderGroups) {
  const group = document.createElement("div");
  group.className = "sliders";
  const label = document.createElement("h3");
  label.textContent = title;
  group.append(label);
  for (const [name, description, min, max] of controls) {
    const row = document.createElement("label");
    row.className = "slider";
    const span = document.createElement("span");
    span.textContent = description;
    const range = document.createElement("input");
    Object.assign(range, { id: name, type: "range", min, max, step: .01, value: motion[name] });
    range.setAttribute("aria-label", `${title} ${description}`);
    const output = document.createElement("output");
    output.htmlFor = name;
    output.value = Number(range.value).toFixed(2);
    range.addEventListener("input", () => {
      motion[name] = Number(range.value);
      output.value = motion[name].toFixed(2);
      if (axes.includes(name)) toggles.track.checked = false;
    });
    row.append(span, range, output);
    group.append(row);
    sliders.set(name, { range, output });
  }
  document.querySelector("#sliders").append(group);
}

let player;
let binding;
let resize;
let request;
let hovered = false;
let pointer = { x: 0, y: 0 };
let lastFrame = 0;
let blinkAt = Infinity;
let glanceAt = Infinity;
let glance = { x: 0, y: 0 };
let lastReaction = -Infinity;
let lastBlink = -Infinity;
const clamp = (n, limit = 1) => Math.max(-limit, Math.min(limit, n));
const now = () => performance.now();
const nextBlink = t => t + 3000 + Math.random() * 4000;

function syncMotionOptions() {
  if (!binding) return;
  const reduced = toggles.reducedMotion.checked;
  binding.reducedMotion.value = reduced;
  binding.breathing.value = toggles.breathing.checked;
  buttons.blink.disabled = reduced;
  buttons.react.disabled = reduced;
  stage.dataset.motion = reduced ? "reduced" : "full";
  blinkAt = nextBlink(now());
}

function trigger(name) {
  const t = now();
  if (!binding || toggles.reducedMotion.checked) return;
  if (name === "react") {
    if (t - lastReaction < 980) return;
    lastReaction = t;
  } else {
    if (t - lastBlink < 220) return;
    lastBlink = t;
    blinkAt = nextBlink(t);
  }
  binding[name].trigger();
}

function tick(time) {
  const dt = Math.min(100, time - (lastFrame || time));
  lastFrame = time;
  const reduced = toggles.reducedMotion.checked;
  const follow = toggles.track.checked;
  if (!reduced && toggles.autoBlink.checked && time >= blinkAt) trigger("blink");
  if (time >= glanceAt) {
    glance = { x: (Math.random() - .5) * .32, y: (Math.random() - .5) * .18 };
    glanceAt = time + 4000 + Math.random() * 2000;
  }
  const restGlance = toggles.breathing.checked && !hovered && glanceAt - time < 550;
  const aim = hovered ? pointer : restGlance ? glance : { x: 0, y: 0 };
  const targets = follow ? {
    lookX: aim.x * motion.eyeGain, lookY: aim.y * motion.eyeGain,
    headX: aim.x * motion.headGain, headY: aim.y * motion.headGain * .75,
    headTilt: aim.x * motion.headGain * .55,
  } : motion;
  for (const axis of axes) {
    const target = reduced ? 0 : clamp(targets[axis], motion.limit);
    const rate = axis.startsWith("look") ? 19 : 7.5;
    const eased = target + (state[axis] - target) * Math.exp(-rate * motion.easing * dt / 1000);
    const value = reduced || Math.abs(eased - target) < .0005 ? target : eased;
    if (value !== state[axis]) {
      state[axis] = value;
      binding[axis].value = value;
    }
  }
  if (binding.isHovered.value !== hovered) binding.isHovered.value = hovered;
  request = requestAnimationFrame(tick);
}

canvas.addEventListener("pointermove", event => {
  hovered = true;
  const bounds = canvas.getBoundingClientRect();
  const scale = Math.min(bounds.width / 1312, bounds.height / 1199);
  const portraitWidth = 1312 * scale;
  const portraitHeight = 1199 * scale;
  const x = event.clientX - bounds.left - (bounds.width - portraitWidth) / 2;
  const y = event.clientY - bounds.top - (bounds.height - portraitHeight) / 2;
  pointer = { x: clamp((x / portraitWidth - .5) / .46), y: clamp((y / portraitHeight - .4) / .44) };
});
for (const event of ["pointerleave", "pointercancel"]) {
  canvas.addEventListener(event, () => { hovered = false; });
}
canvas.addEventListener("click", () => trigger("react"));
buttons.blink.addEventListener("click", () => trigger("blink"));
buttons.react.addEventListener("click", () => trigger("react"));
buttons.reset.addEventListener("click", () => {
  hovered = false;
  for (const axis of axes) {
    motion[axis] = 0;
    sliders.get(axis).range.value = "0";
    sliders.get(axis).output.value = "0.00";
  }
});

document.querySelector("#tone").addEventListener("change", event => { stage.dataset.tone = event.target.value; });
document.querySelector("#zoom").addEventListener("click", event => {
  const button = event.currentTarget;
  const next = button.getAttribute("aria-pressed") === "false";
  button.setAttribute("aria-pressed", String(next));
  button.textContent = next ? "Tamaño normal" : "Ampliar";
});
toggles.reducedMotion.checked = systemMotion.matches;
const useSystemMotion = event => {
  toggles.reducedMotion.checked = event.matches;
  syncMotionOptions();
};
systemMotion.addEventListener("change", useSystemMotion);
for (const id of ["breathing", "autoBlink", "reducedMotion"]) {
  toggles[id].addEventListener("change", syncMotionOptions);
}

function fail(message) {
  status.textContent = message;
  settings.disabled = true;
  stage.dataset.ready = "error";
}

try {
  const api = globalThis.rive;
  api.RuntimeLoader.setWasmUrl("/runtime/rive.wasm");
  api.RuntimeLoader.setWasmFallbackUrl("/runtime/rive_fallback.wasm");
  player = new api.Rive({
    src: "/avatar.riv",
    canvas,
    artboard: "Avatar",
    stateMachines: "AvatarController",
    autoplay: true,
    autoBind: true,
    enableRiveAssetCDN: false,
    layout: new api.Layout({ fit: api.Fit.Contain, alignment: api.Alignment.Center }),
    onLoad() {
      const model = player.viewModelInstance;
      if (!model) return fail("View Model no disponible");
      binding = Object.fromEntries([
        ...axes.map(name => [name, model.number(name)]),
        ...["breathing", "isHovered", "reducedMotion"].map(name => [name, model.boolean(name)]),
        ...["blink", "react"].map(name => [name, model.trigger(name)]),
      ]);
      if (Object.values(binding).some(value => !value)) {
        binding = undefined;
        return fail("Controles de Rive incompletos");
      }
      resize = new ResizeObserver(() => player.resizeDrawingSurfaceToCanvas());
      resize.observe(canvas);
      window.addEventListener("resize", resizeCanvas);
      resizeCanvas();
      syncMotionOptions();
      glanceAt = now() + 5000;
      settings.disabled = false;
      status.textContent = "Rive WebGL2";
      stage.dataset.ready = "true";
      request = requestAnimationFrame(tick);
    },
    onLoadError(event) {
      console.error("Rive", event);
      fail("No se pudo cargar el avatar");
    },
  });
} catch (error) {
  console.error(error);
  fail("WebGL2 no disponible");
}

function resizeCanvas() {
  player.resizeDrawingSurfaceToCanvas();
}

window.addEventListener("pagehide", event => {
  if (event.persisted) return;
  cancelAnimationFrame(request);
  resize?.disconnect();
  window.removeEventListener("resize", resizeCanvas);
  systemMotion.removeEventListener("change", useSystemMotion);
  player?.cleanup();
});
