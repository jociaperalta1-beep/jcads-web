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

  // Banner chico (celulares) — tamaño 320x50
  bannerMobile: ``,
  bannerMobileSize: { width: 320, height: 50 },

  // Banner ancho (computadora) — tamaño 468x60 (cambiar a 728/90 si se usa 728x90)
  bannerDesktop: ``,
  bannerDesktopSize: { width: 468, height: 60 },

  // Smartlink / Direct Link: el botón "Ver anuncio y quitar la marca" lo abre en otra pestaña
  directLink: "",

  // Minutos sin marca de agua que da ver el anuncio recompensado
  rewardMinutes: 30,

  // Usos diarios de IA en el plan Gratis (ver un anuncio suma 2 más)
  aiDailyLimit: 2,

  // Video tutorial (YouTube). Vacío = solo la guía escrita.
  tutorialVideoUrl: "",
};
