// desk-core.js - the JC ADS Ad Desk's business rules, with no DOM.
//
// The page (desk-page.js), the page's site actions (site-actions.js) and the actions
// shared with other agent sites (bridge/bridge-actions.js) all call these functions,
// so a visitor, this site's agents and a partner site's agents get the same answers.
// Everything here is deterministic and works without an LLM key.

/**
 * Public price list and links. Prices are the published JC ADS self-serve rates.
 */
export const DeskData = Object.freeze({
  brand: "JC ADS",
  site: "https://jcads.net",
  startUrl: "https://jcads.net/entrar",
  currency: "USD",
  cpmUsd: 3.43,
  packages: Object.freeze([1000, 2000, 3000, 10000, 20000, 30000, 50000, 100000]),
  minImpressions: 1000,
  maxImpressions: 100000000,
  discountAboveImpressions: 50000,
  discountPct: 10,
  liveQuoteUrl: "https://jcads.onrender.com/pricing/quote",
  notes: Object.freeze([
    "Prices are prepaid per impression (CPM model).",
    "Orders of more than 50,000 impressions get 10% off the CPM.",
    "Custom amounts: any whole number of impressions from 1,000.",
    "Campaigns are created, paid for and approved on jcads.net, not in this chat.",
    "No results, clicks, sales or income are guaranteed.",
  ]),
});

/**
 * Round half up to the cent, the same way the JC ADS backend does.
 *
 * :param value: An amount in USD.
 * :return: The amount rounded to two decimals.
 */
export function roundCents(value) {
  return Math.floor(value * 100 + 0.5 + 1e-9) / 100;
}

/**
 * Format an amount as the page shows it, such as "US$ 34.30".
 *
 * :param value: An amount in USD.
 * :return: The formatted amount.
 */
export function formatUsd(value) {
  return `US$ ${roundCents(value).toFixed(2)}`;
}

/**
 * Format an impression count with thousands separators, such as "10,000".
 *
 * :param n: The count.
 * :return: The formatted count.
 */
export function formatCount(n) {
  return Math.round(n).toLocaleString("en-US");
}

/**
 * The effective CPM and discount for an impression count.
 *
 * :param impressions: Whole impressions.
 * :return: {cpm, discountPct}.
 */
export function cpmFor(impressions) {
  const discounted = impressions > DeskData.discountAboveImpressions;
  const pct = discounted ? DeskData.discountPct : 0;
  return {
    cpm: Math.round(DeskData.cpmUsd * (1 - pct / 100) * 1e6) / 1e6,
    discountPct: pct,
  };
}

/**
 * Price one order of impressions with the local price table.
 *
 * :param impressions: Whole impressions, at least the minimum.
 * :return: A quote, or {ok: false, reason} when the amount is refused.
 */
export function quoteImpressions(impressions) {
  const n = Number(impressions);
  if (!Number.isInteger(n)) {
    return { ok: false, reason: "Impressions must be a whole number.", field: "impressions" };
  }
  if (n < DeskData.minImpressions) {
    return { ok: false, reason: `The minimum order is ${formatCount(DeskData.minImpressions)} impressions.`, field: "impressions" };
  }
  if (n > DeskData.maxImpressions) {
    return { ok: false, reason: `The largest self-serve order is ${formatCount(DeskData.maxImpressions)} impressions.`, field: "impressions" };
  }
  const { cpm, discountPct } = cpmFor(n);
  const price = roundCents((n * cpm) / 1000);
  const isPackage = DeskData.packages.includes(n);
  return {
    ok: true,
    kind: isPackage ? "package" : "custom",
    packageId: isPackage ? `P${n / 1000}K` : null,
    impressions: n,
    impressionsText: formatCount(n),
    priceUsd: price,
    priceText: formatUsd(price),
    cpmUsd: Math.round(cpm * 10000) / 10000,
    discountPct,
    source: "published price table",
  };
}

/**
 * The most impressions a budget buys, with the discount applied where it counts.
 *
 * :param budget: Budget in USD.
 * :return: Whole impressions (0 when the budget is below the minimum order).
 */
