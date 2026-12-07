# JC VIDEO PRO

Editor de video en el navegador (web + PWA instalable en Android) de **JC ADS**.
Publicado en **https://jcads.net/videopro/**.

> Regla de la casa: **nada de funciones falsas**. Lo que no está terminado figura como pendiente en este archivo.

---

## Planes y cómo se cobra

| Plan | Precio | Qué incluye |
|---|---|---|
| Gratis | US$0 | Editor completo, exporta 720p/1080p **con marca de agua**, **con anuncios**, 2 usos de IA por día |
| Premium | US$3.99 / mes | Sin marca de agua, sin anuncios, 4K, filtros y animaciones PRO, IA sin límite |
| Profesional | US$6.99 / mes · US$49.99 / 12 meses | Todo lo de Premium + soporte prioritario por correo |

- **Pago:** Binance Pay (USDT o cualquier cripto que acepte Binance). El servidor de JC ADS crea la orden; los precios salen **del servidor**, no del navegador.
- **Activación automática:** después de pagar, la app consulta la orden y, cuando Binance confirma, recibe una **clave de licencia** (`JCVP-XXXXX-XXXXX-XXXXX-XXXXX`) y activa el plan sola.
- **Ya pagué / Restaurar con clave:** el botón 🔑 permite pegar la clave en otro navegador o celular.
- **Verificación:** la clave se verifica con el servidor al abrir la app y cada 6 horas. Si vence o se anula, la app vuelve a Gratis. Sin internet se respeta la última verificación hasta 3 días.
- **Renovar:** pagar otro período con la licencia activa suma los días a la misma clave. No hay débito automático.
- **Tarjeta de crédito/débito:** ⏳ pendiente (por ahora solo Binance Pay).

Backend: repositorio privado `jcads` (FastAPI en Render), rutas `/videopro/*` — ver su README.

## Anuncios (plan Gratis)

- La configuración está **dentro de la app** en `js/ads-config.js`, igual para todos los usuarios (antes vivía solo en el navegador del administrador y nadie veía anuncios).
- Banner Adsterra arriba del lienzo (320x50 en celular, 468x60 en computadora) y en la ventana de exportar.
- Anuncio recompensado: el botón «Ver anuncio y quitar la marca» abre el Smartlink/Direct Link y quita la marca de agua por `rewardMinutes` (30 min).
- Si un código está vacío ese anuncio no aparece y la app funciona igual.
- **Estado:** ⏳ los códigos de Adsterra para jcads.net/videopro **todavía no están cargados** (se pegan en `js/ads-config.js`).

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
| Textos animados, filtros, velocidad, volumen, fundidos | ✅ |
| Formatos TikTok, Reels, Shorts, YouTube, Instagram, Facebook | ✅ |
| Exportación real (WebM o MP4 según el navegador), 4K en Premium | ✅ |
| Proyectos guardados en el navegador (IndexedDB) y exportar/importar .json | ✅ |
| Estudio IA (imágenes y textos con Pollinations, servicio externo gratuito) | ✅ depende de ese servicio |
| Música (búsqueda de vistas previas en iTunes) | ✅ |
| PWA instalable y offline (también bajo /videopro/) | ✅ |
| Planes pagos con Binance Pay y activación automática | ✅ |
| Anuncios Adsterra en el plan Gratis | ✅ código listo · ⏳ faltan los códigos |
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
