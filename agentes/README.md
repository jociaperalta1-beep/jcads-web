# JC ADS Agentic Ad Desk

An **open agentic website** for the [JC ADS](https://jcads.net) display ad network, built for the
[Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/). Three agents run in the
visitor's browser and turn "I have $50 and want more customers for my bakery" into a priced plan,
ad copy and a policy review, then hand off to `jcads.net/entrar` to start the campaign.

It follows the [Worldwide Agentic Web MVP spec](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md)
(Profile 0.3) and uses the reference browser runtime from the
[agentic-web](https://github.com/cognizant-ai-labs/agentic-web) repository, unchanged.

## The agent network

| Agent | Role | Grounded capability (site action) |
| --- | --- | --- |
| `ad_desk` (front agent) | Talks to the visitor, delegates, fills the page's desk | `website_get_desk_facts` (read), `website_fill_campaign_desk` (write) |
| `campaign_planner` | Budget in USD or impressions + goal → package, custom option, alternatives | `website_quote_campaign` (read) |
| `ad_copywriter` | 3 ad texts (≤ 90 chars) + banner headline (≤ 40 chars) | `website_template_copy` (read, non-LLM baseline) |
| `policy_checker` | No income/money promises, no third-party trademarks, no prohibited content; flags and fixes | `website_check_ad_policy` (read) |

Pricing: CPM US$ 3.43; packages of 1k, 2k, 3k, 10k, 20k, 30k, 50k and 100k impressions; more than
50,000 impressions get 10% off the CPM (100k = US$ 308.70); custom amounts from 1,000 impressions;
totals rounded half-up to the cent. The Planner optionally confirms the price with
`POST https://jcads.onrender.com/pricing/quote?impressions=N` and falls back to the published
table when that API refuses, is slow or is blocked by CORS.

## Works without an LLM key

The **Ad Desk** section runs all three steps with deterministic rules and templates, so anyone can
try the full flow (Planner → Copywriter → Checker → "Start campaign at jcads.net") with no key.
With a key, the Copywriter step writes with the visitor's LLM and the chat runs the full
four-agent network.

## Bring your own key (memory only)

**⚙ AI model settings** lets the visitor choose a provider (Otari, Google AI Studio, Groq,
OpenRouter, OpenAI, Anthropic, or any OpenAI-compatible URL), a model and a key. The key is held
only in a JavaScript variable in the tab and passed to the runtime with `boot()` options. It is
never written to localStorage, sessionStorage, cookies or URLs, and it is sent only to the chosen
provider's API, never to JC ADS or to other agent sites. Reloading the page forgets it. The provider
must allow browser (CORS) calls.

## Files

```text
index.html                    page: landing, Ad Desk, chat, JSON viewer, open source
styles.css                    JC ADS theme (dark navy + cyan), mobile friendly
js/desk-core.js               business rules: pricing, planner, template copy, policy checker (no DOM)
js/desk-actions.js            action definitions shared by the page and the bridge
js/desk-page.js               App.page: the desk's state and rendering, used by buttons and agents
js/json-view.js               shows the public JSON files on the page
site.js                       boots the runtime; in-memory ⚙ AI model settings
site-actions.js               registers the website_* tools for this page
jcads_ad_desk.hocon           network source (Neuro SAN HOCON)
jcads_ad_desk.network.json    resolved network definition (generated)
agent-manifest.json           agent-site manifest (network, front agent, router, peer policy, actions)
links.json                    peer-network link map
agent-mcp.json, .well-known/  optional discovery files (generated)
bridge/                       action bridge other agent sites load; bridge-actions.js shares 4 public reads
runtime/                      reference browser runtime (Apache-2.0), copied unchanged
tests/                        Node tests with the real runtime and a scripted model
_headers, .htaccess           CORS / CSP headers for Netlify-style or Apache hosts
.nojekyll                     keeps .well-known/ on GitHub Pages (must also be at the repo root)
demo_silent.mp4, screenshots/ demo video and screenshots
```

## Run locally

From the agentic-web repository root (for the CORS-aware server):

```shell
node skills/agentify-website/scripts/serve_site.mjs path/to/agentic_web --port 8080
```

or simply `python3 -m http.server 8080 --directory path/to/agentic_web` (no CORS headers, so other
sites cannot call it). Open http://127.0.0.1:8080/.

## Test

```shell
node --test "agentic_web/tests/*.test.mjs"
node skills/agentify-website/scripts/build_network.mjs agentic_web/jcads_ad_desk.hocon \
  --manifest agentic_web/agent-manifest.json --check
node skills/agentify-website/scripts/check_partner.mjs http://127.0.0.1:8080/jcads_ad_desk
```

## Call it from another agentic website

Network URL (once hosted at `jcads.net/agentes/`): `https://jcads.net/agentes/jcads_ad_desk`.
In your network, add the URL to the calling agent's `tools`, a `link_labels` entry, and
`"https://jcads.net"` to `allowed_peers` in your manifest. After your visitor approves the consent
card, the network runs in their browser on their own model. Your agents get the four public reads
shared by `bridge/bridge-actions.js` (desk facts, quote, template copy, policy check); the page-only
write stays on this site.

## Hosting

Any static host. Serve `agent-manifest.json`, `jcads_ad_desk.network.json`, `links.json`,
`agent-mcp.json` and `.well-known/*.json` with `Access-Control-Allow-Origin: *` (GitHub Pages does
this by default) and do not block `bridge/` from being framed. Use HTTPS.

## Limits

- Everything in the network file, including agent instructions, is public by design.
- The browser runtime runs `write` actions (filling the desk) without a dialog; there is no
  irreversible action here: campaigns are created and paid for only on jcads.net.
- The live pricing API currently requires a sign-in, so the published price table answers.
- Template copy is generic; an LLM key gives business-specific copy.

## License

MIT (see `LICENSE`). `runtime/` keeps its Apache-2.0 license.
