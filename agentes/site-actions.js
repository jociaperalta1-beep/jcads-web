// site-actions.js - registers the Ad Desk's operations as website_* tools for this
// site's own agents. Reads are shared rules (js/desk-actions.js); the write fills the
// visible desk through the same App.page method as the page's "Run all three" button.
import { App } from "./js/desk-page.js";
import { DeskActions } from "./js/desk-actions.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(DeskActions.facts());
    actions.register(DeskActions.quote());
    actions.register(DeskActions.copy());
    actions.register(DeskActions.check());
    actions.register(SiteActions.fillDeskAction());
  }

  static fillDeskAction() {
    return {
      name: "fill_campaign_desk",
      description: "Show a campaign on this page's Ad Desk: runs the Planner, Copywriter and Checker steps on the page with these values, so the visitor sees the plan, the copy, the policy review and the Start campaign button. Call it only when the visitor asks to put or show the campaign on the page. Pass the final ad texts and headline when you already wrote them. Returns the desk state, or ok false with a reason. It does not create or pay for a campaign.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["mode", "amount", "goal"],
        properties: {
          mode: { type: "string", enum: ["budget", "impressions"], description: "budget: amount is USD. impressions: amount is impressions." },
          amount: { type: "number", minimum: 0, maximum: 100000000, description: "The budget in USD or the impressions." },
          goal: { type: "string", maxLength: 240, description: "The goal in the visitor's words." },
          business: { type: "string", maxLength: 40, description: "Optional business type, such as 'bakery'." },
          texts: { type: "array", maxItems: 3, items: { type: "string", maxLength: 120 }, description: "Optional: the three ad texts you wrote." },
          headline: { type: "string", maxLength: 60, description: "Optional: the banner headline you wrote." },
        },
      },
      execute: (args) => App.page.runAll(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
