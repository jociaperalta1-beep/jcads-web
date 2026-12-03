// site.js - boots the Agentic Web browser runtime for the Ad Desk chat, and runs the
// page's own "⚙ AI model settings" panel.
//
// Key handling: the visitor's LLM provider, model and key live only in this module's
// memory (MemorySettings). They are handed to the runtime with boot() options, never
// written to localStorage, sessionStorage, cookies or the URL, and are sent only to the
// chosen provider's API. Reloading or closing the tab forgets them.
import { App } from "./js/desk-page.js";

/** Settings held in memory only. */
export const MemorySettings = {
  providerName: "",
  router: "",
  model: "",
  key: "",
  get active() {
    return !!(this.key && this.router);
  },
  clear() {
    this.providerName = "";
    this.router = "";
    this.model = "";
    this.key = "";
  },
};

/**
 * Keep the runtime's own BYOK persistence switched off on this page, so a key can never
 * be stored by accident. Only the runtime's "nsweb-byok" items are affected.
 */
export function guardKeyStorage() {
  if (typeof Storage === "undefined" || Storage.prototype.__jcadsGuard) return;
  const setItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function guardedSetItem(name, value) {
    if (String(name).startsWith("nsweb-byok")) return undefined;
    return setItem.call(this, name, value);
  };
  Storage.prototype.__jcadsGuard = true;
  try {
    for (const store of [localStorage, sessionStorage]) {
      for (const name of Object.keys(store)) {
        if (name.startsWith("nsweb-byok")) store.removeItem(name);
      }
    }
  } catch {}
}

const MOUNT_HTML = `
  <div data-ns-slot="header"></div>
  <div class="assistant-panels">
    <div data-ns-slot="chat"></div>
    <div data-ns-slot="agents"></div>
  </div>
  <div data-ns-slot="settings" hidden></div>`;

export class AssistantMount {
  static GREETING = "Hi! I'm the JC ADS Ad Desk. Tell me your budget (or impressions) and your goal, and my Planner, Copywriter and Checker agents will build a policy-safe campaign for you.";
  static NO_KEY = "To chat with the agents, open ⚙ AI model settings and add your own LLM provider key. It stays in this tab's memory only. The Ad Desk above works without a key.";
  static engine = null;
  static providers = [];

  static async start() {
    const status = document.querySelector("#assistant-status");
    const root = document.querySelector("#agent-app");
    const siteBase = new URL("./", import.meta.url).href;
    root.innerHTML = MOUNT_HTML;
    root.classList.remove("ns-composed-app");
    try {
      const runtime = await import("./runtime/index.js");
      const opts = {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      };
      if (MemorySettings.active) {
        opts.byokKey = MemorySettings.key;
        opts.router = MemorySettings.router;
        if (MemorySettings.model) opts.model = MemorySettings.model;
      }
      const booted = await runtime.boot("#agent-app", opts);
      AssistantMount.engine = booted.engine;
      const needsKey = !booted.engine.mockLLM && (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      status.textContent = needsKey
        ? "Chat needs your own LLM key (⚙ AI model settings). The Ad Desk above works without one."
        : `Chat connected to ${MemorySettings.providerName || new URL(MemorySettings.router).host}. Key held in memory only.`;
      AssistantMount.greet(needsKey ? AssistantMount.NO_KEY : AssistantMount.GREETING);
      AssistantMount.connectDesk(needsKey ? null : booted.engine);
      AssistantMount.guardSend(root);
      return booted.engine;
    } catch (error) {
      status.textContent = "The chat could not load. The Ad Desk above still works.";
      console.error("Assistant startup failed", error);
      AssistantMount.connectDesk(null);
      return null;
    }
  }

  static greet(text) {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) first.textContent = text;
  }

  /** Give the page's Copywriter step the visitor's LLM, through the runtime's client. */
  static connectDesk(engine) {
    const badge = document.querySelector("#llm-badge");
    if (!engine || !engine.top?.llm) {
      App.page.llm = null;
      if (badge) { badge.textContent = "No LLM key · template mode"; badge.dataset.on = "false"; }
      return;
    }
    const label = MemorySettings.providerName || new URL(MemorySettings.router).host;
    App.page.llm = {
      label,
      chat: async (messages) => {
        const model = MemorySettings.model || engine.callerModel();
        const result = await engine.top.llm.chat({ model, messages, origin: location.host });
        return result.content || "";
      },
    };
    if (badge) { badge.textContent = `LLM: ${label}`; badge.dataset.on = "true"; }
  }

