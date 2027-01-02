// Loaded only in frames. Drafts stay on the private port sent to our own CMS.
import {
  renderBio, renderNotFound, renderFooterLinks, syncResumeFooterLinks,
  renderNowBuildingIntro, renderNowBuildingCards, normalizeNowBuilding,
} from "./render.mjs";
import { renderShelf } from "./shelf.mjs";

const { port1: port, port2 } = new MessageChannel();
const $ = selector => document.querySelector(selector);
const ready = new Promise(resolve => {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", resolve);
  else resolve();
});
const catalog = location.pathname.startsWith("/bookshelf")
  ? fetch("/admin/catalog.json").then(response => response.json()) : null;

function field(node, key) {
  if (node) node.dataset.keyPath = key;
  return node;
}

// The shared renderers escape text. Keep draft URLs inert even on middle click.
function fragment(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  for (const link of template.content.querySelectorAll("a")) {
    if (!/^(https?:|\/|#|mailto:)/i.test(link.getAttribute("href") || "")) link.removeAttribute("href");
  }
  return template.content;
}

let photoURL;
function homepage(data, assets) {
  const bio = field($("#block-880e0a4d670baafb02b2 h1"), "bio.paragraphs");
  bio.replaceChildren(fragment(renderBio(data, true)));
  const footer = fragment(renderFooterLinks(syncResumeFooterLinks(data.footer_links ?? [], data.resume_pdf)));
  field(footer.firstElementChild, "footer_links");
  const visible = (data.footer_links ?? []).map((link, i) => link.visible === false ? null : i)
    .filter(i => i !== null);
  footer.querySelectorAll("a").forEach((link, i) => field(link, `footer_links.${visible[i]}.label`));
  $("#content-footer-links").replaceWith(footer);

  const img = field($("img[data-profile-photo]"), "avatar");
  if (photoURL) URL.revokeObjectURL(photoURL);
  const asset = assets.find(item => [item.url, item.path, "/" + item.path].includes(data.avatar));
  photoURL = asset?.file instanceof Blob ? URL.createObjectURL(asset.file) : null;
  img.removeAttribute("srcset");
  const src = String(data.avatar || "").replace(/^\//, "");
  if (photoURL || src.startsWith("assets/")) img.src = photoURL || "/" + src;
  window.dispatchEvent(new Event("resize"));
}

function intro(data) {
  const block = $(".now-building-intro-block");
  if (block.nextElementSibling?.matches(".now-building-intro")) block.nextElementSibling.remove();
  block.after(fragment(renderNowBuildingIntro(data)));
  field($(".now-building-intro"), "intro");
  field($(".now-building-title-main"), "heading").textContent = data.heading ?? "";
}

function update(file, data, assets, books) {
  document.title = data.html_title || "";
  if (file === "site") homepage(data, assets);
  if (file === "not-found") {
    const block = $("[data-sqsp-text-block-content]");
    block.replaceChildren(fragment(renderNotFound({ not_found: data })));
    field(block.querySelector("h1"), "heading");
    block.querySelectorAll("p").forEach((line, i) => field(line, "lines." + i));
  }
  if (file === "now-building") {
    intro(data);
    $(".now-building-grid").replaceWith(fragment(renderNowBuildingCards(normalizeNowBuilding(data))));
    document.querySelectorAll(".now-building-card").forEach((card, i) => {
      for (const [selector, name] of [["h2","title"], ["p","paragraph"], [".now-building-cta","cta_label"]]) {
        field(card.querySelector(selector), `cards.${i}.${name}`);
      }
    });
  }
  if (file === "bookshelf") {
    const content = fragment(renderShelf(books, data));
    const main = $("[data-bookshelf]");
    const head = $(".now-building-title");
    head.querySelector(".now-building-title-lead")?.remove();
    if (data.lead) {
      const lead = field(document.createElement("span"), "lead");
      lead.className = "now-building-title-lead";
      lead.textContent = data.lead;
      head.prepend(lead);
    }
    const selected = $(".volume[data-open]")?.id;
    main.replaceChildren($(".now-building-intro-block"));
    intro(data);
    main.append(content);
    if ($(".books")) window.initBookshelf($(".books"), selected);
  }
}

port.onmessage = async ({ data: message }) => {
  if (message.type === "sveltia-cms:ping") return port.postMessage({ type: "sveltia-cms:pong" });
  await ready;
  if (message.type === "sveltia-cms:scroll-to") {
    let path = message.keyPath;
    while (path) {
      const node = $(`[data-key-path="${CSS.escape(path)}"]`);
      if (node) return node.scrollIntoView({ block: "center" });
      path = path.split(".").slice(0, -1).join(".");
    }
  }
  if (message.type === "sveltia-cms:entry" && message.collection === "site") {
    update(message.file, message.data, message.assets ?? [], await catalog);
  }
};
document.addEventListener("click", event => {
  if (event.target.closest("a")) event.preventDefault();
  const keyPath = event.target.closest("[data-key-path]")?.dataset.keyPath;
  if (keyPath) port.postMessage({ type: "sveltia-cms:focus", keyPath });
}, true);
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !event.isComposing) port.postMessage({ type: "sveltia-cms:escape" });
});
parent.postMessage({ type: "sveltia-cms:ready", version: 1 }, location.origin, [port2]);
