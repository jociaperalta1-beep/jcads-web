/* ============================================================
   JC VIDEO PRO — Planes, pago MANUAL y licencia
   2026-12-31: la API de Binance Pay está bloqueada desde Render ("restricted location").
   El pago ahora es manual con los mismos datos públicos de la portada de jcads.net
   (Binance Pay ID + QR, Payoneer USD, transferencia en Paraguay). El usuario envía el
   comprobante a soporte@jcads.net con un código de pedido; el dueño verifica y emite la
   clave JCVP-… desde admin.html. La verificación de licencias no cambió.
   ============================================================ */

import { $, on, getPlan, getPrices, escapeHtml } from "./core.js";
import { rewardActive, rewardMinutesLeft, refreshEditorAd } from "./monetization.js";
import {
  getLicense, activateKey, forgetLicense, getPendingOrder, cancelPendingOrder,
} from "./license.js";
import { SUPPORT_EMAIL } from "./config.js";
import { openModal, closeModal, toast } from "./ui.js";

const PLAN_NAMES = { free: "Gratis", premium: "Premium", pro: "Profesional" };
const EMAIL_KEY = "jcvp.buyerEmail";
let activeHandler = null;

function fmtDate(iso) {
  const t = Date.parse(iso);
  if (!t) return "—";
  return new Date(t).toLocaleDateString("es", { day: "2-digit", month: "long", year: "numeric" });
}

function maskKey(key = "") {
  return key.length > 12 ? key.slice(0, 10) + "•••••-•••••" + key.slice(-5) : key;
}

export function initPremium() {
  $("#premiumRibbonOff")?.addEventListener("click", () => openPremiumModal());
  $("#btnPremium")?.addEventListener("click", () => openPremiumModal());
  $("#btnAuth")?.addEventListener("click", () => openPremiumModal({ focusKey: true }));
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-open-premium]")) openPremiumModal();
  });
  on("premium", () => { updateRibbon(); refreshEditorAd(); });
  on("license", updateRibbon);
  on("license-issued", (lic) => {
    toast(`¡Pago confirmado! Plan ${PLAN_NAMES[lic.plan] || ""} activo.`, "ok", 8000);
    openPremiumModal({ justPaid: true });
  });
  // Órdenes viejas de Binance Pay API (ya no se usan): se dejan de consultar.
  try { if (getPendingOrder()) cancelPendingOrder(); } catch { /* ignore */ }
  updateRibbon();
}

export function updateRibbon() {
  const ribbon = $("#premiumRibbon");
  const plan = getPlan();
  const lic = getLicense();
  if (ribbon) {
    ribbon.hidden = plan === "free";
    const label = ribbon.querySelector("span");
    if (label) label.textContent = `✦ Plan ${PLAN_NAMES[plan] || "Premium"} activo · vence el ${fmtDate(lic?.expires_at)}`;
    const btn = $("#premiumRibbonOff");
    if (btn) btn.textContent = "Mi licencia";
  }
  const auth = $("#btnAuth");
  if (auth) auth.textContent = plan === "free" ? "🔑 Ya pagué" : "🔑 Mi licencia";
}

function planButtons(planId, label, current) {
  const extra = current !== "free" ? " (se suma a tu licencia)" : "";
  // data-plan (no data-pay): elige el plan y muestra los métodos de pago manual
  return `<button class="btn ${planId === "annual" ? "ghost" : "primary"} wide" style="margin-top:8px" data-plan="${planId}">
    ${label}${extra}
  </button>`;
}

