// Shared by the static build and the sandboxed Sveltia preview.
import { escapeAttr, escapeHtml } from "./html.mjs";

const HIGHLIGHT_ATTR_IDS = {
  underline: "cb43d076-99f0-4f47-a9d4-2ecdd32e4916",
  scribble: "770da126-29b7-44d5-88e7-3b30f5206484",
  "underline-link": "5b2cbb39-e010-44fa-8b48-321bcb15de97",
  "underline-link-white": "c8e4a1f2-3b5d-4e6a-9c0d-1f2a3b4c5d6e",
};

export function normalizeNowBuilding(data) {
  const cards = (data.cards ?? []).map((card) => {
    const next = { ...card };
    if (!next.cta_href?.trim()) {
      delete next.cta_href;
      delete next.cta_label;
    }
    return next;
  });
  const out = { ...data, cards };
  if (typeof out.intro === "string" && !out.intro.trim()) {
    delete out.intro;
  }
  return out;
}

export function bioParagraphs(content) {
  return (content.bio.paragraphs ?? []).map((p) =>
    typeof p === "string" ? p : p.paragraph,
  );
}

function notFoundLines(content) {
  return (content.not_found.lines ?? []).map((l) => (typeof l === "string" ? l : l.line));
}

function isExternalHref(href) {
  return String(href).startsWith("http");
}

function anchorTargetAttrs(href) {
  return isExternalHref(href) ? ' target="_blank"' : "";
}

