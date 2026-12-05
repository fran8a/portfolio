# Modelo de la animacion principal

Este proyecto consigue la transicion principal con una combinacion de Vue, Three.js, GSAP ScrollTrigger, Lenis y shaders GLSL. No es una transicion de ruta ni un simple fade entre dos pantallas: es una escena 3D persistente en un canvas sticky, sincronizada con scroll, donde se mezclan pesos de escenas para transformar la habitacion clara del hero en el laboratorio/holograma azul del about.

## Librerias usadas

### Runtime

```bash
npm install vue three gsap lenis howler
```

- `vue`: estructura de componentes, refs, lifecycle hooks y sincronizacion del DOM.
- `three`: render WebGL, modelos GLB, shaders, camara, escenas, render targets y proyeccion de puntos 3D a HTML.
- `gsap`: motor central de animacion.
- `gsap/ScrollTrigger`: vincula timelines al scroll con `scrub: true`.
- `lenis`: scroll suave; alimenta `ScrollTrigger.update()` y una velocidad de scroll usada en efectos electricos.
- `howler`: audio interactivo. No es obligatorio para la transicion visual, pero suma sensacion de interfaz viva.

### Desarrollo

```bash
npm install -D vite @vitejs/plugin-vue typescript vue-tsc sass vite-plugin-glsl @types/three @types/node prettier
```

- `vite`: bundler.
- `vite-plugin-glsl`: permite importar shaders `.glsl` desde TypeScript.
- `sass`: estilos SCSS del layout sticky, header, cajas holograficas, variables y mixins.
- `vue-tsc` y `typescript`: tipado.

### Imports importantes de Three

```ts
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
```

`GLTFLoader` carga modelos. `SkeletonUtils.clone` duplica el avatar con esqueleto sin romper animaciones. `mergeGeometries` crea una geometria unica para el avatar holografico.

## Idea central

La transicion entre las dos capturas funciona asi:

1. La primera pantalla es el estado `hero`: fondo beige, habitacion 3D visible, texto grande HTML encima y camara mirando el escritorio.
2. Al hacer scroll entra el spacer `#about`, pero la pantalla visual sigue sticky.
3. `ScrollTrigger` cambia valores numericos compartidos: `sceneWeightsInOut.hero.out`, `sceneWeightsInOut.about.in`, `sceneWeightsInOut["about-1"].in`, `aboutProgress`.
4. En cada frame, GSAP llama ticks que recalculan pesos, camara, parallax, shaders, modelos y posiciones de HTML.
5. La habitacion se escala, se desplaza y se apaga; el laboratorio azul, grid, avatar holografico y cajas HUD aparecen progresivamente.
6. La camara no salta: interpola implicitamente con un promedio ponderado entre waypoints de escena.

El patron importante para copiar es: **scroll -> valores compartidos -> ticks WebGL/DOM -> render continuo**.

## Estructura relevante del proyecto

```txt
src/
  main.ts                         # registra ScrollTrigger
  features/home/components/
    Home.vue                      # monta canvas sticky e inicializa three/animations
    Hero.vue                      # texto de la primera pantalla
    About.vue                     # conecta DOM HUD con transitions.about.setup()
    BoxDescription.vue            # caja HTML proyectada sobre punto 3D
    BoxServices.vue               # caja HTML proyectada sobre punto 3D
    BoxDetails.vue                # caja HTML proyectada sobre punto 3D
    ProgressCount.vue             # contador ligado a aboutProgress
  animations/
    index.ts                      # init/destroy global
    scenes.ts                     # pesos de escenas
    waypoints.ts                  # mezcla posicion/foco de camara
    waypoints-data.ts             # coordenadas de camara por escena
    transitions/about.ts          # transicion hero -> about/holograma
  three/
    index.ts                      # bootstrap WebGL
    core/
      camera.ts                   # camara, lookAt, parallax
      renderer.ts                 # render loop y render target
      renderTarget/index.ts       # textura azul para fondo/holograma
    objects/
      room/                       # habitacion clara
      lab/                        # base, brillo, particulas, electricidad
      avatar/                     # avatar normal + holograma
      grid-floor/                 # piso/grid shader
      dark-plane/                 # plano fullscreen con textura del render target
  shaders/
    hologram/
    grid-floor/
    lab-*
    avatar-*
```

