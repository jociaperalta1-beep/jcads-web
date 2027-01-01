# JC Juegos (jcads.net/juegos)

- `index.html` — tienda (ES/EN). Packs y Binance ID se leen de `GET /juegos/catalog` (API jcads en Render).
- `admin.html` — aprobar/rechazar compras de gemas (cuenta administradora de JC ADS), buscar jugadores, ajustar saldo, contraseña temporal.
- `neon-nova/` — juego #1 NEON NOVA (canvas 2D, sin librerías; sonido sintetizado; `sw.js` para jugar sin conexión).
- `js/config.js` (API), `js/ads-config.js` + `js/ads.js` (Adsterra: solo menús, entre niveles y tienda; nunca en partida, encuestas ni billetera).
- Encuestas/billetera dentro del juego = cuenta de Survey Bingo JC (`/surveybingo/*`). Solo ese saldo es retirable.
- `block-barons/` — juego #2 BLOCK BARONS (Mining Tycoon JC): sala pixel (canvas, arte procedural), racks/mineros/decoración/salas, 3 minijuegos
  (Overclock, Torre de Bloques, Memoria de Chips) que dan poder temporal 24 h, bloques de monedas JC cada 10 min por liga (calculados en el
  servidor, `/juegos/mining/*`), ligas, ranking semanal con gemas, pase de temporada y evento «Temporada de Verano». Sin anuncios con premio.
- `terminos.html` / `privacidad.html` — términos y privacidad de JC Juegos (sin valor en dinero; solo el saldo de encuestas es retirable).