export function maxImpressionsForBudget(budget) {
  let best = 0;
  // Try the discounted CPM first: above the threshold it buys more.
  for (const cpm of [cpmFor(DeskData.discountAboveImpressions + 1).cpm, DeskData.cpmUsd]) {
    let n = Math.floor((budget * 1000) / cpm + 1e-9);
    n = Math.min(n, DeskData.maxImpressions);
    while (n > 0 && quoteImpressions(n).ok && quoteImpressions(n).priceUsd > budget) {
      n -= 1;
    }
    // Cent rounding can let a few more impressions fit the same price.
    while (n + 1 <= DeskData.maxImpressions && quoteImpressions(n + 1).ok
      && quoteImpressions(n + 1).priceUsd <= budget && cpmFor(n + 1).cpm === cpm) {
      n += 1;
    }
    const q = quoteImpressions(n);
    if (q.ok && cpmFor(n).cpm === cpm && n > best) {
      best = n;
    }
  }
  return best;
}

const GOAL_KINDS = [
  { kind: "visits", words: ["customer", "client", "visit", "foot traffic", "store", "shop", "walk-in", "local", "bakery", "restaurant", "cafe", "café"] },
  { kind: "sales", words: ["sale", "sell", "order", "buy", "purchase", "revenue", "online store", "checkout", "ecommerce", "e-commerce"] },
  { kind: "leads", words: ["lead", "signup", "sign-up", "sign up", "register", "booking", "book", "appointment", "subscriber", "newsletter", "contact"] },
  { kind: "awareness", words: ["awareness", "brand", "known", "visibility", "launch", "reach", "audience", "followers"] },
];

/**
 * Sort a free-text goal into one kind, used for copy angles and advice.
 *
 * :param goal: The advertiser's goal in their words.
 * :return: "visits", "sales", "leads" or "awareness".
 */
export function classifyGoal(goal) {
  const text = String(goal || "").toLowerCase();
  let best = { kind: "awareness", score: 0 };
  for (const entry of GOAL_KINDS) {
    let score = 0;
    for (const word of entry.words) {
      if (text.includes(word)) score += 1;
    }
    if (score > best.score) best = { kind: entry.kind, score };
  }
  return best.kind;
}

const GOAL_ADVICE = {
  visits: "Point the ad to a page with your address, opening hours and a reason to visit this week.",
  sales: "Send clicks straight to the product page, not the home page, and keep the offer in the headline.",
  leads: "Use a landing page with one short form and say exactly what people get when they sign up.",
  awareness: "Use a clear logo and one memorable line; awareness campaigns work best with steady frequency.",
};

/**
 * The Planner agent's deterministic plan: pick a package (and a custom option) for a
 * budget in USD or a number of impressions.
 *
 * :param input: {mode: "budget"|"impressions", amount, goal}.
 * :return: A plan with the recommendation and alternatives, or {ok: false, reason}.
 */