## Layout que hace posible la transicion

En `Home.vue` el canvas ocupa una pantalla completa y vive dentro de un bloque sticky:

```vue
<div class="intro-wrapper">
  <div class="intro-sticky">
    <canvas class="three-canvas"></canvas>
    <About :spacer-ref="aboutSpacerRef" />
  </div>

  <Hero class="intro-hero" id="hero" />
  <div class="intro-wrapper-spacer"></div>
  <div class="about-spacer" ref="aboutSpacerRef" id="about"></div>
</div>
```

El CSS clave:

```scss
.intro-sticky {
  top: 0;
  left: 0;
  width: 100%;
  min-height: calc(var(--lvh) * 100);
  max-height: calc(var(--lvh) * 100);
  overflow: hidden;
  z-index: -1;
}

.intro-sticky-visible {
  position: sticky;
}

.intro-hero {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  min-height: calc(var(--lvh) * 100);
  max-height: calc(var(--lvh) * 100);
  overflow: hidden;
}

.about-spacer {
  min-height: calc(var(--lvh) * 250);
  max-height: calc(var(--lvh) * 250);
}
```

Ese `about-spacer` de 250vh da tiempo de scroll para animar una sola pantalla. El usuario siente que cambia de mundo, pero tecnicamente sigue viendo el mismo canvas sticky.

## Inicializacion

En `main.ts`:

```ts
import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
```

En `Home.vue`:

```ts
onMounted(() => {
  three.init(canvas);
  gsap.ticker.add(updateCursor);
});

watchEffect((onInvalidate) => {
  if (!preloaderVisible.value) {
    animations.init();
  }

  onInvalidate(() => {
    animations.destroy();
  });
});
```

En `three/index.ts`, el canvas espera a que carguen modelos/texturas:

```ts
resources.once("ready", () => {
  threeSizes.init(canvas);
  camera.init();
  renderTarget.init();
  renderer.init(canvas);
  objects.init();
  raycast.init();
});
```

## Precarga de assets

El proyecto centraliza assets en `sources.ts`:

```ts
export const sources = [
  { name: "avatar-model", type: "gltfModel", path: avatarModel },
  { name: "lab-model", type: "gltfModel", path: labModel },
  { name: "room-model", type: "gltfModel", path: roomModel },
  { name: "room-texture", type: "texture", path: roomTexture },
  { name: "matcap-skin", type: "texture", path: matcapSkin },
  { name: "face-texture", type: "texture", path: faceTexture },
] as const;
```

`resources.ts` usa `GLTFLoader` y `TextureLoader`, guarda todo en `resources.items` y emite:

- `progress`: para preloader.
- `ready`: para inicializar Three.

Si copias el sistema, manten este contrato: los objetos 3D nunca deben inicializarse antes de `resources.ready`.

## Sistema de pesos de escena

`animations/scenes.ts` define pesos globales:

```ts
export const sceneWeights = {
  hero: 1,
  about: 0,
  "about-1": 0,
  "about-2": 0,
  projects: 0,
  contact: 0,
};

export const sceneWeightsInOut = {
  hero: { in: 1, out: 0 },
  about: { in: 0, out: 0 },
  "about-1": { in: 0, out: 0 },
  "about-2": { in: 0, out: 0 },
  contact: { in: 0, out: 0 },
};
```

Cada frame:

```ts
sceneWeights[key] = clamp(inValue * (1 - outValue), 0, 1);
```

Este modelo permite superponer escenas. Por ejemplo, durante la transicion:

- `hero` baja de `1` a `0`.
- `about` sube de `0` a `1`.
- `about-1` entra primero.
- `about-2` reemplaza a `about-1` mas adelante.

## Waypoints de camara

`waypoints-data.ts` define posicion y foco por escena:

```ts
landscape: {
  hero: {
    position: { x: 0, y: 6, z: 10 },
    focus: { x: 0, y: 3, z: 0 },
  },
  "about-1": {
    position: { x: 0, y: 4.5, z: 15.5 },
    focus: { x: 0, y: 2.2, z: 6 },
  },
}
```

