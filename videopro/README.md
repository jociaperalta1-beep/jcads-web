# JC VIDEO PRO

Editor de video en el navegador (web + PWA instalable en Android) de **JC ADS**.
Publicado en **https://jcads.net/videopro/**.

> Regla de la casa: **nada de funciones falsas**. Lo que no está terminado figura como pendiente en este archivo.

---

## Planes y cómo se cobra

| Plan | Precio | Qué incluye |
|---|---|---|
| Gratis | US$0 | Editor completo, exporta **hasta 720p · 30 fps**, **con marca de agua**, **con anuncios**, 2 usos de IA por día |
| Premium | US$3.99 / mes | Sin marca de agua, sin anuncios, **1080p y 4K, 60 fps**, **Mi marca** (logo propio + pantalla final), filtros y animaciones PRO, IA sin límite |
| Profesional | US$6.99 / mes · US$49.99 / 12 meses | Todo lo de Premium + soporte prioritario por correo |

- **Pago (desde 2026-12-31): MANUAL.** La API de Binance Pay está bloqueada desde Render («restricted location»), así que el botón de pago automático se quitó.
  El usuario elige el plan y ve los **mismos datos públicos de la portada de jcads.net**: Binance Pay (ID 1139472478 + QR), Payoneer (USD, Citibank) y transferencia en Paraguay (Banco Familiar), cada dato con botón «Copiar».
  La app genera un **código de pedido** (`VP-AAMMDD-XXXXX`), pide el correo y el botón «Ya pagué — enviar comprobante» abre un correo a **soporte@jcads.net** con plan, monto, método, correo y código (el usuario adjunta la captura).
- **Activación:** el dueño verifica el pago y crea la licencia en `admin.html` (licencia por cobro manual, mismo plan y período), y envía la clave `JCVP-…` al correo del cliente. El cliente la pega en «🔑 Ya pagué».
- **Verificación:** sin cambios. La clave se verifica con el servidor al abrir la app y cada 6 horas. Si vence o se anula, la app vuelve a Gratis. Sin internet se respeta la última verificación hasta 3 días.
- **Renovar:** pagar otro período con la licencia activa → sumar los días a la misma clave desde el panel.

### Mi marca (Premium / Profesional)
En la ventana «Exportar»: subir logo propio (se guarda en este navegador, PNG máx. 512 px), mostrar/ocultar logo, posición en las 4 esquinas, transparencia 10–100 %, y pantalla final (logo + texto) de 3, 5 o 7 segundos que se agrega al final del video. En el plan Gratis la sección se ve bloqueada con la insignia «Premium» y al tocarla se abren los planes.

## Anuncios (plan Gratis)

- La configuración está **dentro de la app** en `js/ads-config.js`, igual para todos los usuarios.
- Banner **Adsterra 300x250** (el mismo que ya funciona en jcads.net/herramientas y el blog), **debajo del editor** (no tapa controles ni el botón Exportar) y en la ventana de exportar. Premium/Profesional no ven anuncios.
- Anuncio recompensado: **desactivado**. jcads.net no tiene Smartlink/Direct Link de Adsterra; con `directLink` vacío el botón «Ver anuncio y quitar la marca» no aparece. Si algún día se crea un Smartlink, se pega en `directLink`.
- Nunca se premian clics en banners.

## Panel de administración (`admin.html`)

- Se entra con la cuenta de **administrador de JC ADS** (la del servidor). No usa Supabase.
- Ver órdenes de Binance Pay y ventas cobradas, crear licencias de cortesía o por cobros manuales, verificar y anular claves.
- El panel **no** activa Premium en el navegador: para probarlo, crea una licencia de cortesía y actívala con «Ya pagué».
- Precios: variables de entorno `VIDEOPRO_PRICE_PREMIUM`, `VIDEOPRO_PRICE_PRO`, `VIDEOPRO_PRICE_ANNUAL` en Render.

---

## Qué funciona de verdad

