# Giro horizontal de cabeza

El control 'headX' conserva su rango de −1 a +1. Las siete poses corresponden a −15°, −10°, −5°, 0°, +5°, +10° y +15° en orientación de pantalla. Las referencias originales se leen desde 'avatar/originals/references/'.

## Diagnóstico del video

El rig anterior usaba una interpolación RBF de desplazamientos en X. Movía los vértices de rostro y cuello sin cambiar Y, y trasladaba los grupos de ojos, cejas y boca sin cambiar su perspectiva local. El giro horizontal no aplicaba rotación plana, escala global ni skew. Ambos perfiles se normalizaban a 19 px en la nariz. En el video, la silueta y las regiones internas cambiaban poco de proporción y la nariz parecía deslizarse sobre el retrato.

## Correspondencias y geometría

- Reutilicé los 478 landmarks de MediaPipe por pose. Contrasté la posición de los cantos oculares, el puente y la punta de la nariz, las comisuras, el mentón y la mandíbula sobre las tres imágenes. Usé además los puntos manuales de cabello, sienes, orejas, bordes del cuello y cuello de la remera. La oreja ocluida se guía por la tangente de la mejilla y el borde de oreja visible cuando existe.
- Registré los perfiles con el contorno de hombros y tres puntos del cuello de la remera. El error RMS de registro fue de 2,78 y 2,95 px. Un ajuste de pose con la profundidad relativa de MediaPipe estimó aproximadamente −15,7° para 'head-right-15.png' y +30,4° para 'head-left-15.png'. Son estimaciones a partir de un retrato, no ángulos calibrados de cámara. Usé esa diferencia para obtener límites de ±15° sin igualar por fuerza el desplazamiento de la nariz.
- La malla de correspondencia usa 340 vértices y 616 triángulos Delaunay. Una regularización conserva el orden de los puntos cerca de la oclusión de las mejillas y las orejas. En las siete poses y en los segmentos de interpolación se conserva la orientación de los triángulos. En el peor extremo, el cociente de área mínimo fue 0,30 y la elongación lineal máxima fue 2,00. Son extremos locales próximos al contorno, donde cambia la zona visible.
- En los límites, el desplazamiento estimado de la nariz fue de −83,7 y +104,1 px, mientras que el mentón se desplazó −54,4 y +72,9 px. El ojo lejano se proyecta al 75–78 % de su ancho frontal. El lado cercano se ensancha levemente. El cuello pierde desplazamiento progresivamente al acercarse al torso.

[Correspondencias y métricas](../metadata/head-yaw.json) · [Siete poses y referencias alineadas](../previews/giro-horizontal/poses-y-referencias.jpg) · [Giro continuo](../previews/giro-horizontal/giro-continuo.mp4)

## Integración en Rive

Las mismas correspondencias alimentan las mallas de textura existentes con pesos baricéntricos de hasta tres tendones por vértice. Los huesos de giro se mueven en X e Y y son independientes del giro vertical existente. El mismo campo mueve la esclerótica, los párpados, la boca, las cejas y los puntos y manejadores del recorte ocular. Cada iris y sus reflejos quedan dentro del recorte y siguen un plano tangente local. La mirada conserva sus propios desplazamientos. Las siete poses están dentro del blend unidimensional de 'headX' en 'AvatarController'. La integración utiliza el runtime nativo de Rive. [Mallas y huesos de TeamRive](https://rive.app/community/files/28327-mesh-and-bones/)

La piel y el cabello se renderizan con la textura frontal que ya estaba preparada. Para este rango opté por compresión y expansión limitadas. Las referencias aportan geometría y guía de visibilidad. Una rotación más amplia requeriría reconstruir con texturas laterales las zonas nuevas de piel, patilla y oreja.

## Verificación y respaldo

La [captura de Rive a 450 px](../previews/giro-horizontal/rive-extremos-y-combinaciones.jpg) muestra el neutral, los extremos y el giro combinado con mirada, parpadeo y saludo. La imagen neutral es idéntica píxel por píxel a la versión anterior. Con 'headX' en cero, la diferencia media en mirada, inclinación, giro vertical, parpadeo, saludo y reposo quedó por debajo de 0,001 sobre 255. La zona fija del torso y los hombros quedó por debajo de 0,028 y las dos uniones laterales del cuello de la remera por debajo de 0,12. Revisé también ambos extremos ampliados en fondo claro con WebGL2 a DPR 2. [Captura WebGL](../previews/giro-horizontal/webgl-giro-claro.png) · [Informe de regresión](validation.json)

El [respaldo previo](backups/pre-yaw-refactor/) contiene el archivo de runtime, la escena original y su generador. Para revisar el rig anterior con sus rutas relativas intactas, restaurá la escena y configuración en 'avatar/rive/source/' y el binario en 'avatar/rive/exports/'.

## Reproducción local

Desde la raíz del portfolio, con las dependencias gráficas de la primera etapa y 'imageio-ffmpeg' para el video:

```powershell
python avatar/scripts/build_head_yaw.py --proof avatar/previews/giro-horizontal
./avatar/scripts/build_rive.ps1
python avatar/scripts/verify_rive.py C:/ruta/rive.exe --baseline avatar/rive/backups/pre-yaw-refactor/scene.rml --report avatar/rive/validation.json --contact avatar/previews/giro-horizontal/rive-extremos-y-combinaciones.jpg
npm --prefix avatar/playground run verify
```
