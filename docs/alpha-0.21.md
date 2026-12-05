# TEMPLAR · Alpha 0.21

La Alpha 0.21 continúa la campaña de diez ciudades y cien misiones de la Alpha 0.11. Conserva compras, equipamiento, formación y progreso del guardado anterior. Tras cargar una partida antigua se pueden seguir completando y rejugando misiones. Los nuevos récords se crean al jugar.

## Cambios de Alpha 0.12 a 0.21

| Versión | Cambio |
| --- | --- |
| 0.12 | Ficha para cada misión con título, distrito, objetivo, recorrido y consejo táctico. |
| 0.13 | Cinco tipos de recorrido que combinan cruces, calles, muelles, azoteas y barricadas. Cada tramo mantiene veinte obstáculos y se genera a partir de la semilla del intento. |
| 0.14 | Mercenarios de asalto, francotiradores y guardias. Los ataques de precisión se anuncian y los guardias reducen el daño frontal mientras se cubren. |
| 0.15 | Diez jefes regionales y cinco familias de ataque, con una segunda fase. Se mantiene una aparición en las misiones 5 y 10 de cada ciudad. |
| 0.16 | Pixel art original con siluetas y paletas por rol, avisos de ataque y animaciones de escudo y monedas. |
| 0.17 | Ambientes sonoros por ciudad y fase, mezcla ajustable y señales de jefe y punto de control. |
| 0.18 | Puntos de control por misión al llegar al despliegue y al iniciar el recorrido posterior a cada horda. Se recuperan salud, monedas y semilla mediante **Retomar horda**. |
| 0.19 | Mando con mapeo estándar de uso opcional, volumen, ambiente y reducción de efectos visuales. |
| 0.20 | Balance al terminar la misión y marcas personales persistentes de salud, tiempo y monedas. Medalla de bronce, plata u oro según salud final. |
| 0.21 | Subtítulos opcionales de alertas sonoras, lectura accesible de estadísticas, atajos para apoyo, optimización de la pausa y pruebas de regresión de las nuevas funciones. |

La plata se obtiene con al menos 40 de salud final y el oro con al menos 75. Las marcas son mejores resultados por métrica y pueden proceder de partidas diferentes. Cada misión desbloqueada puede conservar un punto de control. Retomar vuelve al último punto seguro. Empezar de cero reemplaza el intento de esa misión.

## Verificación

- La auditoría geométrica de rutas cubrió 84.700 combinaciones de misión, horda y semilla. Verificó veinte obstáculos por tramo, separación, altura y espacio antes del final. El examen geométrico complementa las partidas en navegador.
- Chromium y WebKit comprueban campaña, familias de jefes, audio, controles táctiles, colisiones y una partida completa de Nueva York 1 con entradas de navegador. La prueba de partida acelera la simulación.
- Las pruebas de esta entrega comprueban los puntos de control al llegar al despliegue y al pasar a la horda 2, la recuperación tras recargar, el pago único al vencer, los récords, los subtítulos en silencio y los ajustes persistentes.
- El mando se ensaya con la API Gamepad de navegador y un dispositivo estándar simulado. Los perfiles de iPad se prueban en navegadores de escritorio, tanto en horizontal como en vertical.

## Pendientes

Quedan una pasada de equilibrio de las cien misiones, la validación del audio, el rendimiento, el multitáctil y el mando en un iPad físico, y el empaquetado para Steam. El guardado reside en el navegador.