`waypoints.ts` toma los pesos activos y calcula promedio ponderado:

```ts
finalPosition = weightedAverage(activePositions, activeWeights);
finalFocus = weightedAverage(activeFocuses, activeWeights);
```

Luego `camera.ts` aplica:

```ts
camera.position.copy(waypoints.position);
camera.lookAt(waypoints.focus);
```

Esto evita saltos. No se anima la camara directamente en veinte lugares; se animan pesos y la camara se resuelve desde esos pesos.

## Timeline principal: hero claro -> about holografico

La transicion esta en `animations/transitions/about.ts`.

### Entrada

```ts
const tl = gsap.timeline({
  scrollTrigger: {
    trigger: about,
    start: isMobile ? "top bottom" : "-=200px bottom",
    end: "top top",
    scrub: true,
  },
});
```

Acciones principales:

```ts
tl.fromTo(sceneWeightsInOut.hero, { out: 0 }, { out: 1 }, 0);
tl.fromTo(sceneWeightsInOut.about, { in: 0 }, { in: 1 }, 0);
tl.fromTo(sceneWeightsInOut["about-1"], { in: 0 }, { in: 1 }, 0);
```

Habitacion:

```ts
tl.fromTo(room.group.scale, { x: 1, y: 1, z: 1 }, { x: 0.85, y: 0.85, z: 0.85 }, 0);
tl.fromTo(room.group.position, { x: 2, y: 0, z: 0 }, { x: 4.5, y: 5.7, z: 0 }, 0);
tl.fromTo(room.group.rotation, { y: -2.3 }, { x: 0.1, y: -2.3, z: 0.09 }, 0);
```

Avatar:

```ts
tl.fromTo(avatar.waypointsPosition, { x: 2, y: 0, z: 0 }, { x: 0, y: 0, z: 6 }, 0);
tl.fromTo(avatar.waypointsRotation, { y: -2.3 + Math.PI / 2 }, { y: -Math.PI }, 0);
```

Texto del hero:

```ts
tl.to("#hero-content-inner", {
  x: "27vw",
  rotate: 4,
  y: "10vh",
  ease: "none",
}, 0);
```

### Progreso del holograma

`aboutProgress` es el valor compartido mas importante:

```ts
export const aboutProgress = { value: 0 };

tl.fromTo(
  aboutProgress,
  { value: 0 },
  { value: 1, duration: 0.95, ease: "none" },
  0,
);
```

Lo usan:

- Avatar normal: `uProgress` y `uAmbientStrength`.
- Avatar holografico: `uProgress`.
- Grid floor: `uProgress`.
- Lab base: `uProgress`.
- Digital numbers: `Math.floor(aboutProgress.value * 100)`.
- ProgressCount HTML: porcentaje.

### Segunda fase del about

```ts
tl.to(sceneWeightsInOut["about-2"], { in: 1 }, 0);
tl.to(sceneWeightsInOut["about-1"], { out: 1 }, 0);
tl.to(avatar.waypointsRotation, { y: -Math.PI }, 0);
```

Esto permite que el about tenga subestados sin salir de la seccion.

### Salida

```ts
outTl.fromTo(sceneWeightsInOut.about, { out: 0 }, { out: 1 }, 0);
outTl.fromTo(sceneWeightsInOut["about-2"], { out: 0 }, { out: 1 }, 0);
```

## Render loop

`renderer.ts` se ejecuta con `gsap.ticker`.

```ts
if (sceneWeights.about > 0.001) {
  renderTarget.render();
}

renderer.setClearColor(sceneWeights.contact > 0.001 ? beigeDark : beigeLight);
renderer.render(scene.instance, camera.instance);
```

Para la transicion hero/about:

- El clear color principal sigue beige claro.
- El estado azul aparece por objetos y shaders.
- `renderTarget` genera una textura azul con grid/particulas.
- `darkPlane` muestra esa textura como plano fullscreen con vignette y mascara.

## Render target azul

`renderTarget/index.ts` crea una textura:

```ts
const instance = new WebGLRenderTarget(width, height, {
  samples: 0,
  depthBuffer: false,
  stencilBuffer: false,
});

const scene = new Scene();
scene.add(mainCamera.parallaxGroup);
```

