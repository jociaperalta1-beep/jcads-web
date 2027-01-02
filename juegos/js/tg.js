/* JC Juegos · Telegram Mini App (script clásico, se carga ANTES de main.js).
   Fuera de Telegram no hace nada: no carga telegram-web-app.js y window.JCTG queda null.
   Dentro de Telegram: ready/expand, color de fondo, gestos, orientación vertical, márgenes seguros,
   botón Atrás (window.JCTG.back) y código de invitación desde start_param (?startapp=CODIGO → igual que ?ref=CODIGO). */
(function () {
  window.JCTG = null;
  var q = location.hash + "&" + location.search, inTg = false;
  try {
    inTg = /tgWebApp/.test(q) || !!window.TelegramWebviewProxy || !!sessionStorage.getItem("__telegram__initParams") ||
      (window.parent !== window && /(^|\.)telegram\.org|t\.me/i.test(document.referrer));
  } catch (e) { inTg = false; }
  if (!inTg) return;
  window.__jctgInit = function () {
    var W = window.Telegram && window.Telegram.WebApp;
    if (!W) return;
    var v = function (x) { try { return W.isVersionAtLeast(x); } catch (e) { return false; } };
    var call = function (f) { try { f(); } catch (e) { /* versión vieja de Telegram */ } };
    document.documentElement.classList.add("tg");
    var st = document.createElement("style");
    st.textContent = "html.tg #app,html.tg #ui{padding-top:var(--tg-content-safe-area-inset-top,0px);padding-bottom:var(--tg-content-safe-area-inset-bottom,0px)}";
    document.head.appendChild(st);
    // Código de invitación: start_param ("ABC123", "ref_ABC123" o "ref-ABC123") → misma clave que ?ref= (js/earn.js)
    call(function () {
      var sp = (W.initDataUnsafe && W.initDataUnsafe.start_param) || new URLSearchParams(location.search).get("tgWebAppStartParam") || "";
      sp = String(sp).replace(/^(ref|r)[_-]/i, "");
      if (/^[A-Za-z0-9]{5,12}$/.test(sp)) localStorage.setItem("jcg.ref", sp.toUpperCase());
    });
    var meta = document.querySelector('meta[name="theme-color"]'), bg = (meta && meta.content) || "#0b0620";
    call(function () { W.ready(); });
    call(function () { W.expand(); });
    if (v("6.1")) { call(function () { W.setHeaderColor(bg); }); call(function () { W.setBackgroundColor(bg); }); }
    if (v("7.10")) call(function () { W.setBottomBarColor(bg); });
    if (v("7.7")) call(function () { W.disableVerticalSwipes(); });   // deslizar en el juego no cierra la app
    if (v("8.0") && (W.isOrientationLocked === false || W.isOrientationLocked === undefined)) {
      var portrait = function () { return innerHeight >= innerWidth; };
      if (portrait()) call(function () { W.lockOrientation(); });
      else addEventListener("resize", function f() { if (portrait()) { call(function () { W.lockOrientation(); }); removeEventListener("resize", f); } });
    }
    var handler = null, BB = W.BackButton;
    if (BB && v("6.1")) BB.onClick(function () { if (handler) { try { handler(); } catch (e) { /* nada */ } } });
    window.JCTG = {
      app: W,
      /** fn = qué hace Atrás en esta pantalla; null = ocultar (Telegram muestra «Cerrar»). */
      back: function (fn) {
        handler = fn || null;
        if (!BB || !v("6.1")) return;
        call(function () { fn ? BB.show() : BB.hide(); });
      },
    };
  };
  document.write('<script src="https://telegram.org/js/telegram-web-app.js"><\/script><script>window.__jctgInit&&window.__jctgInit()<\/script>');
})();
