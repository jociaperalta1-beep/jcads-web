// desk-page.js - the Ad Desk on the page: Planner, Copywriter and Checker steps.
//
// The page's own buttons and the website_* tools (site-actions.js) call the same
// methods on App.page, so a visitor and the agents follow one set of rules.
// Business rules live in desk-core.js; this file only keeps state and renders it.
import {
  DeskData,
  checkAdPolicy,
  deskFacts,
  planCampaign,
  quoteWithApi,
  templateCopy,
} from "./desk-core.js";

const $ = (id) => document.getElementById(id);

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

/**
 * The page object. One instance, created at startup, shared by the page and the agents.
 */
export class DeskPage {
  constructor() {
    this.version = 0;
    this.plan = null;
    this.copy = null;
    this.check = null;
    this.extraText = "";
    // Set by site.js when the visitor has applied an LLM key: {chat(messages) -> text, label}.
    this.llm = null;
    this.useLiveQuote = true;
  }

  /** Bind the page's own buttons and forms to the same methods the agents call. */
  bind() {
    $("planner-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      void this.runPlanner(this.readPlannerForm());
    });
    for (const radio of document.querySelectorAll('input[name="mode"]')) {
      radio.addEventListener("change", () => this.syncModeLabel());
    }
    $("copy-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      void this.runCopywriter({ business: $("copy-business").value, tone: $("copy-tone").value });
    });
    $("check-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      this.runChecker({ extraText: $("check-extra").value });
    });
    $("run-all")?.addEventListener("click", () => void this.runAll());
    this.syncModeLabel();
    this.renderAll();
  }

  syncModeLabel() {
    const mode = document.querySelector('input[name="mode"]:checked')?.value || "budget";
    $("amount-label").textContent = mode === "budget" ? "Budget (USD)" : "Impressions";
    $("plan-amount").setAttribute("step", mode === "budget" ? "0.01" : "1");
    $("plan-amount").setAttribute("min", mode === "budget" ? "3.43" : "1000");
  }

  readPlannerForm() {
    return {
      mode: document.querySelector('input[name="mode"]:checked')?.value || "budget",
      amount: Number($("plan-amount").value),
      goal: $("plan-goal").value,
    };
  }

  /** Plain JSON copy of what the desk shows. */
  getState() {
    return JSON.parse(JSON.stringify({
      version: this.version,
      plan: this.plan,
      copy: this.copy,
      check: this.check,
      llmActive: !!this.llm,
      startCampaignUrl: DeskData.startUrl,
      facts: deskFacts(),
    }));
  }

  /**
   * Planner step. Validates, prices (optionally confirming with the live API) and renders.
   *
   * :param input: {mode, amount, goal}.
   * :return: The plan, or {ok: false, reason, field}.
   */
  async runPlanner(input) {
    this.setAgentStatus("planner", "working");
    const plan = planCampaign(input);
    if (!plan.ok) {
      this.setAgentStatus("planner", "error");
      this.showError("planner-error", plan.reason);
      return plan;
    }
    this.showError("planner-error", "");
    if (this.useLiveQuote) {
      const live = await quoteWithApi(plan.recommended.impressions);
      if (live.ok && live.source.startsWith("live")) {
        plan.recommended = { ...plan.recommended, priceUsd: live.priceUsd, priceText: live.priceText };
      }
      plan.priceSource = live.source;
    }
    // Keep the form in step when an agent ran the Planner.
    const modeRadio = document.querySelector(`input[name="mode"][value="${plan.mode}"]`);
    if (modeRadio) modeRadio.checked = true;
    this.syncModeLabel();
    $("plan-amount").value = String(plan.amount);
    $("plan-goal").value = plan.goal;
    this.plan = plan;
    this.copy = null;
    this.check = null;
    this.version += 1;
    this.setAgentStatus("planner", "done");
    this.renderAll();
    return plan;
  }

  /**
   * Copywriter step. Uses the visitor's LLM when one is set, else the templates.
   *
   * :param input: {business?, tone?, texts?, headline?}. texts/headline let an agent
   *   hand over copy it already wrote.
   * :return: The copy.
   */
  async runCopywriter(input = {}) {
    if (!this.plan) {
      return { ok: false, reason: "Run the Planner first, so the copy matches the goal." };
    }
    this.setAgentStatus("copywriter", "working");
    const goal = this.plan.goal || "more customers";
    let copy = templateCopy({ goal, business: input.business });
    if (Array.isArray(input.texts) && input.texts.length) {
      copy = {
        ...copy,
        texts: input.texts.slice(0, 3).map((t) => String(t).slice(0, 120)),
        headline: String(input.headline || copy.headline).slice(0, 60),
        source: "written by the assistant",
      };
    } else if (this.llm) {
      try {
        copy = { ...copy, ...(await this.llmCopy(goal, copy.business, input.tone)) };
      } catch (error) {
        console.warn("LLM copy failed, using templates", error);
        copy = { ...copy, source: `template (LLM failed: ${String(error.message || error).slice(0, 80)})` };
      }
    }
    if (input.business !== undefined) $("copy-business").value = input.business || "";
    this.copy = copy;
    this.check = null;
    this.version += 1;
    this.setAgentStatus("copywriter", "done");
    this.renderAll();
    return copy;
  }

  async llmCopy(goal, business, tone) {
    const prompt = [
      { role: "system", content: "You write short display-ad copy for small businesses on the JC ADS ad network. Reply with JSON only: {\"texts\":[three strings, each at most 90 characters],\"headline\":\"at most 40 characters\"}. Never promise income, money, results, clicks or sales. Never use third-party brand names. No prohibited content." },
      { role: "user", content: `Goal: ${goal}\nBusiness: ${business}\nTone: ${tone || "friendly"}` },
    ];
    const text = await this.llm.chat(prompt);
    const match = String(text).match(/\{[\s\S]*\}/);
    const data = JSON.parse(match ? match[0] : text);
    if (!Array.isArray(data.texts) || data.texts.length < 3) throw new Error("LLM reply had no three texts");
    return {
      texts: data.texts.slice(0, 3).map((t) => String(t).slice(0, 120)),
      headline: String(data.headline || "").slice(0, 60),
      source: `LLM (${this.llm.label})`,
    };
  }

  /**
   * Checker step. Reviews the copy plus an optional extra line.
   *
   * :param input: {extraText?}.
   * :return: The policy review.
   */
  runChecker(input = {}) {
    if (!this.copy) {
      return { ok: false, reason: "Run the Copywriter first, so there is copy to check." };
    }
    this.setAgentStatus("checker", "working");
    const extra = String(input.extraText || "").trim().slice(0, 300);
    if (input.extraText !== undefined) $("check-extra").value = extra;
    const texts = [...this.copy.texts, ...(extra ? [extra] : [])];
    const check = checkAdPolicy({ texts, headline: this.copy.headline });
    this.check = check;
    this.version += 1;
    this.setAgentStatus("checker", "done");
    this.renderAll();
    return check;
  }

  /**
   * The page's "Run all three agents" button, and the write action fill_campaign_desk.
   *
   * :param input: Optional {mode, amount, goal, business, texts, headline, extraText}.
   * :return: The desk state.
   */
  async runAll(input) {
    const plan = await this.runPlanner(input && input.amount ? input : this.readPlannerForm());
    if (!plan.ok) return plan;
    await this.runCopywriter({
      business: input?.business ?? $("copy-business").value,
      tone: $("copy-tone").value,
      texts: input?.texts,
      headline: input?.headline,
    });
    this.runChecker({ extraText: input?.extraText ?? $("check-extra").value });
    return { ok: true, ...this.getState() };
  }

  setAgentStatus(agent, status) {
    const node = $(`status-${agent}`);
    if (!node) return;
    const label = { idle: "Waiting", working: "Working…", done: "Done", error: "Needs input" }[status] || status;
    node.textContent = label;
    node.dataset.state = status;
  }

  showError(id, message) {
    const node = $(id);
    if (node) {
      node.textContent = message;
      node.hidden = !message;
    }
  }

  renderAll() {
    this.renderPlan();
    this.renderCopy();
    this.renderCheck();
    this.renderFinal();
  }

  renderPlan() {
    const out = $("planner-out");
    if (!out) return;
    out.replaceChildren();
    if (!this.plan) {
      out.append(el("p", { class: "muted", text: "Enter a budget or an impression count and a goal, then run the Planner." }));
      return;
    }
    const p = this.plan;
    out.append(
      el("div", { class: "rec" },
        el("div", { class: "rec-label", text: "Recommended" }),
        el("div", { class: "rec-main", text: p.recommended.label }),
        el("div", { class: "rec-price", text: p.recommended.priceText }),
        el("div", { class: "rec-meta", text: `CPM US$ ${p.recommended.cpmUsd.toFixed(2)}${p.recommended.discountPct ? ` · ${p.recommended.discountPct}% off` : ""}` }),
      ),
      el("p", { class: "summary", text: p.summary }),
    );
    const table = el("table", { class: "options" },
      el("thead", {}, el("tr", {}, el("th", { text: "Option" }), el("th", { text: "Price" }), el("th", { text: "Why" }))),
      el("tbody", {}, p.options.map((o) => el("tr", {},
        el("td", { text: o.label }), el("td", { text: o.priceText }), el("td", { text: o.why })))),
    );
    out.append(table,
      el("p", { class: "advice", text: `Tip for your goal (${p.goalKind}): ${p.advice}` }),
      el("p", { class: "fine", text: `${p.disclaimer} Price source: ${p.priceSource}.` }));
  }

  renderCopy() {
    const out = $("copy-out");
    if (!out) return;
    out.replaceChildren();
    $("copy-run").disabled = !this.plan;
    if (!this.copy) {
      out.append(el("p", { class: "muted", text: this.plan ? "Ready. Run the Copywriter to draft three ads and a banner headline." : "Waiting for the Planner." }));
      return;
    }
    const c = this.copy;
    out.append(
      el("div", { class: "banner-preview", "aria-label": "Banner preview" },
        el("span", { class: "banner-tag", text: "Ad" }),
        el("strong", { class: "banner-headline", text: c.headline }),
        el("span", { class: "banner-cta", text: "Learn more" })),
      el("ol", { class: "copy-list" }, c.texts.map((t) => el("li", { text: t }))),
      el("p", { class: "fine", text: `Written by: ${c.source}.` }),
    );
  }

  renderCheck() {
    const out = $("check-out");
    if (!out) return;
    out.replaceChildren();
    $("check-run").disabled = !this.copy;
    if (!this.check) {
      out.append(el("p", { class: "muted", text: this.copy ? "Ready. Add your own line if you like, then run the Checker." : "Waiting for the Copywriter." }));
      return;
    }
    const k = this.check;
    out.append(el("p", { class: "summary", text: `Policy review: ${k.summary}` }));
    const rows = [...k.results.map((r, i) => ({ r, label: `Ad ${i + 1}` })), ...(k.headline ? [{ r: k.headline, label: "Headline" }] : [])];
    const list = el("ul", { class: "check-list" });
    for (const { r, label } of rows) {
      const item = el("li", { class: `check-item ${r.status}` },
        el("div", { class: "check-head" },
          el("span", { class: `chip ${r.status}`, text: r.status === "pass" ? "Pass" : r.status === "fixed" ? "Fixed" : "Blocked" }),
          el("span", { class: "check-label", text: label }),
          el("span", { class: "check-text", text: r.text })));
      if (r.issues.length) {
        item.append(el("ul", { class: "issues" }, r.issues.map((i) => el("li", { text: `${i.rule}: “${i.match}” — ${i.action}` }))));
      }
      if (r.status === "fixed") item.append(el("div", { class: "fixed-text" }, el("span", { text: "Fixed: " }), el("strong", { text: r.fixedText })));
      list.append(item);
    }
    out.append(list);
  }

  renderFinal() {
    const out = $("final-out");
    if (!out) return;
    out.replaceChildren();
    const ready = this.plan && this.copy && this.check;
    $("final").dataset.ready = ready ? "true" : "false";
    if (!ready) {
      out.append(el("p", { class: "muted", text: "Run the three agents to get a campaign brief." }));
      return;
    }
    out.append(
      el("dl", { class: "brief" },
        el("dt", { text: "Plan" }), el("dd", { text: `${this.plan.recommended.label} · ${this.plan.recommended.priceText}` }),
        el("dt", { text: "Goal" }), el("dd", { text: this.plan.goal || "—" }),
        el("dt", { text: "Headline" }), el("dd", { text: this.check.headline?.fixedText || this.copy.headline }),
        el("dt", { text: "Approved ads" }), el("dd", {}, el("ol", {}, this.check.approvedTexts.map((t) => el("li", { text: t })))),
      ),
    );
  }
}

/** The page's single App object, imported by site.js and site-actions.js. */
export class App {
  static page = typeof document !== "undefined" && document.getElementById ? new DeskPage() : null;
}

if (typeof window !== "undefined" && App.page) {
  App.page.bind();
  window.__deskPage = App.page;
}