function licenseBlock() {
  const plan = getPlan();
  const lic = getLicense();
  if (plan !== "free" && lic?.key) {
    return `
      <div class="pay-manual" id="licBox">
        <h3>Tu licencia</h3>
        <div class="pay-detail"><b>Plan:</b><span>${escapeHtml(PLAN_NAMES[plan])} · vence el ${escapeHtml(fmtDate(lic.expires_at))}</span></div>
        <div class="pay-detail"><b>Clave:</b><span><code id="licKeyText">${escapeHtml(maskKey(lic.key))}</code>
          <button class="btn tiny ghost" id="licShow">Mostrar</button>
          <button class="btn tiny ghost" id="licCopy">Copiar</button></span></div>
        <p class="mini-help">Guarda esta clave: sirve para activar tu plan en otro navegador o celular (botón «Ya pagué»).</p>
        <button class="btn tiny ghost" id="licForget">Quitar la licencia de este dispositivo</button>
      </div>`;
  }
  return `
    <div class="pay-manual" id="licBox">
      <h3>Ya pagué / Restaurar con clave</h3>
      <p class="mini-help">Si ya compraste, pega tu clave (empieza con JCVP-) para activar el plan en este dispositivo.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <input type="text" class="text-input" id="licInput" placeholder="JCVP-XXXXX-XXXXX-XXXXX-XXXXX" style="flex:1;min-width:220px;text-transform:uppercase" autocomplete="off" spellcheck="false">
        <button class="btn primary" id="licActivate">Activar</button>
      </div>
      <div class="mini-help" id="licMsg"></div>
    </div>`;
}

/* ---------------- Pago manual (mismos datos públicos que la portada de jcads.net) ---------------- */
const ORDER_KEY = "jcvp.manualOrder";
const BINANCE_ID = "1139472478";
const BINANCE_USER = "Jocia123";
const BINANCE_QR_LINK = "https://app.binance.com/uni-qr/CyLawBhR";
const PAYONEER_ROWS = [
  ["Banco", "Citibank"],
  ["Beneficiario", "JOCIA ALICIO PERALTA FLORENTIN"],
  ["Cuenta", "70580520002584067"],
  ["Tipo de cuenta", "CHECKING"],
  ["Routing / ABA", "031100209"],
  ["SWIFT", "CITIUS33"],
  ["Dirección del banco", "111 Wall Street New York, NY 10043 USA"],
];
const BANK_PY_ROWS = [
  ["Banco", "Banco Familiar"],
  ["Titular", "Jocia Alicio Peralta Florentin"],
  ["CI", "4722677"],
  ["Cuenta (Gs)", "0-11363037"],
  ["Alias", "4722677"],
];
const METHOD_NAMES = { bin: "Binance Pay", pay: "Payoneer (USD)", bank: "Transferencia en Paraguay (Gs)" };

function planInfo(planId, prices) {
  if (planId === "pro") return { name: "Profesional · 1 mes", amount: prices.pro };
  if (planId === "annual") return { name: "Profesional · 12 meses", amount: prices.annual };
  return { name: "Premium · 1 mes", amount: prices.premium };
}

function newOrderCode() {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let r = "";
  const rnd = new Uint32Array(5);
  (window.crypto || {}).getRandomValues?.(rnd);
  for (let i = 0; i < 5; i++) r += abc[(rnd[i] || Math.floor(Math.random() * 1e9)) % abc.length];
  return `VP-${ymd}-${r}`;
}

function readOrder() {
  try { return JSON.parse(localStorage.getItem(ORDER_KEY)) || null; } catch { return null; }
}
function writeOrder(o) {
  try { o ? localStorage.setItem(ORDER_KEY, JSON.stringify(o)) : localStorage.removeItem(ORDER_KEY); } catch { /* ignore */ }
}

function copyRow(label, value) {
  return `<div class="pay-row"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b>
    <button type="button" class="btn tiny ghost" data-copy="${escapeHtml(value)}">Copiar</button></div>`;
}

