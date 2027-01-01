# Survey Bingo JC (jcads.net/surveybingo)

Sitio web estático (esta carpeta) + API en el servidor JC ADS (`/surveybingo/*`, archivo `routers/surveybingo.py`).

- `index.html` + `js/app.js`: cuenta (correo + contraseña), pestañas Bingo, Encuestas, Billetera, Cuenta. ES/EN.
- `js/config.js`: URL del servidor (`API_BASE`).
- `js/ads-config.js`: único banner opcional (vacío = apagado). Sin recompensados ni intersticiales.
- `admin.html`: revisión de retiros con la cuenta administradora del servidor (aprobar / marcar pagado / rechazar). Sin pagos automáticos.
- `privacidad.html`, `terminos.html`, `ayuda.html` (soporte: Telegram @JCADS_NET y soporte@jcads.net).

## Reglas
- El bingo da solo estrellas/XP (niveles e insignias). Nunca monedas ni dinero, nunca ligado a anuncios.
- Las monedas salen solo de encuestas/ofertas acreditadas por postback firmado del socio.

## CPX Research — IMPORTANTE
Hoy usa `app_id 38609` (app de otro producto). Su postback apunta a otro servidor, así que **las encuestas completadas
no acreditan monedas aquí**. Hay que crear una **app nueva de CPX para este sitio** y:
1. Postback URL: `https://jcads.onrender.com/surveybingo/cpx/postback?status={status}&trans_id={trans_id}&user_id={user_id}&amount_local={amount_local}&amount_usd={amount_usd}&hash={secure_hash}`
2. Moneda de la app = "monedas", con la tasa que coincida con `SURVEYBINGO_COINS_PER_USD` (por defecto 1000 = US$1).
3. En Render (servicio `jcads`): `SURVEYBINGO_CPX_APP_ID` y `SURVEYBINGO_CPX_SECRET` (hash de seguridad). Sin secreto el muro se oculta.

## Otros muros (apagados hasta aprobar la cuenta de publisher)
AdGem, BitLabs, AdswedMedia, ayeT-Studios: ver `OTHER_WALLS` en `routers/surveybingo.py` (variables de entorno y
dónde implementar su postback). No se activan solos.

## Configuración (Render)
`SURVEYBINGO_COINS_PER_USD` (1000) · `SURVEYBINGO_MIN_WITHDRAW_USD` (5) · `SURVEYBINGO_MAX_ACCOUNTS_PER_DEVICE` (2) ·
`SURVEYBINGO_BINGO_CARDS_PER_DAY` (5).
