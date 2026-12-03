// json-view.js - shows the site's public agent files, fetched live, with light
// syntax colouring built from text nodes (no HTML injection).
const view = document.getElementById("json-view");
const raw = document.getElementById("json-raw");
const netUrl = document.getElementById("network-url");

function colour(json) {
  const frag = document.createDocumentFragment();
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;
  let last = 0;
  for (const m of json.matchAll(re)) {
    if (m.index > last) frag.append(json.slice(last, m.index));
    const span = document.createElement("span");
    if (m[1]) {
      span.className = m[2] ? "j-key" : "j-str";
      span.textContent = m[1];
      frag.append(span);
      if (m[2]) frag.append(m[2]);
    } else {
      span.className = m[3] ? "j-lit" : "j-num";
      span.textContent = m[0];
      frag.append(span);
    }
    last = m.index + m[0].length;
  }
  frag.append(json.slice(last));
  return frag;
}

async function show(file) {
  for (const tab of document.querySelectorAll("[data-json]")) {
    tab.setAttribute("aria-selected", String(tab.dataset.json === file));
  }
  raw.href = file;
  view.textContent = "Loading…";
  try {
    const resp = await fetch(new URL(file, document.baseURI), { cache: "no-store" });
    const data = await resp.json();
    view.replaceChildren(colour(JSON.stringify(data, null, 2)));
    view.scrollTop = 0;
  } catch (error) {
    view.textContent = `Could not load ${file}: ${error.message}`;
  }
}

for (const tab of document.querySelectorAll("[data-json]")) {
  tab.addEventListener("click", () => void show(tab.dataset.json));
}
// On a real host, show this copy's own network URL (folder + network name).
if (netUrl && /^https:/.test(location.protocol)) {
  netUrl.textContent = new URL("jcads_ad_desk", new URL("./", location.href)).href;
}
window.__jsonView = { show };
void show("agent-manifest.json");