export function planCampaign(input) {
  const mode = input?.mode === "impressions" ? "impressions" : "budget";
  const amount = Number(input?.amount);
  const goal = String(input?.goal || "").trim().slice(0, 240);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, reason: mode === "budget" ? "Enter a budget in USD greater than 0." : "Enter how many impressions you want.", field: "amount" };
  }
  const goalKind = classifyGoal(goal);
  const options = [];
  let recommended = null;
  let summary = "";
  if (mode === "budget") {
    const budget = roundCents(amount);
    const minQuote = quoteImpressions(DeskData.minImpressions);
    if (budget < minQuote.priceUsd) {
      return { ok: false, reason: `The smallest order is ${minQuote.impressionsText} impressions for ${minQuote.priceText}. Raise the budget to at least that.`, field: "amount" };
    }
    const fitting = DeskData.packages.filter((p) => quoteImpressions(p).priceUsd <= budget);
    const bestPackage = quoteImpressions(fitting[fitting.length - 1]);
    const nextUp = DeskData.packages.find((p) => quoteImpressions(p).priceUsd > budget);
    const fullBudget = quoteImpressions(maxImpressionsForBudget(budget));
    recommended = { ...bestPackage, label: `Package ${bestPackage.impressionsText} impressions`, leftoverUsd: roundCents(budget - bestPackage.priceUsd) };
    options.push({ ...recommended, why: "Largest standard package that fits the budget." });
    if (fullBudget.ok && fullBudget.impressions !== bestPackage.impressions) {
      options.push({ ...fullBudget, label: `Custom ${fullBudget.impressionsText} impressions`, leftoverUsd: roundCents(budget - fullBudget.priceUsd), why: "Uses the whole budget as a custom amount." });
    }
    if (nextUp) {
      const up = quoteImpressions(nextUp);
      options.push({ ...up, label: `Package ${up.impressionsText} impressions`, extraUsd: roundCents(up.priceUsd - budget), why: "Next package up, if you can stretch the budget." });
    }
    summary = `With ${formatUsd(budget)} the best-fit package is ${bestPackage.impressionsText} impressions for ${bestPackage.priceText}`
      + (recommended.leftoverUsd > 0 ? ` (${formatUsd(recommended.leftoverUsd)} left over)` : "")
      + (fullBudget.ok && fullBudget.impressions !== bestPackage.impressions ? `, or a custom ${fullBudget.impressionsText} impressions uses the full budget.` : ".");
  } else {
    const n = Math.round(amount);
    const q = quoteImpressions(n);
    if (!q.ok) return q;
    recommended = { ...q, label: q.kind === "package" ? `Package ${q.impressionsText} impressions` : `Custom ${q.impressionsText} impressions` };
    options.push({ ...recommended, why: q.kind === "package" ? "Exact standard package." : "Custom amount at the published CPM." });
    if (q.kind === "custom") {
      const below = [...DeskData.packages].reverse().find((p) => p < n);
      const above = DeskData.packages.find((p) => p > n);
      for (const p of [below, above]) {
        if (p) {
          const pq = quoteImpressions(p);
          options.push({ ...pq, label: `Package ${pq.impressionsText} impressions`, why: p < n ? "Nearest smaller package." : "Nearest larger package." });
        }
      }
    }
    summary = `${q.impressionsText} impressions cost ${q.priceText}${q.discountPct ? ` (includes ${q.discountPct}% volume discount)` : ""}.`;
  }
  return {
    ok: true,
    mode,
    amount: mode === "budget" ? roundCents(amount) : Math.round(amount),
    goal,
    goalKind,
    recommended,
    options,
    summary,
    advice: GOAL_ADVICE[goalKind],
    disclaimer: "Impressions are ad views, not guaranteed clicks or sales.",
    priceSource: "published price table",
    startUrl: DeskData.startUrl,
  };
}

/**
 * Pull a short business noun out of a goal, such as "bakery" from
 * "more customers for my bakery".
 *
 * :param goal: The goal text.
 * :param business: An explicit business name or type, which wins when given.
 * :return: The noun phrase, or "business".
 */
