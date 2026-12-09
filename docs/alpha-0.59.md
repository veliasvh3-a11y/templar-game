# TEMPLAR · Alpha 0.59

El titán carmesí de muchos brazos que cerraba la horda 5 de la tercera misión de cada ciudad deja paso a **diez jefes finales nuevos, uno por ciudad**. Cada uno usa su propia hoja de sprites (arte original del proyecto, recortado tal cual) e incluye sus ataques especiales: orbes, zarpazos con arco rojo, embestidas con polvo, picos de sangre y meteoros. Los jefes son **grandes**: el cuerpo en reposo mide unos 165 px lógicos (el titán común mide 72).

La dinámica no cambia: vida, daño de cada ataque, velocidades, avisos, tiempos de recuperación, enfriamientos, rangos y tácticas de `cityBosses`, `bossTactics`, `bossIntent`, `finishBossAttack` y `updateBoss` son los de la 0.58. Solo cambia el dibujo y dos alturas que se ajustan al sprite grande (ver tabla).

| Ciudad | Jefe | Papel | Proyectil |
| --- | --- | --- | --- |
| Nueva York | El Vigía de la Aguja | Abanico (`fan`) | Orbes |
| Ceuta | El Ariete del Estrecho | Embestida (`charge`) | Onda de zarpazo a ras de suelo |
| Barcelona | El Artillero del Puerto | Asedio (`siege`) | Meteoros que caen en columnas |
| Londres | El Centinela de la Torre | Carriles (`lanes`) | Zarpazo alto y picos en el carril bajo |
| Birmingham | El Ojo de Hierro | Rayo (`beam`) | Orbe veloz con estela |
| París | El Custodio del Arco | Abanico (`fan`) | Orbes |
| Marsella | El Rompeolas | Embestida (`charge`) | Onda de zarpazo a ras de suelo |
| Berlín | El Mariscal de la Brecha | Asedio (`siege`) | Meteoros que caen en columnas |
| Milán | La Sombra del Duomo | Carriles (`lanes`) | Zarpazo alto y picos en el carril bajo |
| Constantinopla | El Guardián de las Cúpulas | Rayo (`beam`) | Orbe veloz con estela |

## Animación por fases

La animación sigue el estado que ya calcula `updateBoss`, sin tocar sus números:

- **Patrulla**: reposo (`idle`) o paso (`walk`, si la hoja lo tiene) cuando el jefe se desplaza.
- **Aviso** (`warning`): primeros fotogramas del ataque, hasta el fotograma de impacto, sincronizados con `e.charge` (0 → 1). Abanico y rayo usan `cast`; asedio, `special`; carriles, `claw`; embestida, el arranque de `dash`.
- **Embestida** (`charge`): ciclo de `dash` con nube de polvo detrás.
- **Golpe y recuperación** (`recover`): desde el fotograma de impacto hasta el final del ataque, repartido en la recuperación (0,68 s en fase 1 y 0,56 s en fase 2). La embestida termina con el zarpazo (`claw`) que suelta la onda.
- **Fase 2** (vida ≤ 46 %): al entrar, el jefe reproduce su especial como rugido cosmético (no pausa ni cambia la lógica) y queda envuelto en un brillo rojo sutil.
- **Golpe recibido**: destello blanco-rojizo sobre el sprite.
- **Muerte**: si la hoja tiene fila de muerte, el cadáver la reproduce y se desvanece; si no, destello, el cuerpo se hunde en el suelo y se levanta polvo. Es un efecto aparte: la victoria llega a la vez que antes.

Los proyectiles conservan física, daño y caja de colisión; solo se dibujan con los efectos del jefe (`fx.orb`, `fx.slash`, `fx.meteor`, `fx.spikes`). Si la hoja no tiene uno, se usa el siguiente disponible y, en último caso, el cuadrado de siempre. Los orbes nacen a la altura de la mano o la boca y en 0,16 s convergen con su trayectoria real; en horizontal se dibujan siempre sobre su colisión. Los meteoros se convierten en un impacto al tocar el suelo.

La barra de vida, el nombre y la fase se colocan sobre la cabeza del jefe grande, con un retrato pequeño de su cara. El aviso de ataque se muestra junto a la barra.

## Números que cambian

| Valor | 0.58 | 0.59 | Motivo |
| --- | --- | --- | --- |
| Alto de la caja de impacto del jefe (`bestiary.boss.height`) | 78 | 150 | Cubrir el cuerpo del sprite grande: los disparos que atraviesan el torso impactan. Ancho (58), vida, velocidad y daño por contacto sin cambios. El salto (apogeo ≈ 70 px) tampoco permitía pasar por encima de la caja anterior, así que el contacto no cambia. |
| Altura de salida de orbes y rayos (`fan`, `beam`; `bossIntent`) | `e.y - 37` | `e.y - 80` | Que salgan de la mano o la boca y no de la rodilla. Mismo apuntado al comandante, abanico, velocidad, daño y tamaño. La línea de aviso usa la misma altura. |

No cambian: vida (170 base, ×1,38 en horda), velocidad 25, daño por contacto 25, daño de cada proyectil, velocidad y tamaño de cada proyectil, número de proyectiles por fase, duración del aviso, recuperación, enfriamiento, rango, distancia de parada, alturas de los carriles (`e.y - 16`, `e.y - 55`/`- 65`), altura de la onda de embestida (`e.y - 12`), columnas del asedio (y = 98) ni el umbral de fase 2.

## Carga de los atlas

Los atlas (`assets/bosses/bossNN.webp` + `bossNN.json`) se piden de forma perezosa: solo el de la ciudad actual, al empezar la tercera misión. Así ya están listos mucho antes de la horda 5. El manifiesto se lee con `fetch`; si no se puede (por ejemplo con `file://`), se usa la copia embebida de `boss-manifests.js`, que genera `node tools/embed-boss-manifests.cjs`. Si el manifiesto o el atlas fallan, vuelve el titán procedimental de la 0.58 con la misma dinámica. Los sprites se escalan con vecino más próximo para conservar el pixel art.

## Verificación

`tests/bosses.spec.cjs` comprueba con `?qa=1` que:

- vida, velocidad, daño por contacto, aviso, número, daño, velocidad y tamaño de los proyectiles, recuperación y enfriamiento de los diez jefes, en fase 1 y fase 2, coinciden con la 0.58;
- cada ciudad carga su atlas y dibuja su jefe a más de 330 px de lienzo de alto, con la animación correcta en patrulla, aviso, golpe y rugido de fase 2, proyectiles marcados con su arte, efecto de muerte tras retirar al jefe y victoria a los 3 s como antes;
- sin atlas vuelve el jefe procedimental y el combate sigue igual;
- el atlas solo se pide al empezar la tercera misión;
- la versión es ALPHA 0.59.0 y `templarQA` solo existe con `?qa=1` en localhost.

Para pruebas manuales, `templarQA.spawnBoss(ciudad)` planta al jefe final de una ciudad (0–9) en la horda 5 de su tercera misión.
