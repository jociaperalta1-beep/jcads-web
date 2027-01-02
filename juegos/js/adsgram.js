/* JC Juegos — anuncios Adsgram (Telegram Mini Apps). SOLO dentro de Telegram (window.JCTG de tg.js).
   Fuera de Telegram no hace nada: no carga el SDK ni cambia la web.

   Reglas (no cambiar sin revisar políticas):
   - Formato Interstitial (se puede saltar). NUNCA da monedas, gemas ni nada por mirarlo.
   - Solo en pausas naturales: NEON NOVA pantalla de resultado (entre niveles / fin de partida);
     BLOCK BARONS resultado del minijuego. Nunca durante la partida, encuestas, billetera, gemas ni compras.
   - Tope de frecuencia: máx. 1 cada 3 minutos (compartido entre los dos juegos) y nada el primer minuto.
   - Respeta me.ads / state.ads (false tras compra aprobada o pack «Sin anuncios»).
   - Adsterra sigue igual (js/ads-config.js). enabled:false apaga Adsgram.
   Bloques (partner.adsgram.ai, cuenta jcjuegos): BLOCK BARONS int-69631 · NEON NOVA int-69630. */
export const ADSGRAM = {
  enabled: true,
  blocks: { "block-barons": "int-69631", "neon-nova": "int-69630" },
  minGapMs: 3 * 60 * 1000,
  firstDelayMs: 60 * 1000,
  sdk: "https://sad.adsgram.ai/js/sad.min.js",
};
const LAST = "jcg.agLast";
const T0 = Date.now();
let loading = null, busy = false;

function debugOn() { try { return /(^|[?&#])agdebug=1/.test(location.search + location.hash) || localStorage.getItem("jcg.agdebug") === "1"; } catch { return false; } }
function loadSdk() {
  if (window.Adsgram) return Promise.resolve(window.Adsgram);
  if (loading) return loading;
  loading = new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = ADSGRAM.sdk; s.async = true;
    s.onload = () => (window.Adsgram ? ok(window.Adsgram) : no(new Error("no sdk")));
    s.onerror = () => { loading = null; no(new Error("sdk load")); };
    document.head.appendChild(s);
  });
  return loading;
}
function lastShown() { try { return +localStorage.getItem(LAST) || 0; } catch { return 0; } }

/** ¿Se puede mostrar ahora? (Telegram + ads permitidos + tope de frecuencia) */
export function agReady(game, adsAllowed) {
  if (!ADSGRAM.enabled || !window.JCTG || !adsAllowed || busy) return false;
  if (!ADSGRAM.blocks[game]) return false;
  const now = Date.now();
  if (!debugOn() && now - T0 < ADSGRAM.firstDelayMs) return false;
  return now - lastShown() >= ADSGRAM.minGapMs;
}

/**
 * Muestra un interstitial en una pausa natural. Nunca da premio.
 * opts.still(): true si el jugador sigue en la pantalla de pausa (si no, no se muestra).
 * opts.pause(true|false): silenciar/reanudar el audio del juego.
 * Devuelve true si se mostró.
 */
export async function agInterstitial(game, adsAllowed, opts = {}) {
  if (!agReady(game, adsAllowed)) return false;
  busy = true;
  try {
    const A = await loadSdk();
    if (opts.still && !opts.still()) return false;
    const debug = debugOn();
    const ctl = A.init({ blockId: ADSGRAM.blocks[game], debug, debugBannerType: "FullscreenMedia" });
    // sin alertas por defecto del SDK (no hay anuncio / demasiados seguidos): simplemente no se muestra nada
    ["onBannerNotFound", "onNonStopShow", "onTooLongSession"].forEach((ev) => { try { ctl.addEventListener(ev, () => {}); } catch { /* nada */ } });
    try { localStorage.setItem(LAST, String(Date.now())); } catch { /* nada */ }
    if (opts.pause) opts.pause(true);
    try { await ctl.show(); } catch { /* error o sin anuncio: seguir normal */ }
    finally { if (opts.pause) opts.pause(false); }
    return true;
  } catch { return false; }
  finally { busy = false; }
}
