/* ============================================================
   JC VIDEO PRO — Configuración pública de la app
   ============================================================ */

// Servidor de JC ADS (Render) que crea las órdenes Binance Pay y verifica las licencias.
export const API_BASE = (window.JCVP_API_BASE || "https://jcads.onrender.com").replace(/\/+$/, "");

// Correo de soporte que se muestra al usuario.
export const SUPPORT_EMAIL = "soporte@jcads.net";

// Cada cuánto se vuelve a verificar la licencia con el servidor (mientras la app está abierta).
export const LICENSE_RECHECK_MS = 6 * 60 * 60 * 1000;

// Si no hay internet, la última verificación válida se respeta durante este tiempo.
export const LICENSE_OFFLINE_GRACE_MS = 3 * 24 * 60 * 60 * 1000;
