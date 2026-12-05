# TEMPLAR · Informe Alpha 0.11

La Alpha 0.11 continúa el juego Canvas de la Alpha 0.6. Conserva el ciclo de combate lateral y despliegue, y migra los ahorros, compras y progreso que ya existían en el navegador. El guardado original se conserva bajo su clave anterior. Las versiones intermedias se registraron en el historial de desarrollo y la 0.6 quedó disponible en la rama estable.

## Cambios por versión

| Versión | Cambios |
| --- | --- |
| 0.7 | Atlas de pixel art original, animaciones de escuadrón y bestiario, mercenarios ficticios con seis variantes, titanes azules de diez brazos y lábaro con crismón. |
| 0.8 | Fusil, ametralladora, bazuca y lanzallamas asignables por soldado. Proyectiles enemigos, embestidas anunciadas, formación de dos filas y efectos de audio sintetizado. |
| 0.9 | Veinte obstáculos generados por tramo, plataformas de aterrizaje, trampas, movimiento parallax y jefes en la séptima horda de las misiones 5 y 10 de cada ciudad. |
| 0.10 | Diez ciudades ordenadas de Nueva York a Constantinopla, cien misiones, desbloqueos, guardado de escuadrón y equipo, y transferencia de monedas tras cada victoria. |
| 0.11 | Interfaz por fase, controles táctiles y teclado, pausa, interfaz de sonido, ajuste de alcance y aparición de enemigos, pruebas Playwright en dos motores y caché de sprites y capas de escenario. |

La primera misión ofrece 420 enemigos de defensa repartidos entre siete hordas. El número de enemigos y sus atributos aumentan a lo largo de la campaña. Cada victoria iza el lábaro. La formación admite hasta siete apoyos entre diez casillas distribuidas en dos filas. Los dos acompañantes móviles siguen y saltan junto al comandante. Los apoyos incapacitados reaparecen en el siguiente despliegue. El tope de captación va de 100 a 160 monedas por misión. Solo se transfiere el saldo que quedó sin gastar al vencer. Las misiones superadas se pueden rejugar con el mismo límite.

## Verificación

| Área | Evidencia |
| --- | --- |
| Base 0.6 | El archivo publicado coincidía byte por byte con el commit 166d4be. Se reprodujeron el arranque táctil, la compra y recarga, el tono de audio, la pausa y el inicio de la primera defensa. |
| Versiones intermedias | Arranque desde tienda hasta recorrido comprobado con un toque en WebKit emulando iPad. |
| Misión completa | Nueva York 1 se completó con 7 recorridos y 7 hordas mediante entradas del navegador y simulación acelerada. La prueba reproducible terminó en Chromium y WebKit con 65 de salud y 85 monedas ingresadas tras usar un escudo. Otra partida independiente en Chromium terminó con 45 de salud y 100 monedas. Las partidas desbloquearon la misión 2 y confirmaron el guardado tras recargar. |
| Campaña | Se verificó la geometría de 700 recorridos en WebKit. El caso preparado de Constantinopla 100 ejercitó la aparición del jefe, el lábaro y la progresión final en los dos motores. |
| Entrada y audio | Toque, pausa, compras, formación y Web Audio probados en los dos motores. El gesto simultáneo de movimiento y salto se verificó con el protocolo táctil de Chromium. |
| Tiempo de cuadro | Se recogieron 60 intervalos de animación por motor. En la verificación secuencial final, Chromium obtuvo 16,7 ms de mediana y 16,8 ms en el percentil 95. WebKit obtuvo 19 ms y 31 ms, respectivamente. El resultado depende del entorno Linux sin interfaz y no estima el ritmo de un iPad físico. |
| Revisión visual | Capturas de tienda, tramo lateral, despliegue, defensa y victoria en perfiles de iPad horizontales, más revisión de la interfaz vertical y de los diez paisajes. |

## Incidencias resueltas

- La UI de la 0.6 se actualizaba cada cuadro. Ahora se actualiza al cambiar el estado visible, mientras la simulación mantiene un paso fijo.
- Las armas de los apoyos compartían una única mejora. Ahora cada soldado guarda su inventario, su arma equipada y, cuando corresponde, su posición.
- En la primera integración era posible eliminar enemigos antes de que fueran visibles. Se ajustaron el alcance del fusil y la zona donde se registran impactos. También se corrigieron el vuelo de los demonios, la expiración de proyectiles y la acumulación de objetos inactivos.
- Las capturas mostraban balas detenidas al izar la bandera. Los proyectiles se limpian al finalizar la horda.
- GitHub Actions intentó usar Ubuntu 26.04 con Playwright 1.57 y se detuvo al instalar los navegadores. Se fijó Ubuntu 24.04 para los trabajos de pruebas.
- Mantener el salto pulsado sin variar el momento de entrada en cada obstáculo llevó a una derrota en el cuarto tramo de una semilla de revisión. La misma semilla se completó ajustando el momento de salto ante trampas y proyectiles.

## Pendientes para Steam

Queda validar en un iPad físico el rendimiento, el multitáctil de Safari y la salida audible. Los ensayos de navegador abarcan una partida completa de Nueva York 1 y verificaciones dirigidas de la campaña. Queda una pasada completa de equilibrio de las cien misiones. Los jefes comparten un patrón base con variaciones visuales y escalado. El guardado es local al navegador y cada intento comienza al inicio de su misión. El empaquetado de escritorio y la integración con Steam pertenecen a la siguiente etapa.
