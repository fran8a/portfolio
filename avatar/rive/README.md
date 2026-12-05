# Portfolio Avatar en Rive

- [Fuente RML de Portfolio Avatar](source/scene.rml) y [configuración de compilación](source/rive.yaml).
- [avatar.riv](exports/avatar.riv) compilado para pruebas locales y cargado con el runtime oficial Rive WebGL2.
- [Playground](../playground/index.html) con controles de cursor, mirada, cabeza, sensibilidad, límite, velocidad, reposo, parpadeo y reacción.
- [Verificación nativa](validation.json), [captura a 450 px](../previews/rive-playground-450.png) y [captura ampliada](../previews/rive-playground-zoom.png).
- [Refactor del giro horizontal](giro-horizontal.md), con prueba geométrica, video y capturas de la versión actual.

El artboard 'Avatar' mide 1312 × 1199 px y tiene fondo transparente. El proyecto toma los PNG optimizados y los pivotes del [manifiesto](../metadata/assets-manifest.json). Conserva el cabello, la nariz, las orejas y la mandíbula como una superficie facial continua. Las cinco referencias anatómicas existentes se consultaron en [avatar/originals/references](../originals/references/).

## Rig

| Capa de AvatarController | Superficie y control |
| --- | --- |
| Mirada horizontal y vertical | Mueven los iris hasta ±7 y ±4 px respectivamente. Cada esclerótica queda fija respecto de su ojo. Los trazados Bézier y los reflejos corneales se conservan en sus grupos independientes. |
| Parpadeo | 150 ms. Deforma las mallas del párpado superior e inferior y el trazado de recorte. El parche registrado de ojos cerrados entra durante el cierre. |
| Giro horizontal | Siete poses de −15° a +15°, reconstruidas con los landmarks de las referencias y una topología Delaunay común. La deformación fija el torso y actúa en X e Y del rostro y cuello. |
| Giro vertical | Deformación suave de los vértices Y. La amplitud se concentra en la nariz y el centro del rostro, con menor alcance junto a la frente y el cuello. |
| Inclinación | Hasta ±1,7° alrededor del pivote del cuello. |
| Reposo | Respiración de 5,2 s. El hombro sube hasta 1,9 px y la cabeza se desplaza hasta 0,52 px. |
| Sonrisa y saludo | 817 ms. Levanta las cejas entre 2,7 y 3,1 px, mueve las comisuras mediante una malla continua y suma hasta 1,35° de inclinación. |

Los movimientos simultáneos escriben propiedades distintas. El giro horizontal anima los huesos de la piel y el vertical sigue actuando sobre los vértices Y. El desplazamiento ocular, el parpadeo y la reacción actúan en subgrupos. El runtime mantiene las transiciones y el recorte ocular dentro de 'AvatarController'.

## AvatarViewModel

| Propiedad | Tipo | Inicio | Uso |
| --- | --- | --- | --- |
| 'lookX' | Number | 0 | −1 izquierda, +1 derecha en pantalla |
| 'lookY' | Number | 0 | −1 arriba, +1 abajo |
| 'headX' | Number | 0 | Giro horizontal de −1 a +1 en pantalla |
| 'headY' | Number | 0 | Giro vertical aparente de −1 a +1 |
| 'headTilt' | Number | 0 | Inclinación lateral de −1 a +1 |
| 'isHovered' | Boolean | false | Indica presencia del puntero sobre el avatar. El controlador web usa ese estado para centrar el seguimiento al salir. |
| 'reducedMotion' | Boolean | false | Lleva las capas al neutral, cancela reacciones activas y pausa el reposo. El navegador toma el valor inicial de 'prefers-reduced-motion'. |
| 'breathing' | Boolean | true | Activa la respiración independiente de la mirada. |
| 'react' | Trigger | — | Ejecuta el saludo. El host web aplica una pausa mínima de 980 ms entre activaciones. |
| 'blink' | Trigger | — | Ejecuta un parpadeo. El host web programa intervalos aleatorios de 3 a 7 s y permite dispararlo manualmente. |

## Ejecutar el playground

Desde la raíz del portfolio:

```powershell
npm --prefix avatar/playground ci
npm --prefix avatar/playground start
```

Abrí [el playground local](http://127.0.0.1:4178/). El servidor carga el WASM y el archivo Rive desde el disco y escucha en la interfaz local. El lienzo adapta su resolución al DPR. Los controles manuales desactivan el seguimiento por cursor al mover un eje. El botón 'Centrar' pone los ejes en cero y conserva los ajustes de sensibilidad y velocidad.

Para repetir la prueba automatizada usá 'npm --prefix avatar/playground run verify'. Busca Brave en la ruta predeterminada de Windows, o acepta 'AVATAR_CHROMIUM' con la ruta local de otro Chromium. 'AVATAR_CAPTURE_DIR' permite guardar dos capturas. Las dependencias del playground y sus pruebas están aisladas del portfolio.

## Reproducir y editar

`avatar/scripts/build_rive.py` escribe el proyecto RML desde el manifiesto, las dos máscaras SVG, los landmarks y las guías de malla. Requiere Python y las dependencias de la preparación gráfica, en particular NumPy y SciPy. El proyecto referencia los PNG existentes mediante rutas relativas.

```powershell
./avatar/scripts/build_rive.ps1
rive avatar/rive/source --verify
rive avatar/rive/source
python avatar/scripts/verify_rive.py C:/ruta/rive.exe --report avatar/rive/validation.json
```

El script de compilación usa la distribución oficial 1.8.0 para la operación local '--once' que esa versión admite. El RML también se verificó con la CLI 1.12.0. La ruta local 1.8.0 produce un archivo sin scripts que carga en el runtime web. La CLI actual requiere una sesión para el flujo de publicación local y para escribir un '.rev' editable en el editor gráfico. La fuente RML es la entrega editable y reproducible. [Documentación de la CLI](https://rive.app/docs/cli/overview)

## Integración futura

Copiá el archivo de runtime a la ruta de assets que elijas para el Hero. Instanciá 'Rive' de '@rive-app/webgl2' con 'artboard: Avatar', 'stateMachines: AvatarController', 'autoBind: true' y ajuste 'Contain'. El controlador de ejemplo muestra cómo escribir números, booleanos y triggers en la instancia del View Model, limitar el desplazamiento, suavizar los ejes con una respuesta ocular más rápida y respetar el movimiento reducido. Llamá a 'resizeDrawingSurfaceToCanvas()' al cambiar el tamaño o DPR y a 'cleanup()' al desmontar. [Runtime web oficial](https://github.com/rive-app/rive-wasm)

El rig está calibrado para perspectiva frontal y giros pequeños. La inclinación vertical aproxima la perspectiva con la malla frontal porque las referencias disponibles documentan el giro horizontal. Un giro amplio necesita texturas detrás de las orejas y el pelo. La exportación de producción por el flujo actual de Rive queda disponible al iniciar sesión, según la configuración del Workspace.
