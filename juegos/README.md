# JC Juegos (jcads.net/juegos)

- `index.html` — tienda (ES/EN). Packs y Binance ID se leen de `GET /juegos/catalog` (API jcads en Render).
- `admin.html` — aprobar/rechazar compras de gemas (cuenta administradora de JC ADS), buscar jugadores, ajustar saldo, contraseña temporal.
- `neon-nova/` — juego #1 NEON NOVA (canvas 2D, sin librerías; sonido sintetizado; `sw.js` para jugar sin conexión).
- `js/config.js` (API), `js/ads-config.js` + `js/ads.js` (Adsterra: solo menús, entre niveles y tienda; nunca en partida, encuestas ni billetera).
- Encuestas/billetera dentro del juego = cuenta de Survey Bingo JC (`/surveybingo/*`). Solo ese saldo es retirable.