| Función | Estado |
|---|---|
| Importar videos, fotos y audio (no se suben a Internet) | ✅ |
| Línea de tiempo multipista, mover, recortar, dividir, duplicar | ✅ |
| Línea de tiempo estilo CapCut en el celular: mantener el dedo ~¼ s (vibra) y arrastrar en 2D (tiempo + fila), filas múltiples (Textos 2, Audio 2…, Superposición 2), fila nueva al soltar debajo de la última, imán al cursor y bordes, auto-desplazamiento en los bordes, pellizcar = zoom | ✅ |
| Vista previa fija arriba en el celular mientras editas la línea de tiempo | ✅ |
| 🎤 Grabar voz con el micrófono (3-2-1, el video suena desde el cursor, clip en pista Voz, WAV, se exporta, la música baja al 30 %) | ✅ |
| 🎤 Hablar (dictado por voz) en la idea del video IA, guion de voz IA, texto rápido y texto del clip | ✅ Chrome/Android (Web Speech API) |
| Panel «Voz»: grabar + voz IA con botón ▶ Probar en cada voz | ✅ |
| Textos animados, filtros, velocidad, volumen, fundidos | ✅ |
| Formatos TikTok, Reels, Shorts, YouTube, Instagram, Facebook | ✅ |
| Exportación real (WebM o MP4 según el navegador), 4K en Premium | ✅ |
| Proyectos guardados en el navegador (IndexedDB) y exportar/importar .json | ✅ |
| Estudio IA (imágenes y textos con Pollinations, servicio externo gratuito) | ✅ depende de ese servicio |
| Música (búsqueda de vistas previas en iTunes) | ✅ |
| PWA instalable y offline (también bajo /videopro/) | ✅ |
| Planes pagos con pago manual (Binance Pay ID / Payoneer / transferencia) y licencia emitida desde admin | ✅ |
| Anuncios Adsterra (300x250) en el plan Gratis | ✅ |
| Mi marca: logo + pantalla final (Premium) | ✅ |
| Pago con tarjeta | ⏳ pendiente |
| Cuentas de usuario / proyectos en la nube | ❌ no existe (todo es local) |
| APK de Android (Capacitor) | ⏳ pendiente |

### Límites (sin engaños)
- La exportación graba en tiempo real (1 minuto de video ≈ 1 minuto).
- Los proyectos viven en el navegador: si se borran los datos del navegador, se pierden.
- La app es 100 % del lado del navegador: la licencia se verifica con el servidor, pero una persona con conocimientos técnicos podría modificar el código en su propio navegador. Es el límite normal de un editor que no sube los videos a un servidor.
- Las ideas y prompts del Estudio IA se envían a Pollinations; los videos y fotos del usuario no.

---

## Probar en la computadora

Doble clic en `INICIAR.bat` (abre `http://localhost:8123`). Para que los pagos funcionen en local, el servidor debe aceptar ese origen (CORS) o usar `window.JCVP_API_BASE`.

## Estructura

```
index.html            Editor
admin.html            Panel de administración (servidor JC ADS)
manifest.webmanifest  PWA (rutas relativas: funciona en /videopro/)
sw.js                 Service Worker (red primero, caché sin conexión)
js/config.js          URL del servidor y tiempos de verificación
js/ads-config.js      Códigos de Adsterra (pegar aquí)
js/license.js         Pago Binance Pay, consulta de orden y licencias
js/premium.js         Ventana de planes, «Ya pagué», cinta de plan activo
js/monetization.js    Anuncios, recompensa sin marca, cuota diaria de IA
js/core.js            Estado (el plan solo lo fija license.js)
js/*.js               Editor: medios, línea de tiempo, render, exportación, IA, música
```

## Publicar una nueva versión

Copiar los archivos (sin `.git`, `INICIAR.bat`, `package.json`) a la carpeta `videopro/` del repo `jcads-web` y subir. Cambiar `CACHE` en `sw.js` no es obligatorio (la app usa red primero).

## Línea de tiempo (filas) — detalles técnicos (2026-12-31b)

- Cada clip de Superposición, Textos, Voz y Audio tiene `row` (0, 1, 2…; ausente = 0). Video principal no tiene filas (solo se reordena a los costados).
- Las filas vacías se quitan solas (`compactRows`). Al añadir un clip que se encima con otro en la misma fila, va a la primera fila libre.
- Dibujo/exportación: dentro de cada pista, la fila más alta se dibuja encima. Todas las filas de audio suenan juntas (mezcla).
- Dedo: deslizar = desplazar; mantener ~250 ms = levantar el clip (copia flotante + fila destino resaltada + línea amarilla del imán); bordes gruesos del clip elegido = recortar al instante; dos dedos = zoom.
- Límite: el arrastre usa Pointer Events + `touchmove` con `preventDefault`; en navegadores muy viejos sin Pointer Events no funciona (usar los botones ◀ ▶ de la barra del clip).
- Dictado: usa el reconocimiento de voz de Chrome (envía el audio a Google); en navegadores sin Web Speech API muestra «Tu navegador no permite dictado; probá con Chrome».
