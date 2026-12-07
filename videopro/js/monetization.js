/* ============================================================
   JC VIDEO PRO — Monetización del plan Gratis (anuncios y recompensas)
   Los anuncios salen de js/ads-config.js (incluido en la app, igual para todos).
   ============================================================ */

import { emit, isPremium } from "./core.js";
import { ADS_CONFIG } from "./ads-config.js";

const REWARD_KEY = "jcvp.reward";

// Limpia configuraciones viejas que solo vivían en el navegador del administrador
try { localStorage.removeItem("jcvp.monetization"); localStorage.removeItem("jcvp.ads"); } catch { /* ignore */ }

function readJSON(key) {
  try { return JSON.parse(localStorage.getItem(key)) || null; } catch { return null; }
}

const isPhone = () => window.matchMedia?.("(max-width: 640px)").matches;

/** Configuración de anuncios incluida en la app (js/ads-config.js). */
export function getMonetization() {
  const c = ADS_CONFIG || {};
  const desktop = String(c.bannerDesktop || "").trim();
  const mobile = String(c.bannerMobile || "").trim();
  const direct = String(c.directLink || "").trim();
  return {
    enabled: c.enabled !== false,
    adsterraBanner: (isPhone() ? mobile || desktop : desktop || mobile),
    adsterraBannerSize: isPhone() && mobile ? c.bannerMobileSize : (desktop ? c.bannerDesktopSize : c.bannerMobileSize),
    adsterraDirectLink: /^https?:\/\//i.test(direct) ? direct : "",
    rewardMinutes: Number(c.rewardMinutes) || 30,
    aiDailyLimit: Number(c.aiDailyLimit) || 2,
    tutorialVideoUrl: String(c.tutorialVideoUrl || "").trim(),
  };
}

export function hasWebAds() {
  const config = getMonetization();
  return !!config.enabled && !!(config.adsterraBanner || config.adsterraDirectLink);
}

/* ---------------- Desbloqueo temporal por anuncio ---------------- */
export function getRewardUntil() {
  const data = readJSON(REWARD_KEY);
  return Number(data?.until) || 0;
}

export function rewardActive() {
  return getRewardUntil() > Date.now();
}

export function rewardMinutesLeft() {
  const ms = getRewardUntil() - Date.now();
  return ms > 0 ? Math.max(1, Math.ceil(ms / 60000)) : 0;
}

export function grantReward(minutes = 30) {
  const safeMinutes = Math.max(1, Math.min(1440, Number(minutes) || 30));
  const data = { until: Date.now() + safeMinutes * 60000, grantedAt: Date.now(), minutes: safeMinutes };
  try { localStorage.setItem(REWARD_KEY, JSON.stringify(data)); } catch { /* ignore */ }
  emit("reward", data);
  return data;
}

export function clearReward() {
  try { localStorage.removeItem(REWARD_KEY); } catch { /* ignore */ }
  emit("reward", null);
}

export function canExportWithoutWatermark() {
  return isPremium() || rewardActive();
}

