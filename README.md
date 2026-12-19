# Lucas Meza · StrengthLab

Lucas comenzó a usar la app en el mes 2, semana 4 de su bloque de 14 semanas de introducción a la fuerza. El registro parte el lunes 30 de noviembre de 2026. Los reportes cubren las semanas 4–7 en el mes 2, 8–11 en el mes 3 y 12–14 en el mes 4. La fecha de inicio se puede ajustar en Reporte semanal. El objetivo del bloque es mejorar el press banca, la sentadilla y los fondos.

| Día | Sesión |
| --- | --- |
| Lunes | Jalón: dominadas en clúster, dominadas, espalda y bíceps |
| Martes | Empuje: banca Bilbo, banca plana y fondos |
| Miércoles | Pierna: sentadilla low bar y back-off con tempo |
| Jueves | Empuje: fondos, fondos con pausa y press inclinado con mancuernas |
| Viernes | Jalón: dominadas lastradas, espalda y bíceps |

Abre `index.html` o ejecuta `python3 -m http.server 8000` en la raíz. GitHub Pages publica la raíz de `gh-pages`. El panel guarda las pautas en esa misma rama. El registro del atleta, el historial de peso y los borradores del entrenador se guardan con claves propias de Lucas en el navegador. Exporta un respaldo en Progreso para cambiar de dispositivo.

El panel `coach.html` edita la pauta y publica `published-program.js` en el repositorio de Lucas con el permiso de GitHub del entrenador. Las sesiones ya registradas conservan una copia de su pauta.

## Recordatorios e instalación

Inicio muestra la sesión de hoy, la próxima reunión de feedback y dos botones «Añadir al calendario». Lucas agrega los recordatorios una sola vez y el calendario del iPhone le avisa aunque la app esté cerrada:

- `recordatorios/entrenamiento.ics`: de lunes a viernes, a las 07:00 y a las 15:00, con la sesión del día.
- `recordatorios/feedback-meet.ics`: feedback por Google Meet cada 14 días desde el sábado 2 de enero de 2027. Sin hora fija es un evento de todo el día, con aviso el día antes y ese mismo día a las 09:00. Con hora, avisa el día antes y 30 minutos antes.

Para cambiar las horas de entrenamiento o la fecha, la hora o el enlace de Meet, edita `reminders-config.js` y ejecuta `python3 tools/generar-recordatorios.py`. El script también toma los nombres de las sesiones de `published-program.js`. Los calendarios ya importados no se actualizan solos: Lucas debe borrar la serie anterior en su calendario y volver a tocar «Añadir al calendario».

La app se instala desde Safari con Compartir → «Añadir a pantalla de inicio»; la tarjeta «Instala la app» de Inicio explica los pasos. En iPhone, la app instalada guarda sus datos aparte de Safari: Lucas descarga una copia en Progreso antes de instalarla y la importa en la app instalada. `sw.js` guarda la app para abrirla sin conexión y pide siempre primero la versión de la red, así la pauta publicada llega igual que antes.

## Criterios de transcripción

Las series, repeticiones, RPE, tempos y notas proceden de RUTINA. La pauta toma el esfuerzo de la columna RPE. Cada serie permite registrar el RPE real. El jueves se tomó el movimiento de la fila 49. Los videos se asociaron por movimiento en la biblioteca para evitar cruces de enlaces entre ejercicios.

Los 30 ejercicios de la pauta incluyen una imagen de referencia. Las variantes con pausa, tempo o distinta carga comparten la imagen del movimiento. Las imágenes de sentadilla con barra baja y press militar unilateral sentado son ilustraciones generadas para estas fichas. Las fotos del jalón con agarre cerrado y del face pull proceden de [Free Exercise DB](https://github.com/yuhonas/free-exercise-db), ejercicios `V-Bar_Pulldown` y `Face_Pull` ([licencia](IMAGE-LICENSE.md)). Las demás imágenes proceden de las fichas StrengthLab del entrenador. Las licencias de jsPDF y AutoTable están incluidas en los archivos distribuidos.