function methodsHtml(order) {
  const concept = `JC VIDEO PRO ${order.code}`;
  return `
    <div class="pay-tabs" role="tablist">
      <button type="button" class="${order.method === "bin" ? "on" : ""}" data-method="bin">Binance Pay</button>
      <button type="button" class="${order.method === "pay" ? "on" : ""}" data-method="pay">Payoneer (USD)</button>
      <button type="button" class="${order.method === "bank" ? "on" : ""}" data-method="bank">Transferencia PY</button>
    </div>
    <div class="pay-method" data-box="bin" ${order.method === "bin" ? "" : "hidden"}>
      <div class="pay-qr">
        <img src="assets/binance-qr.png" width="150" height="150" alt="QR Binance Pay JC ADS" loading="lazy">
        <div>
          <p class="mini-help">Escaneá con la app de Binance o <a href="${BINANCE_QR_LINK}" target="_blank" rel="noopener">abrí en Binance</a>.</p>
          <p class="mini-help">O pagá con el ID: Binance → Pagar → Enviar → «Binance ID».</p>
        </div>
      </div>
      ${copyRow("Binance ID", BINANCE_ID)}
      <p class="mini-help">Usuario ${BINANCE_USER}. Monto: <b>US$${order.amount.toFixed(2)}</b> (USDT).</p>
    </div>
    <div class="pay-method" data-box="pay" ${order.method === "pay" ? "" : "hidden"}>
      ${PAYONEER_ROWS.map(([l, v]) => copyRow(l, v)).join("")}
      <p class="mini-help">Monto: <b>US$${order.amount.toFixed(2)}</b>.</p>
    </div>
    <div class="pay-method" data-box="bank" ${order.method === "bank" ? "" : "hidden"}>
      ${BANK_PY_ROWS.map(([l, v]) => copyRow(l, v)).join("")}
      <p class="mini-help">Monto: el equivalente a <b>US$${order.amount.toFixed(2)}</b> en guaraníes.</p>
    </div>
    ${copyRow("Concepto / referencia", concept)}`;
}

function checkoutHtml(order, email) {
  return `
    <div class="pay-manual" id="payBox">
      <h3>Pagar ${escapeHtml(order.name)} · US$${order.amount.toFixed(2)}</h3>
      <div class="pay-row pay-code"><span>Tu código de pedido</span><b>${escapeHtml(order.code)}</b>
        <button type="button" class="btn tiny ghost" data-copy="${escapeHtml(order.code)}">Copiar</button></div>
      <p class="mini-help"><b>1.</b> Elegí cómo pagar y copiá los datos:</p>
      ${methodsHtml(order)}
      <p class="mini-help" style="margin-top:10px"><b>2.</b> Escribí tu correo (ahí te llega la clave):</p>
      <input type="email" class="text-input" id="buyerEmail" placeholder="tucorreo@ejemplo.com" value="${escapeHtml(email)}" autocomplete="email">
      <p class="mini-help" style="margin-top:10px"><b>3.</b> Avisanos y adjuntá la captura del pago:</p>
      <button type="button" class="btn primary wide" id="paySent">Ya pagué — enviar comprobante</button>
      <div class="mini-help" id="payMsg"></div>
      <button type="button" class="btn tiny ghost" id="payBack" style="margin-top:6px">Elegir otro plan</button>
    </div>`;
}