export function businessFromGoal(goal, business) {
  const explicit = String(business || "").trim();
  if (explicit) return explicit.slice(0, 40);
  const text = String(goal || "").toLowerCase();
  const m = text.match(/\b(?:for|to|at)\s+(?:my|our|the|a)\s+([a-z0-9 '&-]{2,40}?)(?:[.,!?]|\s+(?:in|on|near|this|with|and|so|to)\b|$)/);
  if (m) return m[1].trim();
  const m2 = text.match(/\b(?:my|our)\s+([a-z0-9 '&-]{2,30}?)(?:[.,!?]|\s|$)/);
  if (m2) return m2[1].trim();
  return "business";
}

function titleCase(s) {
  return s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

const ANGLES = {
  visits: [
    "Fresh from your local {biz}: stop by this week and taste the difference.",
    "New in the neighborhood? Discover why people keep coming back to our {biz}.",
    "Your next favorite {biz} is closer than you think. Visit us today.",
  ],
  sales: [
    "Shop our {biz} online: quality picks, simple checkout, fast replies.",
    "Find something you'll love at our {biz}. Browse the new arrivals today.",
    "Made with care, ready for you. Order from our {biz} in a few clicks.",
  ],
  leads: [
    "Have a question? Our {biz} team answers fast. Get in touch today.",
    "Book your spot with our {biz} in under a minute. Spaces fill up.",
    "Join our {biz} list for news, tips and first access to new offers.",
  ],
  awareness: [
    "Meet the {biz} people are talking about. See what we do.",
    "Small team, big care: get to know our {biz}.",
    "Good things start local. Say hello to our {biz}.",
  ],
};

const HEADLINES = {
  visits: "Your neighborhood {Biz}, made fresh",
  sales: "{Biz} picks worth a closer look",
  leads: "Talk to our {Biz} team today",
  awareness: "Say hello to our {Biz}",
};

/**
 * The Copywriter agent's non-LLM fallback: three short ad texts and a banner headline
 * from templates, so the desk works without a key.
 *
 * :param input: {goal, business, tone}.
 * :return: {ok, texts[3], headline, source}.
 */
export function templateCopy(input) {
  const goal = String(input?.goal || "");
  const biz = businessFromGoal(goal, input?.business);
  const kind = classifyGoal(goal);
  const fill = (t) => t.replaceAll("{biz}", biz).replaceAll("{Biz}", titleCase(biz));
  const texts = ANGLES[kind].map(fill).map((t) => t.slice(0, 90));
  const headline = fill(HEADLINES[kind]).slice(0, 40);
  return {
    ok: true,
    business: biz,
    goalKind: kind,
    texts,
    headline,
    limits: { textMaxChars: 90, headlineMaxChars: 40 },
    source: "template (no LLM)",
  };
}

// Policy rules for the Checker agent. Each rule has a pattern, a category, a severity
// ("fix": rewrite and continue, "block": cannot run as written) and a safe replacement.
const MONEY_RULES = [
  { re: /\b(?:guaranteed|promised|sure|certain)\s+to\s+(?:double|triple|multiply|boost|increase|grow|10x)\s+(?:your|my|the)?\s*(?:money|income|sales|revenue|profits?|customers|clients|business)\b/gi, fix: "made to help your business grow" },
  { re: /\b(?:guaranteed?|100%\s*guaranteed?)\s+(?:income|profits?|returns?|earnings?|money|results?|sales|customers|clients)\b/gi, fix: "" },
  { re: /\b(?:double|triple|10x|multiply)\s+(?:your|my|the)?\s*(?:money|income|sales|revenue|profits?|investment|customers)\b/gi, fix: "reach more people" },
  { re: /\b(?:earn|make|win)\s+(?:\$|us\$|usd\s*)?\d[\d,.]*\s*(?:k|usd|dollars)?(?:\s*(?:a|per|\/)\s*(?:day|week|month|hour))?/gi, fix: "discover more" },
  { re: /\b(?:make|earn)\s+(?:easy|quick|fast|real|extra)?\s*money\b/gi, fix: "discover more" },
  { re: /\b(?:get rich|passive income|financial freedom|risk[- ]free (?:returns?|income|profit)|no risk)\b/gi, fix: "" },
  { re: /\$\s?\d[\d,.]*\s*(?:a|per|\/)\s*(?:day|week|month)\b/gi, fix: "" },
  { re: /\bguaranteed\b/gi, fix: "" },
];

const TRADEMARKS = [
  "Google", "YouTube", "Facebook", "Meta", "Instagram", "WhatsApp", "TikTok", "Twitter", "Snapchat", "LinkedIn",
  "Amazon", "Apple", "iPhone", "Microsoft", "Netflix", "Spotify", "Samsung", "Coca-Cola", "Coke", "Pepsi",
  "Nike", "Adidas", "Starbucks", "McDonald's", "McDonalds", "Uber", "Airbnb", "PayPal", "Visa", "Mastercard",
  "Disney", "Marvel", "Rolex", "Gucci", "Louis Vuitton", "Tesla", "OpenAI", "ChatGPT", "Shopify", "Walmart",
];

const PROHIBITED = [
  { cat: "gambling", re: /\b(?:casino|betting|bets?|sportsbook|poker|slots?|lottery|jackpot)\b/gi },
  { cat: "adult content", re: /\b(?:porn|xxx|adult (?:content|dating)|escort|nude)\b/gi },
  { cat: "weapons", re: /\b(?:guns?|firearms?|ammo|ammunition|explosives?)\b/gi },
  { cat: "drugs or tobacco", re: /\b(?:cannabis|marijuana|cocaine|weed|vape|vapes|cigarettes?|tobacco)\b/gi },
  { cat: "counterfeit goods", re: /\b(?:replicas?|counterfeit|fake (?:designer|brand))\b/gi },
  { cat: "hacking or fraud", re: /\b(?:hack(?:ed|ing)? accounts?|stolen|carding|fake (?:ids?|documents|reviews))\b/gi },
  { cat: "risky financial offers", re: /\b(?:crypto (?:signals|pump)|forex signals|binary options|investment returns|ponzi|pyramid scheme)\b/gi },
  { cat: "health claims", re: /\b(?:miracle|cures?\b|lose \d+\s*(?:kg|lbs?|pounds)|weight loss pills?)\b/gi },
];

const STYLE_RULES = [
  { cat: "unverifiable superlative", re: /(?:#\s?1\b|\bnumber one\b|\bbest in the world\b|\bworld'?s best\b|\bthe best ever\b)/gi, fix: "a local favorite" },
  { cat: "excessive punctuation", re: /!{2,}/g, fix: "!" },
];

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function tidy(text) {
  return text
    .replace(/\(\s*\)/g, "")
    .replace(/\s+([,.!?;:])/g, "$1")
    .replace(/([,;:])(?=[.!?])/g, "")
    .replace(/(^|[.!?]\s+)[,;:\-–—]+\s*/g, "$1")
    .replace(/\s*[-–—]\s*(?=[.!?]|$)/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^\s*[,;:.!?\-–—]+\s*/, "")
    .trim()
    .replace(/^[a-z]/, (c) => c.toUpperCase())
    .replace(/([.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
}

/**
 * The Checker agent's policy review of one ad text: flags income or money promises,
 * third-party trademarks and prohibited content, and rewrites what it safely can.
 *
 * :param text: The ad text.
 * :return: {text, status: "pass"|"fixed"|"blocked", issues[], fixedText}.
 */
export function checkText(text) {
  const original = String(text || "").slice(0, 400);
  let fixed = original;
  const issues = [];
  for (const rule of MONEY_RULES) {
    for (const m of fixed.matchAll(rule.re)) {
      issues.push({ rule: "No income or money promises", match: m[0].trim(), severity: "fix", action: "Removed the promise." });
    }
    fixed = fixed.replace(rule.re, rule.fix);
  }
  for (const mark of TRADEMARKS) {
    const re = new RegExp(`(?<![\\w])${escapeRe(mark)}(?![\\w])`, "gi");
    if (re.test(original)) {
      issues.push({ rule: "No third-party trademarks", match: mark, severity: "fix", action: "Removed the brand name." });
      fixed = fixed
        .replace(new RegExp(`\\b(?:(?:than|like|on|at|from|via|vs\\.?|versus)\\s+){1,2}${escapeRe(mark)}(?![\\w])`, "gi"), "")
        .replace(new RegExp(`(?<![\\w])${escapeRe(mark)}(?![\\w])`, "gi"), "");
    }
  }
  for (const rule of PROHIBITED) {
    for (const m of original.matchAll(rule.re)) {
      issues.push({ rule: `Prohibited content: ${rule.cat}`, match: m[0].trim(), severity: "block", action: "Cannot run. Rewrite the ad without it." });
    }
  }
  for (const rule of STYLE_RULES) {
    for (const m of fixed.matchAll(rule.re)) {
      issues.push({ rule: `Style: ${rule.cat}`, match: m[0].trim(), severity: "fix", action: `Replaced with "${rule.fix}".` });
    }
    fixed = fixed.replace(rule.re, rule.fix);
  }
  fixed = tidy(fixed.replace(/\bbetter\s*(?=[.!?]|$)/gi, ""));
  if (issues.length && fixed.split(/\s+/).filter(Boolean).length < 4) {
    fixed = "Discover what we offer. Visit us today.";
  }
  const blocked = issues.some((i) => i.severity === "block");
  const status = blocked ? "blocked" : issues.length ? "fixed" : "pass";
  return {
    text: original,
    status,
    issues,
    fixedText: blocked ? "" : fixed || "",
  };
}

/**
 * Review several ad texts and a headline at once.
 *
 * :param input: {texts: string[], headline?: string}.
 * :return: {ok, results[], headline?, summary, approvedTexts[]}.
 */
export function checkAdPolicy(input) {
  const texts = Array.isArray(input?.texts) ? input.texts.slice(0, 10) : [];
  if (!texts.length && !input?.headline) {
    return { ok: false, reason: "Give at least one ad text to check.", field: "texts" };
  }
  const results = texts.map(checkText);
  const headline = input?.headline ? checkText(input.headline) : null;
  const all = headline ? [...results, headline] : results;
  const counts = { pass: 0, fixed: 0, blocked: 0 };
  for (const r of all) counts[r.status] += 1;
  return {
    ok: true,
    results,
    headline,
    counts,
    summary: `${counts.pass} passed, ${counts.fixed} fixed, ${counts.blocked} blocked.`,
    approvedTexts: results.filter((r) => r.status !== "blocked").map((r) => r.fixedText || r.text),
    rules: [
      "No promises of income, money, profits or guaranteed results.",
      "No third-party brand names or trademarks.",
      "No prohibited content: gambling, adult, weapons, drugs or tobacco, counterfeit goods, hacking or fraud, risky financial offers, health claims.",
      "No unverifiable superlatives or excessive punctuation.",
    ],
  };
}

/**
 * Public facts the agents and partner sites may read: prices, packages, rules, links.
 *
 * :return: Plain JSON data.
 */
export function deskFacts() {
  return {
    brand: DeskData.brand,
    site: DeskData.site,
    startCampaignUrl: DeskData.startUrl,
    currency: DeskData.currency,
    cpm: formatUsd(DeskData.cpmUsd),
    packages: DeskData.packages.map((p) => {
      const q = quoteImpressions(p);
      return { packageId: q.packageId, impressions: q.impressionsText, price: q.priceText, discountPct: q.discountPct };
    }),
    customAmounts: `Any whole number of impressions from ${formatCount(DeskData.minImpressions)}.`,
    volumeDiscount: `${DeskData.discountPct}% off the CPM for more than ${formatCount(DeskData.discountAboveImpressions)} impressions.`,
    notes: [...DeskData.notes],
    policy: checkAdPolicy({ texts: ["ok"] }).rules,
    notSupported: [
      "Creating, paying for or launching a campaign from this chat (done at jcads.net/entrar).",
      "Promising clicks, sales, customers or income.",
      "Coupons, refunds, invoices or account questions.",
      "Ads for gambling, adult content, weapons, drugs, tobacco, counterfeit goods or risky financial offers.",
    ],
  };
}

/**
 * Optionally confirm a quote with the public JC ADS pricing API. Falls back to the local
 * table when the API refuses, is slow, or the browser blocks it (CORS).
 *
 * :param impressions: Whole impressions.
 * :param fetchImpl: fetch, injectable for tests.
 * :param timeoutMs: How long to wait for the API.
 * :return: A quote; source says which one answered.
 */
export async function quoteWithApi(impressions, fetchImpl = globalThis.fetch, timeoutMs = 3500) {
  const local = quoteImpressions(impressions);
  if (!local.ok || typeof fetchImpl !== "function") return local;
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const resp = await fetchImpl(`${DeskData.liveQuoteUrl}?impressions=${encodeURIComponent(local.impressions)}`, {
      method: "POST",
      signal: ctrl?.signal,
      credentials: "omit",
    });
    if (!resp.ok) return { ...local, source: "published price table", liveCheck: `live API answered ${resp.status}` };
    const data = await resp.json();
    const amount = Number(data?.monto_usd);
    if (!Number.isFinite(amount)) return { ...local, source: "published price table", liveCheck: "live API gave no amount" };
    return { ...local, priceUsd: roundCents(amount), priceText: formatUsd(amount), source: "live JC ADS pricing API" };
  } catch {
    return { ...local, source: "published price table", liveCheck: "live API unreachable from this page" };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
