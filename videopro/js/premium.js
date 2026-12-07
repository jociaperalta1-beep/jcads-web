/* ============================================================
   JC VIDEO PRO — Planes, pago con Binance Pay y licencia
   ============================================================ */

import { $, on, getPlan, getPrices, escapeHtml } from "./core.js";
import { rewardActive, rewardMinutesLeft, refreshEditorAd } from "./monetization.js";
import {
  getLicense, activateKey, forgetLicense, startCheckout, getPendingOrder, cancelPendingOrder,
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
  on("order", renderOrderStatus);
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
  return `<button class="btn ${planId === "annual" ? "ghost" : "primary"} wide" style="margin-top:8px" data-pay="${planId}">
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

export function openPremiumModal(opts = {}) {
  const prices = getPrices();
  const plan = getPlan();
  const reward = rewardActive() ? `Tienes un desbloqueo por anuncio activo: ${rewardMinutesLeft()} min sin marca de agua.` : "";
  let savedEmail = "";
  try { savedEmail = localStorage.getItem(EMAIL_KEY) || ""; } catch { /* ignore */ }

  openModal(`
    <h2>${opts.justPaid ? "¡Listo! Tu plan está activo" : plan === "free" ? "Hazte Premium" : "Tu plan JC VIDEO PRO"}</h2>
    <p class="modal-sub">Pago seguro con <b>Binance Pay</b> (USDT o la cripto que prefieras). El plan se activa solo, apenas Binance confirma el pago.</p>

    <div class="plan-grid">
      <div class="plan-card">
        <h3>Gratis</h3>
        <div class="plan-price">US$0 <small>/ siempre</small></div>
        <ul>
          <li>Editor completo</li>
          <li>Exportación 720p y 1080p</li>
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
          <li>Exportación hasta 4K</li>
          <li>Filtros y animaciones PRO</li>
          <li>IA sin límite diario</li>
        </ul>
        ${planButtons("premium", "Pagar Premium · 1 mes", plan)}
      </div>

      <div class="plan-card">
        <h3>Profesional</h3>
        <div class="plan-price">US$${prices.pro.toFixed(2)} <small>/ mes</small></div>
        <ul>
          <li>Todo lo de Premium</li>
          <li>Soporte prioritario por correo</li>
          <li>Anual: US$${prices.annual.toFixed(2)} (12 meses)</li>
        </ul>
        ${planButtons("pro", "Pagar Profesional · 1 mes", plan)}
        ${planButtons("annual", `Pagar 12 meses · US$${prices.annual.toFixed(2)}`, plan)}
      </div>
    </div>

    <div class="modal-form" style="margin-top:12px">
      <label for="buyerEmail">Tu correo (opcional, recomendado para recuperar la clave)</label>
      <input type="email" class="text-input" id="buyerEmail" placeholder="tucorreo@ejemplo.com" value="${escapeHtml(savedEmail)}">
    </div>

    <div id="orderStatus" class="honest-note" hidden></div>

    ${licenseBlock()}

    <p class="premium-note">
      <b>Cómo funciona:</b> al pulsar «Pagar» se abre Binance Pay en otra pestaña. Paga allí y vuelve aquí:
      esta ventana detecta el pago y activa tu plan automáticamente, mostrando tu clave de licencia.
      Los planes no se renuevan solos: al vencer vuelves al plan Gratis. Si pagas otro período con tu licencia activa, los días se suman a la misma clave.
      ¿Problemas con un pago? Escribe a <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.
      ${reward ? `<br>${escapeHtml(reward)}` : ""}
    </p>
  `, { wide: true });

  renderOrderStatus();
  const modal = $("#modal");

  const onClick = async (e) => {
    if (!modal.contains($("#licBox"))) return;
    const payBtn = e.target.closest("[data-pay]");
    if (payBtn && !payBtn.disabled) {
      const email = ($("#buyerEmail")?.value || "").trim();
      if (email && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) {
        toast("Revisa el correo (o déjalo vacío).", "err");
        return;
      }
      try { localStorage.setItem(EMAIL_KEY, email); } catch { /* ignore */ }
      // Se abre la pestaña ya (dentro del clic) para que el navegador no la bloquee
      const win = window.open("about:blank", "_blank");
      if (win) {
        try { win.document.write("<p style='font-family:sans-serif;padding:24px'>Abriendo Binance Pay…</p>"); } catch { /* ignore */ }
      }
      modal.querySelectorAll("[data-pay]").forEach((b) => { b.disabled = true; });
      showStatus("Creando la orden de pago… (si el servidor estaba dormido puede tardar hasta 1 minuto)");
      try {
        const order = await startCheckout(payBtn.dataset.pay, email, win);
        renderOrderStatus(order);
        if (!win) toast("Si no se abrió Binance Pay, usa el botón «Abrir Binance Pay».", "", 7000);
      } catch (err) {
        const down = err.status === 502 || err.status === 503;
        showStatus(down
          ? `El pago con Binance Pay no está disponible en este momento. Escríbenos a <a href="mailto:${SUPPORT_EMAIL}?subject=Quiero%20JC%20VIDEO%20PRO%20Premium">${SUPPORT_EMAIL}</a> y te ayudamos a activar tu plan.`
          : `No se pudo crear el pago: ${escapeHtml(err.message || "error")}. Intenta de nuevo en un momento.`, true);
      } finally {
        modal.querySelectorAll("[data-pay]").forEach((b) => { b.disabled = false; });
      }
      return;
    }
    if (e.target.closest("#orderCancel")) {
      cancelPendingOrder();
      renderOrderStatus();
      return;
    }
    if (e.target.closest("#licActivate")) {
      const msg = $("#licMsg");
      const btn = $("#licActivate");
      if (btn) btn.disabled = true;
      if (msg) { msg.textContent = "Verificando…"; msg.style.color = ""; }
      try {
        const lic = await activateKey($("#licInput")?.value);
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
  if (opts.focusKey) setTimeout(() => $("#licInput")?.focus(), 60);
}

function showStatus(html, error = false) {
  const box = $("#orderStatus");
  if (!box) return;
  box.hidden = false;
  box.innerHTML = html;
  box.style.borderColor = error ? "var(--danger)" : "";
}

function renderOrderStatus(order) {
  const box = $("#orderStatus");
  if (!box) return;
  const pending = getPendingOrder();
  if (!order && !pending) { box.hidden = true; return; }
  if (order?.status === "PAGADO") {
    showStatus(`✅ <b>Pago confirmado.</b> Tu plan ya está activo.`);
    return;
  }
  if (order && ["VENCIDO", "FALLIDO", "RECHAZADO", "NO_ENCONTRADA"].includes(order.status)) {
    const why = { VENCIDO: "La orden venció sin pagarse.", FALLIDO: "Binance marcó el pago como fallido.",
                  RECHAZADO: `El monto pagado no coincide con el plan. Escribe a ${SUPPORT_EMAIL} con tu comprobante.`,
                  NO_ENCONTRADA: "No se encontró la orden." }[order.status];
    showStatus(`⚠️ ${escapeHtml(why)} Puedes intentar de nuevo.`, true);
    return;
  }
  const url = order?.checkout_url || order?.universal_url || "";
  showStatus(`
    ⏳ <b>Esperando la confirmación de Binance Pay…</b><br>
    Paga en la pestaña de Binance y vuelve aquí; se activa solo (puede tardar unos segundos).
    <div class="reward-row" style="margin-top:8px">
      ${url ? `<a class="btn tiny primary" href="${escapeHtml(url)}" target="_blank" rel="noopener">Abrir Binance Pay</a>` : ""}
      ${order?.qrcode_link ? `<a class="btn tiny ghost" href="${escapeHtml(order.qrcode_link)}" target="_blank" rel="noopener">Ver código QR</a>` : ""}
      <button class="btn tiny ghost" id="orderCancel">Cancelar espera</button>
    </div>`);
}