Cuando se renderiza:

```ts
renderer.setRenderTarget(instance);
renderer.setClearColor("#0169b4");
renderer.render(renderTarget.scene, mainCamera.instance);
renderer.setRenderTarget(null);
```

Ese render target alimenta `darkPlane`, un plano fullscreen que da el look de pantalla azul profunda.

## Objetos 3D principales

### Habitacion

`three/objects/room/index.ts`:

- Carga `room-model`.
- Busca meshes por nombre: `blackboard`, `carpet`, `chair`, `frame`, `mouse`, `music`, `penguin`, `plant`, `room`, `shelf`.
- Les asigna un material comun.
- En cada tick:

```ts
group.visible = sceneWeights.hero > 0.001;
chair.rotation.copy(chairScrollRotation);
```

La habitacion desaparece cuando `hero` deja de tener peso.

### Laboratorio

`three/objects/lab/index.ts`:

- Carga `lab-model`.
- Separa `base`, `shine`, `display`, `electric`.
- Inicializa:
  - `labShine`
  - `labBase`
  - `labElectric`
  - `labParticles`
  - `labPlane`
  - `DigitalNumbers`

El display de numeros lee:

```ts
const value = Math.floor(aboutProgress.value * 100);
aboutNumbers.updateFrames(value);
```

### Avatar normal

`three/objects/avatar/index.ts`:

- Clona `avatar-model`.
- Asigna materiales shader por nombre de mesh: `face`, `head`, `black`, `gray`, `skin`, `white`.
- Usa matcaps para estilo 3D suave.
- Copia posicion/rotacion desde `avatar.waypointsPosition` y `avatar.waypointsRotation`.

En tick:

```ts
transform.position.copy(waypointsPosition);
transform.rotation.copy(waypointsRotation);
uniforms.uProgress.value = aboutProgress.value * 1.1 - 0.1;
uniforms.uAmbientStrength.value = sceneWeightsInOut.about.in;
```

### Avatar holografico

`three/objects/avatar/hologram.ts`:

- Clona el esqueleto.
- Fusiona geometrias del avatar en una sola geometria.
- Crea un `SkinnedMesh`.
- Usa un `ShaderMaterial` additive, transparente, doble cara.

Material:

```ts
new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  side: DoubleSide,
  uniforms: {
    uTime,
    uColor: new Color("rgb(0, 234, 255)"),
    uProgress,
  },
});
```

Fragment shader:

- Rayas horizontales movidas por `uTime`.
- Fresnel en bordes.
- Linea brillante de escaneo segun `uProgress`.
- Alpha multiplicado por progreso.

Conceptualmente:

```glsl
float stripes = mod((vWorldPos.y - uTime * 0.1) * 25.0, 1.0);
float fresnel = pow(1.0 - dot(viewDir, normal), 2.0);
float scanLine = abs(vModelProgress - uProgress);
gl_FragColor = vec4(cyan, holographicAlpha);
```

Este shader es gran parte del salto visual entre las capturas.

### Grid floor

`three/objects/grid-floor/index.ts`:

- Plano de `18 x 18`.
- Shader con lineas y puntos.
- Se agrega al `renderTarget.scene`, no directamente al scene principal.

Uniforms:

```ts
uColor: "#0157A0",
uLineColor: "#34BCFD",
uOpacity,
uTime,
uProgress,
```

En tick:

```ts
uOpacity = 0.2 + 0.8 * sceneWeightsInOut.about.in;
uTime = gsap.ticker.time;
uProgress = aboutProgress.value;
mesh.position.copy(lab.group.position);
```

## DOM sincronizado con 3D

Las cajas del about son HTML, pero se colocan como si fueran parte del espacio 3D.

`ProjectedElement.vue`:

```ts
const screenPos = camera.project(point);
wrapper.style.transform = `translate(${screenPos.x}px, ${screenPos.y}px)`;
```

Cada caja define un punto:

```ts
const point = new Vector3(-0.9, 2, 6.75);   // description
const point = new Vector3(0.75, 2.75, 6.75); // services
const point = new Vector3(-0.76, 3.6, 6.75); // details
```

