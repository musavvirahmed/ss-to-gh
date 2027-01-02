export function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function escapeAttr(text) {
  return escapeHtml(text).replaceAll("'", "&#39;");
}

/** Browser tab title + matching Open Graph / Twitter / schema name meta. */
export function applyHtmlTitle(html, title) {
  const text = escapeHtml(title);
  const attr = escapeAttr(title);
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${text}</title>`)
    .replace(
      /(<meta\s+property="og:title"\s+content=")[^"]*(")/,
      `$1${attr}$2`,
    )
    .replace(
      /(<meta\s+name="twitter:title"\s+content=")[^"]*(")/,
      `$1${attr}$2`,
    )
    .replace(
      /(<meta\s+itemprop="name"\s+content=")[^"]*(")/,
      `$1${attr}$2`,
    );
}
