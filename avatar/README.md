# Avatar facial para Rive

La implementación activa del portfolio se documenta en [Avatar V1](V1.md).

El PSD editable está en [source/avatar-rig-ready.psd](source/avatar-rig-ready.psd). El lienzo mide **1312 × 1199 px a 72 ppp**. La copia exacta del documento previo está en [source/avatar-master.psd](source/avatar-master.psd). Las cinco referencias PNG siguen en [avatar/originals/references](originals/references/). El PSD incluye la capa original bloqueada y las referencias dentro de un grupo oculto. Los archivos de trabajo se guardaron fuera de la carpeta pública del portfolio.

## Recursos

- [assets/full-canvas](assets/full-canvas/) contiene los PNG con alfa en el lienzo original. Todas las piezas comparten origen.
- [assets/optimized](assets/optimized/) contiene las mismas piezas recortadas a su alfa. El [manifiesto](metadata/assets-manifest.json) registra caja, pivote en coordenadas locales y globales, orden, visibilidad neutral y máscara asociada.
- [assets/masks](assets/masks/) contiene el alfa de cada abertura ocular y un SVG Bézier por ojo. Las máscaras siguen el borde interior de las pestañas. Las mismas formas están en el PSD como máscaras raster editables de los grupos 'Clipped'.
- [metadata/facial-landmarks.json](metadata/facial-landmarks.json) contiene 478 puntos de MediaPipe por pose y puntos manuales de cabello, orejas y cuello para la pose frontal y las laterales. Un valor nulo indica que el rasgo está ocluido. Los puntos de malla están medidos en las referencias PNG. Las máscaras, aperturas y pivotes de iris afinados sobre el PSD están en el manifiesto y en [mesh-guides.json](metadata/mesh-guides.json).
- [metadata/validation.json](metadata/validation.json) registra los formatos y hashes de entrada, el estado del PSD original, las diferencias de alineación y las comprobaciones de exportación.

El origen de todas las coordenadas planas está en la esquina superior izquierda del lienzo. X crece hacia la derecha e Y hacia abajo. Los nombres 'Left' y 'Right' son anatómicos. La izquierda del personaje queda a la derecha de quien mira. El orden de renderizado crece de atrás hacia adelante.

## Importación

1. Creá un artboard de 1312 × 1199 px. Importá los PNG de 'optimized' cuyas entradas tengan 'neutralVisible' en verdadero. Para un objeto anclado arriba a la izquierda, usá X e Y de la caja. Si el origen del objeto está centrado, sumá la mitad del ancho y el alto. Si usás el pivote del manifiesto, ubicá el origen local en 'pivotLocal' y la pieza en 'pivotCanvas'.
2. Importá cada 'Eye_Mask' SVG como vector y alineá su abertura según la caja del manifiesto. Algunas importaciones recortan el viewBox a la geometría visible. Aplicá el trazado como clipping al grupo que contiene 'Iris' y 'Corneal_Highlights'. Dejá 'Sclera' debajo del grupo. Desplazá los iris dentro del recorte, con los reflejos principales cerca de sus puntos neutralizados. El rango comprobado fue de ±7 px en X y ±4 px en Y.
3. Usá las capas de párpado superior e inferior abierto como superficies de malla. Usá el cierre parcial y el cierre registrado como guías de posición y textura. Las muestras 'blink' del archivo de malla dan la trayectoria de la abertura. Fijá los lagrimales y los extremos laterales y acompañá el descenso del párpado superior con la forma de clipping.
4. Usá una malla continua para 'Mouth_Neutral'. 'Smile_Reference' es un parche alineado a partir de la referencia de boca cerrada. Las coordenadas de comisuras, labios y mejillas están en 'mesh-guides.json'. Fijá el perímetro de la placa y aplicá la deformación dentro de esa región.
5. Mantené el torso fijo. Compartí la deformación de cabeza con la parte superior del cuello y reducí el peso hasta cero al llegar al cuello de la remera. 'Face_Base' conserva continuos el cabello, las orejas, la nariz, las mejillas y la mandíbula. Los giros de prueba usan el 10 % del desplazamiento respecto de las referencias laterales registradas al cuello. Tratá el nombre de archivo '15' como la etiqueta de la referencia. Las poses contienen desplazamiento y cambios de perspectiva además de la rotación.

Con el PSD también se pueden inspeccionar las capas y los grupos antes de importar los PNG. El recorte ocular se puede reconstruir con el SVG si el importador del PSD omite las máscaras raster. [Formatos, clipping y mallas de Rive](https://rive.app/features)

## Verificación visual

- [Comparación original y reconstruido](previews/comparacion-original-neutral.jpg) en fondos oscuro y claro.
- [Poses a 450 × 450](previews/validacion-450.jpg), incluidos neutral, las cuatro miradas, esclerótica sin iris, parpadeo parcial y completo, ligera sonrisa, cejas elevadas e inclinación de 1,5°.
- [Ojos al 300 %](previews/ojos-zoom.png) y [expresiones ampliadas](previews/expresiones-zoom.jpg).
- [Giros de prueba](previews/giros-450.jpg), deformados de forma continua desde el neutral usando los landmarks.
- [Contornos de cabello, orejas y cuello](previews/contornos-detalle.jpg) sobre fondo claro y oscuro.

El neutro usa la foto del PSD. El PNG neutral y las referencias del parpadeo y la sonrisa tienen pequeñas variaciones de alineación y color. Los parches de expresión se registraron localmente y ajustaron a los tonos del PSD. La punta de la nariz se desplaza aproximadamente +193 px y −86 px en X respecto al PNG neutral en las dos referencias laterales. El archivo de malla incluye el registro al cuello que se usó para los giros de prueba.

Para la esclerótica se interpolaron muestras de ambos extremos de cada ojo con sombras de párpado. La esclerótica expuesta sin iris y los píxeles reconstruidos del borde son más fáciles de distinguir con zoom alto. Las zonas ocultas del iris se aproximaron localmente con textura del mismo ojo. Los reflejos puntuales tienen capas independientes y parte del brillo difuso permanece integrado en el iris.

Las pruebas de giro e inclinación cubren movimientos pequeños. Las zonas ocluidas detrás de las orejas y del pelo para giros grandes quedan pendientes. Las mallas definitivas, el rig y las transiciones se construirán en Rive. Las previsualizaciones se renderizaron en local.

## Reproducción

Desde la raíz del portfolio, con Python 3.13 y las dependencias de [scripts/requirements.txt](scripts/requirements.txt), ejecutá los comandos siguientes. 'facial-landmarks.json' ya incluye los resultados, así que se puede regenerar el PSD y los PNG sin volver a descargar ni ejecutar el modelo.

```powershell
python -m pip install -r avatar/scripts/requirements.txt
python avatar/scripts/prepare_avatar.py
python avatar/scripts/verify_package.py
```

Para recalcular los landmarks, descargá los pesos de MediaPipe y pasá la ruta local a 'detect_landmarks.py'. SHA-256 del modelo v1 usado en esta entrega: '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff'. [Modelo Face Landmarker](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task)

```powershell
python avatar/scripts/detect_landmarks.py C:/ruta/face_landmarker.task
python avatar/scripts/prepare_avatar.py
python avatar/scripts/verify_package.py
```

Si querés reconstruir solo el PSD a partir del manifiesto y los PNG existentes, usá 'python avatar/scripts/prepare_avatar.py --psd-only'.