export function openPremiumModal(opts = {}) {
  const prices = getPrices();
  const plan = getPlan();
  const reward = rewardActive() ? `Tienes un desbloqueo por anuncio activo: ${rewardMinutesLeft()} min sin marca de agua.` : "";
  let savedEmail = "";
  try { savedEmail = localStorage.getItem(EMAIL_KEY) || ""; } catch { /* ignore */ }

  openModal(`
    <h2>${opts.justPaid ? "¡Listo! Tu plan está activo" : plan === "free" ? "Hazte Premium" : "Tu plan JC VIDEO PRO"}</h2>
    <p class="modal-sub">Pagá con <b>Binance Pay</b>, <b>Payoneer (USD)</b> o <b>transferencia en Paraguay</b>. Después de verificar tu pago te enviamos tu clave de licencia <b>JCVP-…</b> por correo.</p>

    <div class="plan-grid" id="planGrid">
      <div class="plan-card">
        <h3>Gratis</h3>
        <div class="plan-price">US$0 <small>/ siempre</small></div>
        <ul>
          <li>Editor completo</li>
          <li>Exportación hasta 720p · 30 fps</li>
          <li>Marca de agua JC VIDEO PRO</li>
          <li>Con anuncios</li>
        </ul>
      </div>

      <div class="plan-card featured">
        <span class="plan-tag">POPULAR</span>
        <h3>Premium</h3>
        <div class="plan-price">US$${prices.premium.toFixed(2)} <small>/ mes</small></div>
        <ul>
          <li>Sin marca de agua</li>
          <li>Sin anuncios</li>
          <li>1080p y 4K · 60 fps</li>
          <li>Mi marca: tu logo y pantalla final</li>
          <li>Filtros y animaciones PRO</li>
          <li>IA sin límite diario</li>
        </ul>
        ${planButtons("premium", "Elegir Premium · 1 mes", plan)}
      </div>

      <div class="plan-card">
        <h3>Profesional</h3>
        <div class="plan-price">US$${prices.pro.toFixed(2)} <small>/ mes</small></div>
        <ul>
          <li>Todo lo de Premium</li>
          <li>Soporte prioritario por correo</li>
          <li>Anual: US$${prices.annual.toFixed(2)} (12 meses)</li>
        </ul>
        ${planButtons("pro", "Elegir Profesional · 1 mes", plan)}
        ${planButtons("annual", `Elegir 12 meses · US$${prices.annual.toFixed(2)}`, plan)}
      </div>
    </div>

    <div id="checkoutSlot"></div>

    ${licenseBlock()}

    <p class="premium-note">
      <b>Cómo funciona:</b> elegí un plan, pagá con el método que prefieras y tocá «Ya pagué — enviar comprobante»:
      se abre tu correo con el pedido listo; adjuntá la captura del pago y envialo a
      <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>. Cuando verifiquemos el pago te llega tu clave <b>JCVP-…</b>;
      pegala en «🔑 Ya pagué» y el plan se activa. Los planes no se renuevan solos: al vencer vuelves al plan Gratis.
      Si pagas otro período con tu licencia activa, los días se suman a la misma clave.
      ${reward ? `<br>${escapeHtml(reward)}` : ""}
    </p>
  `, { wide: true });

  const modal = $("#modal");
  let order = null;

  const showCheckout = (planId, keepCode = false) => {
    const info = planInfo(planId, getPrices());
    const prev = readOrder();
    const code = keepCode && prev?.plan === planId && prev?.code ? prev.code : newOrderCode();
    order = { plan: planId, name: info.name, amount: info.amount, code, method: prev?.method || "bin", createdAt: Date.now() };
    writeOrder(order);
    let email = savedEmail;
    try { email = localStorage.getItem(EMAIL_KEY) || savedEmail; } catch { /* ignore */ }
    const slot = $("#checkoutSlot");
    if (slot) slot.innerHTML = checkoutHtml(order, email);
    const grid = $("#planGrid");
    if (grid) grid.hidden = true;
    setTimeout(() => $("#payBox")?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  };

  const onClick = async (e) => {
    if (!modal.contains($("#licBox"))) return;
    const planBtn = e.target.closest("[data-plan]");
    if (planBtn) { showCheckout(planBtn.dataset.plan); return; }
    const methodBtn = e.target.closest("[data-method]");
    if (methodBtn && order) {
      order.method = methodBtn.dataset.method;
      writeOrder(order);
      modal.querySelectorAll("[data-method]").forEach((b) => b.classList.toggle("on", b === methodBtn));
      modal.querySelectorAll("[data-box]").forEach((b) => { b.hidden = b.dataset.box !== order.method; });
      return;
    }
    const copyBtn = e.target.closest("[data-copy]");
    if (copyBtn) {
      const text = copyBtn.dataset.copy || "";
      let ok = false;
      try { await navigator.clipboard.writeText(text); ok = true; } catch {
        try {
          const ta = document.createElement("textarea");
          ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
          document.body.appendChild(ta); ta.select(); ok = document.execCommand("copy"); ta.remove();
        } catch { /* ignore */ }
      }
      const old = copyBtn.textContent;
      copyBtn.textContent = ok ? "¡Copiado!" : "Copiá a mano";
      setTimeout(() => { copyBtn.textContent = old; }, 1500);
      return;
    }
    if (e.target.closest("#payBack")) {
      const slot = $("#checkoutSlot");
      if (slot) slot.innerHTML = "";
      const grid = $("#planGrid");
      if (grid) grid.hidden = false;
      order = null;
      return;
    }
    if (e.target.closest("#paySent") && order) {
      const email = ($("#buyerEmail")?.value || "").trim();
      const msg = $("#payMsg");
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) {
        if (msg) { msg.textContent = "Escribe tu correo: ahí te enviamos la clave de licencia."; msg.style.color = "var(--danger)"; }
        $("#buyerEmail")?.focus();
        return;
      }
      try { localStorage.setItem(EMAIL_KEY, email); } catch { /* ignore */ }
      order.email = email;
      order.sentAt = Date.now();
      writeOrder(order);
      const subject = `JC VIDEO PRO — Comprobante ${order.name} — ${order.code}`;
      const body = [
        "Hola JC ADS, ya pagué JC VIDEO PRO.",
        "",
        `Código de pedido: ${order.code}`,
        `Plan: ${order.name}`,
        `Monto: US$${order.amount.toFixed(2)}`,
        `Método: ${METHOD_NAMES[order.method] || order.method}`,
        `Mi correo (para la clave): ${email}`,
        "",
        "Adjunto la captura del comprobante de pago.",
      ].join("\n");
      location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      if (msg) {
        msg.style.color = "";
        msg.innerHTML = `✅ Se abrió tu correo con el pedido <b>${escapeHtml(order.code)}</b>. Adjuntá la captura del pago y envialo.
          Si no se abrió, escribí a <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> con tu código de pedido.
          Cuando verifiquemos el pago te llega tu clave <b>JCVP-…</b> a <b>${escapeHtml(email)}</b>; pegala abajo en «Ya pagué / Restaurar con clave».`;
      }
      return;
    }
    if (e.target.closest("#licActivate")) {
      const msg = $("#licMsg");
      const btn = $("#licActivate");
      if (btn) btn.disabled = true;
      if (msg) { msg.textContent = "Verificando…"; msg.style.color = ""; }
      try {
        const lic = await activateKey($("#licInput")?.value);
        writeOrder(null);
        toast(`Plan ${PLAN_NAMES[lic.plan]} activado.`, "ok");
        closeModal(true);
        openPremiumModal();
      } catch (err) {
        if (msg) { msg.textContent = err.message || "No se pudo verificar."; msg.style.color = "var(--danger)"; }
      } finally {
        if (btn) btn.disabled = false;
      }
      return;
    }
    if (e.target.closest("#licShow")) {
      const node = $("#licKeyText");
      if (node) node.textContent = getLicense()?.key || "";
      return;
    }
    if (e.target.closest("#licCopy")) {
      const key = getLicense()?.key || "";
      try { await navigator.clipboard.writeText(key); toast("Clave copiada.", "ok"); }
      catch { const node = $("#licKeyText"); if (node) node.textContent = key; toast("Copia la clave a mano.", ""); }
      return;
    }
    if (e.target.closest("#licForget")) {
      if (!confirm("¿Quitar la licencia de este dispositivo? Guarda tu clave antes: la necesitarás para volver a activarla.")) return;
      forgetLicense();
      closeModal(true);
      toast("Licencia quitada de este dispositivo. Plan Gratis activo.", "");
    }
  };
  if (activeHandler) modal.removeEventListener("click", activeHandler);
  activeHandler = onClick;
  modal.addEventListener("click", onClick);
  if (opts.plan) showCheckout(opts.plan, true);
  if (opts.focusKey) setTimeout(() => $("#licInput")?.focus(), 60);
}