function renderMarkdownBold(text) {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

/** Inline formats after links are peeled: ~~strike~~ then **bold**. */
function renderMarkdownInlineFormats(text) {
  const parts = [];
  const strikeRe = /~~(.+?)~~/g;
  let last = 0;
  for (const match of text.matchAll(strikeRe)) {
    if (match.index > last) {
      parts.push(renderMarkdownBold(text.slice(last, match.index)));
    }
    parts.push(`<del>${renderMarkdownBold(match[1])}</del>`);
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    parts.push(renderMarkdownBold(text.slice(last)));
  }
  return parts.join("");
}

/** Minimal markdown: **bold**, ~~strikethrough~~, and [label](url). */
export function renderMarkdownInline(text = "") {
  const parts = [];
  const linkRe = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  for (const match of text.matchAll(linkRe)) {
    const [full, label, href] = match;
    if (match.index > last) {
      parts.push(renderMarkdownInlineFormats(text.slice(last, match.index)));
    }
    parts.push(
      `<a href="${escapeAttr(href)}"${anchorTargetAttrs(href)}>${renderMarkdownInlineFormats(label)}</a>`,
    );
    last = match.index + full.length;
  }
  if (last < text.length) {
    parts.push(renderMarkdownInlineFormats(text.slice(last)));
  }
  return parts.join("");
}

function wrapHighlightPhrase(html, phrase, spec) {
  const idx = html.indexOf(phrase);
  if (idx === -1) {
    throw new Error(`highlight phrase not found in rendered bio HTML: ${JSON.stringify(phrase)}`);
  }
  const wrapped = renderHighlightSpan(phrase, spec);
  return html.slice(0, idx) + wrapped + html.slice(idx + phrase.length);
}

function renderHighlightSpan(text, { style, bold, href, color }) {
  const inner = escapeHtml(text);
  const body = bold ? `<strong>${inner}</strong>` : inner;
  if (href) {
    // Linked scribble (building with AI → /ai): same TextAttribute as designOps scribble.
    if (style === "scribble") {
      const id = HIGHLIGHT_ATTR_IDS.scribble;
      return `<span class="sqsrte-text-highlight" data-text-attribute-id="${id}"><span class="sqsrte-text-color--white"><a href="${escapeAttr(href)}"${anchorTargetAttrs(href)}>${body}</a></span></span>`;
    }
    // Linked underlines: darkAccent (say hello) vs white (Nord Security).
    const id =
      color === "white"
        ? HIGHLIGHT_ATTR_IDS["underline-link-white"]
        : HIGHLIGHT_ATTR_IDS["underline-link"];
    return `<span class="sqsrte-text-highlight" data-text-attribute-id="${id}"><a href="${escapeAttr(href)}"${anchorTargetAttrs(href)}>${body}</a></span>`;
  }
  if (style === "scribble" && bold) {
    const id = HIGHLIGHT_ATTR_IDS.scribble;
    return `<span class="sqsrte-text-highlight" data-text-attribute-id="${id}"><span class="sqsrte-text-color--white"><strong>${inner}</strong>.</span></span>`;
  }
  const id = HIGHLIGHT_ATTR_IDS.underline;
  return `<span class="sqsrte-text-highlight" data-text-attribute-id="${id}">${body}</span>`;
}

export function renderBio(content, draft = false) {
  const paragraphs = bioParagraphs(content).map((p) =>
    (p ?? "").replaceAll("{{location}}", () => content.location ?? ""),
  );

  let combined = paragraphs
    .map((p) => renderMarkdownInline(p))
    .join("<br><br>");

  for (const spec of content.bio.highlights ?? []) {
    if (draft && (!spec.phrase || !combined.includes(spec.phrase))) continue;
    combined = wrapHighlightPhrase(combined, spec.phrase, spec);
  }

  combined = combined.replace(
    /(<\/span>) &amp; (<span class="sqsrte-text-highlight" data-text-attribute-id="770da126)/,
    '$1 <span class="sqsrte-text-color--white">&amp; </span>$2',
  );

  return combined;
}

export function renderNotFound(content) {
  const { heading } = content.not_found;
  const lines = notFoundLines(content);
  const body = lines
    .map(
      (line, i) =>
        `<p class="sqsrte-large"${i === 0 ? ' style="white-space:pre-wrap;"' : ' style="white-space:pre-wrap;"'}>${renderMarkdownInline(line)}</p>`,
    )
    .join("");
  return `<h1 style="white-space:pre-wrap;">${escapeHtml(heading)}</h1>${body}`;
}

export function syncResumeFooterLinks(footerLinks, resumePdf) {
  return footerLinks.map((link) => {
    if (/résumé|resume/i.test(link.label)) {
      return { ...link, href: resumePdf };
    }
    return link;
  });
}

export function renderFooterLinks(links) {
  const footerLinks = links.filter(link => link.visible !== false);
  const gridClass =
    footerLinks.length === 4 ? "content-footer-link" : "content-footer-link-flex";
  const items = footerLinks
    .map(({ label, href }) => {
      const attrs = isExternalHref(href)
        ? ' target="_blank" rel="noopener noreferrer"'
        : "";
      // PDF clicks are not pageviews; GoatCounter event (ADR-0010 Visit counter).
      const resumeEvent = /résumé|resume/i.test(label)
        ? ' data-goatcounter-click="resume" data-goatcounter-title="Résumé"'
        : "";
      return `    <h4 class="${gridClass}"><a href="${escapeAttr(href)}"${attrs}${resumeEvent}><span style="text-decoration:underline">${escapeHtml(label)}</span></a></h4>`;
    })
    .join("\n");

  const layoutClass =
    footerLinks.length === 4 ? "content-footer-links" : "content-footer-links content-footer-links--flex";

  return `<nav id="content-footer-links" class="${layoutClass}" data-content-applied="true" aria-label="Footer">\n${items}\n  </nav>`;
}

export function renderNowBuildingHeading(nowBuilding) {
  return escapeHtml(nowBuilding.heading);
}

export function renderNowBuildingIntro(nowBuilding) {
  const intro = nowBuilding.intro?.trim();
  if (!intro) return "";
  return `<p class="now-building-intro">${renderMarkdownInline(intro)}</p>`;
}

export function renderNowBuildingCards(nowBuilding) {
  const cards = nowBuilding.cards ?? [];
  if (!cards.length) {
    return `<div class="now-building-grid" data-content-applied="true"></div>`;
  }
  const items = cards
    .map((card) => {
      const cta =
        card.cta_href && card.cta_label
          ? `<a class="now-building-cta" href="${escapeAttr(card.cta_href)}"${anchorTargetAttrs(card.cta_href)}${isExternalHref(card.cta_href) ? ' rel="noopener noreferrer"' : ""}><span>${escapeHtml(card.cta_label)}</span></a>`
          : "";
      return `    <article class="now-building-card">
      <h2 class="now-building-card-title">${renderMarkdownInline(card.title)}</h2>
      <p class="now-building-card-p">${renderMarkdownInline(card.paragraph)}</p>
      ${cta}
    </article>`;
    })
    .join("\n");
  return `<div class="now-building-grid" data-content-applied="true">\n${items}\n  </div>`;
}
