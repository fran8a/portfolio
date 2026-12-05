# Prueba independiente de retrato 3D

El visor de [Retrato 3D](http://127.0.0.1:4184/) gira la misma malla sobre el eje Y entre −15° y +15°. El modo **Ver malla** deja ver la geometría en el mismo encuadre. El torso es una placa fija y el visor conserva la luz registrada en las fotografías. Todo el trabajo de esta prueba vive en 'avatar/face-3d/'.

## Opciones evaluadas

| Tecnología | Papel en esta prueba |
| --- | --- |
| Three.js | Render WebGL2, cámara ortográfica, búfer de profundidad y rotación rígida de la cabeza. [Documentación](https://threejs.org/docs/) |
| MediaPipe Face Geometry | Fuente de correspondencias en pantalla con los landmarks existentes. Su geometría métrica usa un modelo canónico y una cámara estimada, con una topología concentrada en el rostro. Cabello, orejas y cuello requieren otra fuente de forma. [Implementación de Face Geometry](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/modules/face_geometry/libs/geometry_pipeline.cc) |
| DECA y FLAME | DECA estima forma y detalle facial desde una imagen. FLAME aporta un modelo de cabeza y articulaciones. Es una opción para detalle facial, con dependencias de modelos/pesos y condiciones de acceso propias. [DECA](https://github.com/yfeng95/DECA) · [FLAME](https://flame.is.tue.mpg.de/) |
| 3DDFA_V2 | Ajuste facial denso por imagen, con soporte de ONNX. Su modelo facial se puede usar como inicialización en CPU. El cuero cabelludo, las orejas y el cuello siguen siendo necesarios para este recorte. [3DDFA_V2](https://github.com/cleardusk/3DDFA_V2) |
| MICA y reconstrucción multivista | MICA estima identidad métrica con FLAME. Un ajuste multivista puede compartir identidad y separar cámaras. Tres retratos con poses y apariencia distintas dejan zonas ocultas y profundidad ambigua. [MICA](https://github.com/Zielon/MICA) |
| ICT FaceKit Light | Base elegida. Incluye geometría tridimensional de cara, cabeza y cuello, más un espacio de identidad de escaneos y un mapa de 68 landmarks. Se ajusta en CPU y la versión Light se distribuye bajo MIT. [ICT FaceKit](https://github.com/USC-ICT/ICT-FaceKit) · [Licencia incluida](model/ICT-FaceKit-LICENSE.txt) |

## Reconstrucción

1. Se estimaron simultáneamente tres cámaras de perspectiva débil y una identidad compartida con 28 componentes del modelo 3D de ICT. El ajuste usa posiciones 2D de MediaPipe y el mapa anatómico de 68 vértices de ICT. Los puntos de silueta pesan menos en los perfiles porque cambian de vértice físico al ocluirse. Las profundidades proceden de la malla de escaneos ajustada. El error de reproyección ponderado antes de refinar la vista frontal fue de 13,3 px en el neutral y de 8,6 y 8,5 px en las laterales, sobre 1312 × 1199 px.
2. La superficie densa del modelo aporta la profundidad de nariz, órbitas, frente, mandíbula y mejillas. Se remuestrea sobre una envolvente de cabeza cerrada por su borde común. El cráneo se amplía hasta el contorno del peinado de la foto y se aproxima la sección cervical para mantener una transición con el cuello estático.
3. Cada fotografía se proyecta desde su cámara estimada sobre los puntos XYZ de la malla. El búfer de profundidad descarta zonas ocluidas. La foto neutral domina el rostro y las vistas laterales aportan color en los flancos visibles. En algunas zonas posteriores sin cobertura se usa color muestreado del borde opaco de la foto original. Las ponderaciones y las pequeñas correcciones de exposición se fijan al construir el modelo. El deslizador cambia únicamente la matriz de rotación de la cabeza.
4. La parte fija del retrato utiliza la foto neutral con un recorte de alfa en el cuello. El modelo móvil y esa zona se solapan gradualmente en la unión cervical. El material conserva la luz de las fotos sin agregar iluminación dinámica.

## Alcance de la prueba

Se puede juzgar el movimiento real del volumen, el perfil y el parecido frontal en todo el rango solicitado. La forma fina de las orejas y el volumen lateral del pelo siguen siendo aproximaciones. Las tres fotos tienen diferencias de encuadre y de apariencia, y los ángulos relativos estimados son −15,3° y +30,0°. Falta cobertura de la parte posterior y de algunos pliegues y texturas laterales. Esto se nota más en los extremos, especialmente alrededor de las orejas, la patilla y el cuello. La luz horneada se conserva visualmente, pero no cambia como lo haría la iluminación de un sujeto real al girar.

Las pruebas verificaron una superficie cerrada y orientada de 27.634 vértices y 55.264 triángulos, el retorno a 0°, el giro en ambos sentidos y el render con DPR 2. La región de prueba del torso coincidió píxel por píxel en las seis poses desplazadas. El resultado está destinado a validar el giro y la identidad antes de avanzar con animación facial.

[Comparativa con las tres referencias](previews/comparativa.jpg) · [Malla](previews/malla.png) · [Pruebas](previews/validation.json)

## Ejecutar y reproducir

Desde la raíz del portfolio:

```powershell
npm --prefix avatar/face-3d ci
npm --prefix avatar/face-3d start
```

El modelo construido está en [model/](model/). El visor sirve los PNG existentes por localhost y no necesita conexión una vez instaladas las dependencias. Para repetir el ajuste en CPU, necesitás Python, NumPy, SciPy, OpenCV y Pillow. El primer ajuste descarga la revisión de ICT indicada en el informe del modelo, sin enviar las fotos. El caché de las bases de identidad queda fuera del control de versiones.

```powershell
python -B avatar/face-3d/reconstruct.py
npm --prefix avatar/face-3d run verify
```

La prueba web utiliza Playwright. En Windows busca Brave en su instalación habitual, o admite 'FACE3D_CHROMIUM' con la ruta a otro Chromium local. 'FACE3D_CAPTURE_DIR' permite guardar capturas actualizadas.