/* ---------------- Anuncios ---------------- */
export function openDirectLink(url = "") {
  const target = url || getMonetization().adsterraDirectLink;
  if (!/^https?:\/\//i.test(target || "")) return false;
  // Ojo: window.open con "noopener" siempre devuelve null; se abre normal y se corta el opener.
  const opened = window.open(target, "_blank");
  if (!opened) return false;
  try { opened.opener = null; } catch { /* ignore */ }
  return true;
}

export function mountAd(container, html = "", size = null) {
  if (!container) return false;
  container.innerHTML = "";
  if (!html) return false;
  const w = Number(size?.width) || 320;
  const h = Number(size?.height) || 50;
  // Cada banner va en su propio iframe: el código de Adsterra usa variables globales (atOptions)
  // y así dos banners no se pisan ni tocan el editor.
  const frame = document.createElement("iframe");
  frame.title = "Publicidad";
  frame.width = String(w);
  frame.height = String(h);
  frame.setAttribute("scrolling", "no");
  frame.setAttribute("loading", "lazy");
  frame.style.cssText = `border:0;width:${w}px;max-width:100%;height:${h}px;display:block;margin:0 auto;overflow:hidden;background:transparent`;
  frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head><body>${html}</body></html>`;
  container.appendChild(frame);
  return true;
}

/** Banner del editor (abajo del panel lateral) para el plan Gratis. */
export function refreshEditorAd() {
  const slot = document.getElementById("editorAd");
  if (!slot) return;
  const money = getMonetization();
  const show = !isPremium() && money.enabled && !!money.adsterraBanner;
  slot.hidden = !show;
  const body = slot.querySelector(".ad-slot-body");
  if (!show) { if (body) body.innerHTML = ""; slot.dataset.mounted = ""; return; }
  if (slot.dataset.mounted === money.adsterraBanner.length + ":" + (money.adsterraBannerSize?.width || 0)) return;
  if (mountAd(body, money.adsterraBanner, money.adsterraBannerSize)) {
    slot.dataset.mounted = money.adsterraBanner.length + ":" + (money.adsterraBannerSize?.width || 0);
  }
}

/* ---------------- Acceso Pro temporal ---------------- */
export function hasProAccess() {
  return isPremium() || rewardActive();
}

/* ---------------- Tutorial ---------------- */
export function formatVideoEmbedUrl(url = "") {
  const value = String(url || "").trim();
  if (!value) return { type: "none", src: "" };
  const youtube = value.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|v\/))([\w-]{11})/);
  if (youtube) return { type: "youtube", src: `https://www.youtube.com/embed/${youtube[1]}?autoplay=0&rel=0` };
  const vimeo = value.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return { type: "vimeo", src: `https://player.vimeo.com/video/${vimeo[1]}` };
  return { type: "video", src: value };
}

const PRO_TIPS_KEY = "jcvp.proTips";
export function hasProTipsUnlocked() {
  if (hasProAccess()) return true;
  try { return localStorage.getItem(PRO_TIPS_KEY) === "1"; } catch { return false; }
}
export function unlockProTips() {
  try { localStorage.setItem(PRO_TIPS_KEY, "1"); } catch { /* ignore */ }
  emit("pro-tips", true);
}

/* ---------------- Cuota diaria de IA ---------------- */
const AI_USAGE_KEY = "jcvp.aiDailyUses";

export function getAIUsage() {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const raw = JSON.parse(localStorage.getItem(AI_USAGE_KEY)) || {};
    if (raw.date !== today) return { date: today, used: 0, extraGranted: 0 };
    return {
      date: today,
      used: Math.max(0, Number(raw.used) || 0),
      extraGranted: Math.max(0, Number(raw.extraGranted) || 0),
    };
  } catch {
    return { date: today, used: 0, extraGranted: 0 };
  }
}

export function recordAIUse() {
  const usage = getAIUsage();
  usage.used += 1;
  try { localStorage.setItem(AI_USAGE_KEY, JSON.stringify(usage)); } catch { /* ignore */ }
  emit("ai-usage", usage);
  return usage;
}

export function grantExtraAIUses(count = 2) {
  const usage = getAIUsage();
  usage.extraGranted += Math.max(1, Number(count) || 2);
  try { localStorage.setItem(AI_USAGE_KEY, JSON.stringify(usage)); } catch { /* ignore */ }
  emit("ai-usage", usage);
  return usage;
}

export function checkAIQuota() {
  if (isPremium()) {
    return { allowed: true, unlimited: true, remaining: Infinity, limit: Infinity, used: 0, baseLimit: Infinity };
  }
  const config = getMonetization();
  const baseLimit = Math.max(1, Math.round(Number(config.aiDailyLimit) || 2));
  const usage = getAIUsage();
  const limit = baseLimit + usage.extraGranted;
  const remaining = Math.max(0, limit - usage.used);
  return {
    allowed: remaining > 0,
    unlimited: false,
    remaining,
    limit,
    baseLimit,
    used: usage.used,
    extraGranted: usage.extraGranted,
  };
}
