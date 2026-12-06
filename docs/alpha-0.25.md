# TEMPLAR · Alpha 0.25

## Escenarios y combate

- Cada una de las cien misiones tiene un lugar emblemático en su fondo de parallax. El informe previo identifica el lugar.
- Los enemigos tienen más salud en los recorridos y las hordas. Los golpes, proyectiles y ataques de área hacen aproximadamente un 40 % más de daño antes del redondeo. La curación entre hordas aumenta de 24 a 40 puntos para que el daño acumulado se pueda remontar en una misión de siete hordas.
- Los duendes corren a 420 unidades por segundo. El comandante corre a 168. Pueden entrar por ambos lados durante los recorridos y las hordas. El acceso trasero se anuncia antes de que el duende entre en pantalla. El robo puede costar hasta ocho monedas.
- Las botellas incendiarias, los charcos de fuego, el aliento del demonio y el lanzallamas tienen animaciones de fuego diferenciadas. El ajuste de movimiento reducido limita humo y partículas.
- La música de fondo es «Ecce lignum Crucis», en una grabación de Membeth. Se reproduce en bucle y tiene un control de volumen independiente. Consulta la fuente y la licencia en [Créditos de música](music-credits.md).

## Salud de los enemigos

Valores a dificultad base, antes de aplicar la progresión de campaña. Los mercenarios con gorra de las hordas tienen dos puntos adicionales.

| Enemigo | Recorrido 0.24 | Recorrido 0.25 | Horda 0.24 | Horda 0.25 |
| --- | ---: | ---: | ---: | ---: |
| Mercenario | 4 | 6 | 7 | 11 |
| Duende | 3 | 4 | 5 | 7 |
| Cerdo | 11 | 16 | 17 | 25 |
| Demonio | 6 | 9 | 11 | 16 |
| Titán | 24 | 35 | 37 | 54 |
| Jefe | 124 | 170 | 171 | 235 |

## Verificación

Las pruebas de navegador cubren los cien dibujos de misión, el robo por ambos lados, el salto sobre un duende trasero, el daño de contacto y de área, y el arranque y la pausa de la grabación. La prueba de partida completa juega las siete hordas de Nueva York 1 con teclado y gestos táctiles. Usa una semilla fija para el recorrido y acelera el reloj para reproducir los resultados.

En los primeros ensayos el daño y los robos acumulados dejaban al comandante sin margen a partir de las primeras hordas. Se aumentó la recuperación de salud entre defensas a 40 puntos y se verificó la misión usando saltos, escudos y refuerzos. Las pruebas táctiles usan un perfil de iPad en Chromium y WebKit. Queda por verificar el comportamiento en un iPad físico.
