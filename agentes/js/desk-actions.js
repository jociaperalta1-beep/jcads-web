// desk-actions.js - action definitions shared by site-actions.js (this page) and
// bridge/bridge-actions.js (other agent sites). Reads only call pure desk-core.js rules.
import { DeskData, checkAdPolicy, deskFacts, planCampaign, quoteWithApi, templateCopy } from "./desk-core.js";

const goalField = { type: "string", maxLength: 240, description: "The advertiser's goal in their words, such as 'more customers for my bakery'." };

export const DeskActions = {
  facts() {
    return {
      name: "get_desk_facts",
      description: "Read JC ADS public prices (CPM, packages, volume discount, custom amounts), ad policy rules, what this desk cannot do, and the link where campaigns start. Changes nothing. Call it before answering about prices, packages or policy.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => deskFacts(),
    };
  },
  quote() {
    return {
      name: "quote_campaign",
      description: "Planner tool. Price a campaign from a budget in USD (mode budget) or a number of impressions (mode impressions) and recommend a package, with a custom option and alternatives. Changes nothing on the page. Returns ok false with a reason for amounts below the minimum.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["mode", "amount"],
        properties: {
          mode: { type: "string", enum: ["budget", "impressions"], description: "budget: amount is USD. impressions: amount is a whole number of impressions." },
          amount: { type: "number", minimum: 0, maximum: 100000000, description: "The budget in USD or the impressions, from the visitor." },
          goal: goalField,
        },
      },
      execute: async (args) => {
        const plan = planCampaign(args);
        if (!plan.ok) return plan;
        const live = await quoteWithApi(plan.recommended.impressions);
        if (live.ok && live.source.startsWith("live")) plan.recommended = { ...plan.recommended, priceUsd: live.priceUsd, priceText: live.priceText };
        plan.priceSource = live.source;
        return plan;
      },
    };
  },
  copy() {
    return {
      name: "template_copy",
      description: "Copywriter tool. Returns three template ad texts (max 90 characters) and a banner headline (max 40) for a goal, written without an LLM. Use it as a baseline or when asked for template copy. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["goal"],
        properties: {
          goal: goalField,
          business: { type: "string", maxLength: 40, description: "Optional business type or name, such as 'bakery'." },
        },
      },
      execute: (args) => templateCopy(args),
    };
  },
  check() {
    return {
      name: "check_ad_policy",
      description: "Checker tool. Reviews ad texts and a headline against JC ADS policy: no income or money promises, no third-party trademarks, no prohibited content. Returns pass, fixed (with fixedText) or blocked for each, and the approved texts. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["texts"],
        properties: {
          texts: { type: "array", minItems: 1, maxItems: 10, items: { type: "string", maxLength: 400 }, description: "The ad texts to review." },
          headline: { type: "string", maxLength: 120, description: "Optional banner headline to review." },
        },
      },
      execute: (args) => checkAdPolicy(args),
    };
  },
};

export { DeskData };