  /** Without a key, open the page's settings instead of the runtime's key prompt. */
  static guardSend(root) {
    const blocked = () => !MemorySettings.active;
    root.addEventListener("click", (event) => {
      if (blocked() && event.target.closest?.(".ns-send")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        SettingsPanel.open("Add a key to chat with the agents.");
      }
    }, true);
    root.addEventListener("keydown", (event) => {
      if (blocked() && event.key === "Enter" && event.target.id === "ns-input") {
        event.preventDefault();
        event.stopImmediatePropagation();
        SettingsPanel.open("Add a key to chat with the agents.");
      }
    }, true);
  }
}

/** The page's own ⚙ AI model settings dialog. */
export class SettingsPanel {
  static CUSTOM = "Custom (OpenAI-compatible)";

  static async init(providers) {
    SettingsPanel.providers = providers.filter((p) => p.router);
    const select = document.querySelector("#set-provider");
    for (const p of SettingsPanel.providers) select.append(new Option(p.name, p.name));
    select.append(new Option(SettingsPanel.CUSTOM, SettingsPanel.CUSTOM));
    select.addEventListener("change", () => SettingsPanel.fillProvider());
    SettingsPanel.fillProvider();
    for (const btn of document.querySelectorAll("[data-open-settings]")) {
      btn.addEventListener("click", () => SettingsPanel.open());
    }
    document.querySelector("#settings-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (e.submitter?.value === "cancel") {
        document.querySelector("#llm-settings").close();
        return;
      }
      void SettingsPanel.apply();
    });
    document.querySelector("#set-forget").addEventListener("click", () => void SettingsPanel.forget());
  }

  static fillProvider() {
    const name = document.querySelector("#set-provider").value;
    const p = SettingsPanel.providers.find((x) => x.name === name);
    document.querySelector("#set-router").value = p ? p.router : "";
    document.querySelector("#set-model").value = p ? (p.model || "") : "";
    const link = document.querySelector("#set-keylink");
    if (p?.keyUrl) { link.href = p.keyUrl; link.hidden = false; } else { link.hidden = true; }
  }

  static open(message = "") {
    const note = document.querySelector("#set-message");
    note.textContent = message;
    note.hidden = !message;
    document.querySelector("#set-state").textContent = MemorySettings.active
      ? `Active: ${MemorySettings.providerName} · ${MemorySettings.model || "site default model"} (key in memory)`
      : "No key set. The desk runs in template mode.";
    document.querySelector("#llm-settings").showModal();
  }

  static async apply() {
    const router = document.querySelector("#set-router").value.trim().replace(/\/$/, "");
    const key = document.querySelector("#set-key").value.trim();
    const model = document.querySelector("#set-model").value.trim();
    const note = document.querySelector("#set-message");
    let url;
    try { url = new URL(router); } catch { url = null; }
    if (!url || !/^https?:$/.test(url.protocol) || (url.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) {
      note.textContent = "Enter the provider's https API base URL, such as https://api.openai.com/v1.";
      note.hidden = false;
      return;
    }
    if (!key) {
      note.textContent = "Paste your API key.";
      note.hidden = false;
      return;
    }
    MemorySettings.providerName = document.querySelector("#set-provider").value === SettingsPanel.CUSTOM ? url.host : document.querySelector("#set-provider").value;
    MemorySettings.router = router;
    MemorySettings.model = model;
    MemorySettings.key = key;
    // Clear the visible field; the key now lives only in MemorySettings.
    document.querySelector("#set-key").value = "";
    document.querySelector("#llm-settings").close();
    await AssistantMount.start();
  }

  static async forget() {
    MemorySettings.clear();
    document.querySelector("#set-key").value = "";
    document.querySelector("#llm-settings").close();
    await AssistantMount.start();
  }
}

if (typeof window !== "undefined") {
  guardKeyStorage();
  let providers = [];
  try {
    ({ API_KEY_PROVIDERS: providers } = await import("./runtime/ui.js"));
  } catch (error) {
    console.error("Provider list unavailable", error);
  }
  await SettingsPanel.init(providers || []);
  await AssistantMount.start();
  window.__deskSettings = { MemorySettings, SettingsPanel, AssistantMount };
}
