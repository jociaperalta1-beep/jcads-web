// Node tests for the JC ADS Agentic Ad Desk. Run from this folder's parent:
//   node --test "agentic_web/tests/*.test.mjs"
// They use the real runtime (validator, action registry, runner) and a scripted model,
// so no LLM provider is called.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { ScriptedModel } from "./scripted_model.mjs";
import { checkAdPolicy, planCampaign, quoteImpressions, quoteWithApi, templateCopy } from "../js/desk-core.js";
import { DeskActions } from "../js/desk-actions.js";
import { registerActions as registerBridge } from "../bridge/bridge-actions.js";

const NETWORK = "jcads_ad_desk";
const BASE = "http://localhost:8080";
const read = async (f) => JSON.parse(await readFile(new URL(`../${f}`, import.meta.url), "utf8"));

test("prices match the published table and backend rounding", () => {
  const expected = { 1000: 3.43, 2000: 6.86, 3000: 10.29, 10000: 34.3, 20000: 68.6, 30000: 102.9, 50000: 171.5, 100000: 308.7 };
  for (const [n, price] of Object.entries(expected)) {
    const q = quoteImpressions(Number(n));
    assert.equal(q.priceUsd, price, `${n} impressions`);
    assert.equal(q.kind, "package");
  }
  assert.equal(quoteImpressions(50001).discountPct, 10);
  assert.equal(quoteImpressions(150001).priceUsd, 463.05);
  assert.equal(quoteImpressions(14577).kind, "custom");
  assert.equal(quoteImpressions(999).ok, false);
  assert.equal(quoteImpressions(1000.5).ok, false);
});

test("Planner: US$50 for a bakery picks the 10k package, with a full-budget custom option", () => {
  const p = planCampaign({ mode: "budget", amount: 50, goal: "more customers for my bakery" });
  assert.equal(p.ok, true);
  assert.equal(p.recommended.impressions, 10000);
  assert.equal(p.recommended.priceUsd, 34.3);
  assert.equal(p.goalKind, "visits");
  const custom = p.options.find((o) => o.kind === "custom");
  assert.ok(custom.priceUsd <= 50);
  assert.ok(quoteImpressions(custom.impressions + 1).priceUsd > 50);
  assert.equal(planCampaign({ mode: "budget", amount: 2, goal: "x" }).ok, false);
  assert.equal(planCampaign({ mode: "budget", amount: 400 }).recommended.impressions, 100000);
});

test("Copywriter fallback: three texts within limits and a headline, no LLM", () => {
  const c = templateCopy({ goal: "more customers for my bakery" });
  assert.equal(c.business, "bakery");
  assert.equal(c.texts.length, 3);
  for (const t of c.texts) assert.ok(t.length <= 90);
  assert.ok(c.headline.length <= 40);
  assert.equal(checkAdPolicy({ texts: c.texts, headline: c.headline }).counts.pass, 4);
});

test("Checker: flags and fixes money promises and trademarks, blocks prohibited content", () => {
  const r = checkAdPolicy({ texts: ["Guaranteed to double your sales - better than Starbucks!!", "Win big at our casino tonight", "Earn $500 a day from home"] });
  assert.equal(r.results[0].status, "fixed");
  assert.ok(!/starbucks|guarantee|double/i.test(r.results[0].fixedText));
  assert.equal(r.results[1].status, "blocked");
  assert.equal(r.results[2].status, "fixed");
  assert.ok(!/\$500|earn/i.test(r.results[2].fixedText));
  assert.equal(r.approvedTexts.length, 2);
});

test("live quote falls back to the local table when the API refuses", async () => {
  const q = await quoteWithApi(10000, async () => ({ ok: false, status: 401 }));
  assert.equal(q.priceUsd, 34.3);
  assert.equal(q.source, "published price table");
  const live = await quoteWithApi(10000, async () => ({ ok: true, json: async () => ({ monto_usd: 34.3 }) }));
  assert.equal(live.source, "live JC ADS pricing API");
});

test("network JSON is valid, matches the manifest and has the four agents", async () => {
  const config = await read(`${NETWORK}.network.json`);
  const manifest = await read("agent-manifest.json");
  const network = new AgentNetwork(config, NETWORK);
  const v = validateNetwork(network);
  assert.deepEqual(v.errors, []);
  assert.equal(network.findFrontMan(), "ad_desk");
  assert.deepEqual(config.tools.map((t) => t.name), ["ad_desk", "campaign_planner", "ad_copywriter", "policy_checker"]);
  const entry = manifest.networks[0];
  assert.equal(entry.name, NETWORK);
  assert.equal(entry.front_man, "ad_desk");
  assert.equal(entry.hocon, `./${NETWORK}.network.json`);
  assert.deepEqual(entry.sample_queries, config.metadata.sample_queries);
  assert.equal(manifest.deployment.mode, "static");
  assert.equal(manifest.peer_policy.mode, "closed");
  assert.ok(!JSON.stringify(config).includes("demo_mode"));
  const links = await read("links.json");
  assert.ok(links.networks[NETWORK]);
});

test("the Planner agent prices through the website_quote_campaign tool", async () => {
  const config = await read(`${NETWORK}.network.json`);
  const manifest = await read("agent-manifest.json");
  const network = new AgentNetwork(config, NETWORK);
  const registry = new ActionRegistry();
  const scope = { base: BASE, network: NETWORK };
  for (const def of [DeskActions.facts(), DeskActions.quote(), DeskActions.copy(), DeskActions.check()]) {
    // No network in tests: keep the quote local.
    if (def.name === "quote_campaign") def.execute = (args) => planCampaign(args);
    registry.register(scope, def);
  }
  const model = new ScriptedModel([
    { tool: "website_quote_campaign", arguments: { mode: "budget", amount: 50, goal: "more customers for my bakery" } },
    { text: "Package 10,000 impressions for US$ 34.30." },
  ]);
  const ctx = {
    network, manifest, actions: registry, baseOrigin: BASE, displayOrigin: "localhost:8080",
    trace: new TraceBus(), isTop: true, frontMan: "campaign_planner", history: [], llm: model,
  };
  const answer = await runAgent(ctx, "campaign_planner", "Budget 50 USD, goal: more customers for my bakery");
  assert.match(JSON.stringify(answer), /10,000/);
  assert.ok(model.toolNames(0).includes("website_quote_campaign"));
  const results = model.toolResults(1);
  assert.equal(results[0].status, "succeeded");
  assert.equal(results[0].result.recommended.priceUsd, 34.3);
});

test("the bridge shares only public reads, with every site", async () => {
  const defs = [];
  await registerBridge({ register: (d) => defs.push(d) });
  assert.deepEqual(defs.map((d) => d.name), ["get_desk_facts", "quote_campaign", "template_copy", "check_ad_policy"]);
  for (const d of defs) {
    assert.equal(d.effect, "read");
    assert.equal(d.availability, "bridge");
    assert.deepEqual(d.callerOrigins, ["*"]);
  }
  const manifest = await read("agent-manifest.json");
  for (const d of defs) assert.ok(manifest.actions.agentTools.includes(d.name));
});