Esto permite que la UI acompañe la perspectiva de la camara. En landscape se proyecta; en portrait se ubica como layout 2D normal.

Las cajas usan:

- `clip-path` para revelarse horizontalmente.
- `AppearingText` para texto por pasos.
- Bordes cyan, fondos azul transparente y lineas con dots hacia el avatar.

## Header y cambio de tema

`useHeaderTheme.ts` mira la posicion de `#about`:

```ts
isDarkTheme = isScrolledIntoView && !isScrolledPast;
```

Cuando entra el about:

- Header pasa de beige a azul.
- La barra activa cambia de naranja a cyan.
- `ScrollTrigger` marca secciones activas.

Esta capa es menor que el 3D, pero ayuda a que la transicion se sienta total.

## Parallax e interactividad

`camera.ts` agrega la camara dentro de un `parallaxGroup`.

```ts
window.addEventListener("mousemove", handleMouseMove);

parallaxX = cursor.x * PARALLAX_INTENSITY;
parallaxY = -cursor.y * PARALLAX_INTENSITY;
object.position.x += (parallaxX - object.position.x) * speed;
object.position.y += (parallaxY - object.position.y) * speed;
```

El parallax no mueve la escena completa de forma brusca; mueve el grupo de camara suavemente. En touch se desactiva.

## Scroll suave

`useScroll.ts`:

```ts
lenis.value = new Lenis({ lerp: 0.08 });
lenis.value.on("scroll", () => ScrollTrigger.update());

gsap.ticker.add((time) => {
  lenis.value?.raf(time * 1000);
});

gsap.ticker.lagSmoothing(0);
```

Esto hace que Lenis y GSAP compartan reloj. Si no haces esto, ScrollTrigger puede desincronizarse.

## Receta portable para otro proyecto

### 1. Crear un canvas sticky

Necesitas una seccion de 100vh fija/sticky y un spacer largo:

```html
<section class="intro">
  <div class="sticky-scene">
    <canvas ref="canvas"></canvas>
    <div class="hud"></div>
  </div>
  <div class="hero"></div>
  <div id="about-trigger" class="scroll-spacer"></div>
</section>
```

```scss
.sticky-scene {
  position: sticky;
  top: 0;
  height: 100lvh;
  overflow: hidden;
}

.scroll-spacer {
  height: 250lvh;
}
```

### 2. Separar estados visuales

Define por lo menos:

```ts
sceneWeights = {
  hero: 1,
  about: 0,
  "about-1": 0,
  "about-2": 0,
};
```

No uses booleans como `isAbout`. Usa pesos numericos para poder mezclar.

### 3. Definir waypoints

```ts
const points = {
  hero: {
    position: { x: 0, y: 6, z: 10 },
    focus: { x: 0, y: 3, z: 0 },
  },
  about: {
    position: { x: 0, y: 4.5, z: 15.5 },
    focus: { x: 0, y: 2.2, z: 6 },
  },
};
```

Cada frame calcula el promedio ponderado y aplica `camera.lookAt(focus)`.

### 4. Crear timeline de entrada

```ts
gsap.timeline({
  scrollTrigger: {
    trigger: aboutTrigger,
    start: "-=200px bottom",
    end: "top top",
    scrub: true,
  },
})
  .to(sceneWeightsInOut.hero, { out: 1, ease: "none" }, 0)
  .to(sceneWeightsInOut.about, { in: 1, ease: "none" }, 0)
  .to(room.group.scale, { x: 0.85, y: 0.85, z: 0.85, ease: "none" }, 0)
  .to(avatar.position, { x: 0, y: 0, z: 6, ease: "power1.out" }, 0)
  .to(aboutProgress, { value: 1, ease: "none" }, 0);
```

### 5. Usar `aboutProgress` como bus de animacion

Todos los sistemas visuales leen el mismo valor:

```ts
hologramMaterial.uniforms.uProgress.value = aboutProgress.value;
gridMaterial.uniforms.uProgress.value = aboutProgress.value;
normalAvatarMaterial.uniforms.uProgress.value = aboutProgress.value;
counter.textContent = `${Math.round(aboutProgress.value * 100)}%`;
```

Eso da coherencia: el avatar se escanea, el grid se curva, el laboratorio se prende y el contador sube juntos.

