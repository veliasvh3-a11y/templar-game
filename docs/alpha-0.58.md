# TEMPLAR · Alpha 0.58

Entre una ciudad y la siguiente, la escuadra cruza el cielo en un vuelo de combate con vista cenital. El comandante pilota la nave **Templar I** y una nave aliada vuela en escolta. Las formaciones enemigas entran en curvas desde los lados y desde arriba, se colocan en rejilla y se lanzan en picado contra las naves templarias. Al despejar el cielo, las dos naves toman impulso y llegan a la costa de la ciudad nueva. Cada vuelo dura unos dos minutos y medio: despegue, ocho oleadas, impulso final y llegada.

El vuelo solo aparece en la transición. Se ofrece al ganar la tercera misión de una ciudad, con el botón **Volar a** y el nombre de la ciudad siguiente. Al aterrizar se abre la tienda y el informe de la ciudad nueva. Si volviste al menú sin volar y aún no has empezado ningún intento en esa ciudad, el botón de su primera misión también dice **Volar a**. En ese caso, la misión empieza nada más aterrizar. Cada vuelo se juega una sola vez y queda guardado al llegar. Las monedas recogidas en el aire pasan al tesoro. Si derriban al comandante, **Reintentar vuelo** lo repite gratis. También puedes salir al menú y el vuelo sigue pendiente.

| Control | Teclado | Pantalla táctil | Mando estándar |
| --- | --- | --- | --- |
| Mover | ← → ↑ ↓ o WASD | Flechas (↑ ↓ solo en vuelo) | Cruceta o stick izquierdo |
| Disparar | F | **Fuego** | X o gatillo derecho |
| Esquivar con un tonel | Espacio o Shift | **Esquivar** | A |
| Triple Cruz | 5 | **Triple Cruz** | View |
| Pausa | Esc | **Pausa** | Start |

El tonel deja a la nave invulnerable durante un instante. La **Triple Cruz** se carga al derribar enemigos y lanza tres cruces doradas que atraviesan todo lo que tocan. Durante el vuelo se ocultan el escudo, el dron, el ataque aéreo y la bendición.

El paisaje sigue la ruta real del trayecto. Sobre el océano y el mar se ve agua azul con olas. Sobre tierra aparecen campos, bosques, caminos, ríos y pueblos. Los tramos mixtos muestran la costa.

| Vuelo | Ruta |
| --- | --- |
| Nueva York ➜ Ceuta | Océano Atlántico |
| Ceuta ➜ Barcelona | Mar Mediterráneo |
| Barcelona ➜ Londres | Tierra y Canal de la Mancha |
| Londres ➜ Birmingham | Tierra |
| Birmingham ➜ París | Tierra, Canal de la Mancha y tierra |
| París ➜ Marsella | Tierra |
| Marsella ➜ Berlín | Tierra |
| Berlín ➜ Milán | Tierra y Alpes |
| Milán ➜ Constantinopla | Tierra, mar Adriático y tierra |

El vuelo tiene su propia música original. Es una marcha heroica en re menor con aire medieval y chiptune, generada en el navegador. Lleva bajo pulsante, arpegio, una melodía de órgano con cuartas paralelas, caja de marcha y timbal. Respeta el volumen de música, la casilla de música de fondo, el silencio y la pausa. Mientras suena, se calla la música de la misión. Los efectos del vuelo son breves y los avisos principales tienen subtítulo.

## Verificación

`tests/flight.spec.cjs` comprueba con `?qa=1` que el vuelo queda pendiente al completar la primera ciudad. También comprueba que no aparece si la ciudad siguiente ya tiene un intento, y que se juega una sola vez. Mide una duración cercana a 150 s con `templarQA.advance`. Verifica que la llegada abre la tienda de la ciudad nueva con las monedas en el tesoro, que una derrota permite reintentar gratis y que la ruta marca mar o tierra según el trayecto. Para pruebas manuales, `templarQA.startFlight(origen)`, `templarQA.flight()` y `templarQA.skipFlight(fase)` inician, inspeccionan y adelantan el vuelo.
