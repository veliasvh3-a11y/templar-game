# TEMPLAR · Alpha 0.58

Entre una ciudad y la siguiente, la escuadra cruza el cielo en un vuelo de combate con vista cenital. El comandante pilota la nave **Templar I** y una nave aliada vuela en escolta. Las formaciones enemigas entran en curvas desde los lados y desde arriba, se colocan en rejilla y se lanzan en picado contra las naves templarias. Al despejar el cielo, las dos naves toman impulso y llegan a la costa de la ciudad nueva. Cada vuelo dura unos dos minutos y medio: despegue, ocho oleadas, impulso final y llegada.

El vuelo es la misión 04 de la ciudad de origen, salvo Constantinopla. Se desbloquea al superar la misión 03 y puede repetirse aunque ya se haya completado. Al aterrizar se abre la tienda de la ciudad siguiente y las monedas pasan al tesoro. Cada derrota consume una de tres oportunidades guardadas entre sesiones. Tras la tercera derrota se bloquea el vuelo y el acceso a las ciudades posteriores hasta superar nuevamente la misión 03.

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

Los nueve vuelos reproducen assets/soundtrack/Minijuego.mp3 en bucle, con ganancia base de 65 %. Cada vuelo o reintento comienza desde el principio; la pausa conserva la posición. Respeta el volumen, el silencio y la música de fondo. La marcha sintetizada original queda como respaldo si falla la carga del MP3. Los efectos y subtítulos del vuelo se conservan.

## Verificación

`tests/flight.spec.cjs` comprueba con `?qa=1` que el vuelo queda pendiente al completar la primera ciudad. También comprueba que el vuelo sigue disponible después de completarlo y que tres derrotas bloquean el acceso incluso después de recargar. Mide una duración cercana a 150 s con `templarQA.advance`. Verifica que la llegada abre la tienda de la ciudad nueva con las monedas en el tesoro, que una derrota permite reintentar gratis y que la ruta marca mar o tierra según el trayecto. Para pruebas manuales, `templarQA.startFlight(origen)`, `templarQA.flight()` y `templarQA.skipFlight(fase)` inician, inspeccionan y adelantan el vuelo.

## Ajuste de dificultad

Los enemigos disparan con mayor frecuencia (12–15 %), sus proyectiles son aproximadamente un 10 % más rápidos y los ataques en picado son más frecuentes. Se mantienen la salud, el daño de los proyectiles, las ocho oleadas y las tres oportunidades. El equilibrio queda pendiente de validación de jugabilidad.
