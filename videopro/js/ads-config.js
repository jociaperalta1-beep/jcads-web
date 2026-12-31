/* ============================================================
   JC VIDEO PRO — Anuncios para el plan Gratis (Adsterra)

   Esta configuración va DENTRO de la app: todos los usuarios del plan Gratis
   ven los anuncios. Los planes Premium/Profesional (licencia verificada) no ven anuncios.

   Cómo completar (cuando Adsterra entregue los códigos del sitio jcads.net/videopro):
   - bannerMobile:  pegar el código COMPLETO del Banner 320x50 (los dos <script> que da Adsterra).
   - bannerDesktop: pegar el código COMPLETO del Banner 468x60 (o 728x90).
   - directLink:    pegar la URL del Smartlink / Direct Link (https://...).
   Si un campo queda vacío, ese anuncio simplemente no se muestra (la app sigue funcionando).
   ============================================================ */

export const ADS_CONFIG = {
  enabled: true,

  // 2026-12-31: se usa el mismo banner Adsterra 300x250 que ya funciona en jcads.net
  // (herramientas y blog). Va debajo del editor y en la ventana de exportar; nunca tapa controles.
  // Celulares — 300x250
  bannerMobile: `<script>atOptions = {'key' : 'c3e46f760b9df55255bd62d141d34c2c','format' : 'iframe','height' : 250,'width' : 300,'params' : {}};</script><script src="https://bicea.org/22/c3e46f760b9df55255bd62d141d34c2c"></script>`,
  bannerMobileSize: { width: 300, height: 250 },

  // Computadora — 300x250
  bannerDesktop: `<script>atOptions = {'key' : 'c3e46f760b9df55255bd62d141d34c2c','format' : 'iframe','height' : 250,'width' : 300,'params' : {}};</script><script src="https://bicea.org/22/c3e46f760b9df55255bd62d141d34c2c"></script>`,
  bannerDesktopSize: { width: 300, height: 250 },

  // Smartlink / Direct Link: el botón "Ver anuncio y quitar la marca" lo abre en otra pestaña.
  // Vacío a propósito: jcads.net no tiene un Smartlink de Adsterra. Con esto vacío el botón NO aparece.
  directLink: "",

  // Minutos sin marca de agua que da ver el anuncio recompensado
  rewardMinutes: 30,

  // Usos diarios de IA en el plan Gratis (ver un anuncio suma 2 más)
  aiDailyLimit: 2,

  // Video tutorial (YouTube). Vacío = solo la guía escrita.
  tutorialVideoUrl: "",
};