### 6. Render target para fondos complejos

Usa una escena secundaria para el fondo azul:

```ts
const target = new WebGLRenderTarget(width * dpr, height * dpr);
const targetScene = new Scene();

function render() {
  if (sceneWeights.about > 0.001) {
    renderer.setRenderTarget(target);
    renderer.setClearColor("#0169b4");
    renderer.render(targetScene, camera);
    renderer.setRenderTarget(null);
  }

  renderer.render(mainScene, camera);
}
```

Luego mapea `target.texture` a un plano fullscreen con shader para vignette, mascara o bloom fake.

### 7. Proyectar HTML sobre puntos 3D

```ts
function project(point: Vector3) {
  const projected = point.clone().project(camera);
  return {
    x: projected.x * width * 0.5,
    y: -projected.y * height * 0.5,
  };
}
```

En cada frame:

```ts
const p = project(new Vector3(-0.9, 2, 6.75));
box.style.transform = `translate(${p.x}px, ${p.y}px)`;
```

Esto te permite mezclar Three.js y DOM sin convertir todo el texto a WebGL.

## Checklist para replicarlo bien

- Usar un solo reloj: `gsap.ticker`.
- Registrar `ScrollTrigger` una vez en el entrypoint.
- Si usas Lenis, llamar `lenis.raf(time * 1000)` dentro de `gsap.ticker`.
- No animar la camara directamente en cada timeline; animar pesos y resolver camara desde waypoints.
- Mantener un objeto compartido tipo `aboutProgress`.
- Crear `init()` y `destroy()` para cada sistema; limpiar tickers y ScrollTriggers.
- Preload de GLB/texturas antes de crear materiales.
- Nombrar meshes dentro de Blender de forma estable: `base`, `shine`, `display`, `black`, `skin`, `head`, etc.
- Mantener mobile/desktop con `gsap.matchMedia()`.
- Usar `pixelRatio = Math.min(devicePixelRatio, 2)` para rendimiento.
- Para el look holografico, combinar fresnel + rayas + additive blending + scan line.
- Para el look interactivo, sumar parallax de camara, hover/raycast, audio opcional y DOM HUD animado.

## Assets necesarios

Minimo para copiar esta experiencia:

- `room.glb`: escena hero clara.
- `avatar.glb`: personaje con esqueleto y partes nombradas.
- `lab.glb`: base holografica, display, electricidad/brillo.
- Texturas matcap: piel, blanco, gris, negro.
- Textura de cara/spritesheet si el avatar tiene expresiones.
- Texturas baked para room/lab si no quieres luces reales.
- Shaders GLSL:
  - holograma
  - grid floor
  - dark plane/render target
  - avatar normal/progress
  - lab base/electric/particles

## Orden recomendado de implementacion

1. Montar Vue/Vite/Three con canvas fullscreen sticky.
2. Crear resource loader para GLB y texturas.
3. Renderizar solo la habitacion y la camara hero.
4. Agregar Lenis + ScrollTrigger.
5. Implementar `sceneWeights`, `sceneWeightsInOut` y `waypoints`.
6. Crear timeline hero -> about moviendo pesos, habitacion y avatar.
7. Agregar `aboutProgress`.
8. Implementar avatar holografico.
9. Agregar render target azul, dark plane y grid floor.
10. Agregar HUD HTML proyectado.
11. Sumar header theme, sonidos, cursor/raycast y detalles.

## Version simplificada del flujo completo

```ts
// boot
registerScrollTrigger();
resources.startLoading();

resources.once("ready", () => {
  initThree(canvas);
  initObjects();
  initAnimations();
});

// animations
function initAnimations() {
  scenes.init();
  waypoints.init();
  aboutTransition.setup({ trigger: aboutSpacer, domBoxes });
}

// every GSAP frame
function tick() {
  updateSceneWeights();
  updateCameraFromWaypoints();
  updateAvatarProgress();
  updateLabProgress();
  updateProjectedDom();
  render();
}
```

La clave es que la transicion no pertenece a un componente aislado. Es un pequeno sistema: scroll, estado numerico global, camara, WebGL, shaders y DOM se mueven con el mismo reloj.
