import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";
import yaml from "yaml";
import { applyHtmlTitle, escapeAttr, escapeHtml } from "../../public/admin/html.mjs";
import {
  bioParagraphs, normalizeNowBuilding, renderBio, renderNotFound, renderFooterLinks,
  syncResumeFooterLinks, renderNowBuildingHeading, renderNowBuildingIntro, renderNowBuildingCards,
} from "../../public/admin/render.mjs";
export * from "../../public/admin/render.mjs";
import { renderBookshelf } from "./bookshelf.mjs";

export { applyHtmlTitle, escapeAttr, escapeHtml } from "../../public/admin/html.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const CONTENT_FILE = path.join(ROOT, "content", "site.yaml");
export const NOT_FOUND_FILE = path.join(ROOT, "content", "not-found.yaml");
export const NOW_BUILDING_FILE = path.join(ROOT, "content", "now-building.yaml");
export const SCHEMA_FILE = path.join(ROOT, "content", "site.schema.json");
export const NOT_FOUND_SCHEMA_FILE = path.join(ROOT, "content", "not-found.schema.json");
export const NOW_BUILDING_SCHEMA_FILE = path.join(
  ROOT,
  "content",
  "now-building.schema.json",
);
export const ADMIN_SOURCE = path.join(ROOT, "content", "admin");
export const PUBLIC = path.join(ROOT, "public");
export const HTML_TARGETS = ["index.html", "404.html"];
export const AI_HTML_TARGET = path.join("ai", "index.html");

function normalizeSiteContent(data) {
  if (typeof data.avatar === "string" && data.avatar.startsWith("/")) {
    data.avatar = data.avatar.replace(/^\//, "");
  }
  for (const highlight of data.bio?.highlights ?? []) {
    // Sveltia writes optional selects/strings as "" when blank; schema forbids that.
    if (!highlight.href?.trim()) {
      delete highlight.href;
    }
    if (!highlight.color?.trim()) {
      delete highlight.color;
    }
  }
  return data;
}

export function loadSiteContent(
  siteFile = CONTENT_FILE,
  notFoundFile = NOT_FOUND_FILE,
  nowBuildingFile = NOW_BUILDING_FILE,
) {
  const site = normalizeSiteContent(yaml.parse(fs.readFileSync(siteFile, "utf8")));
  const notFound = yaml.parse(fs.readFileSync(notFoundFile, "utf8"));
  const nowBuilding = normalizeNowBuilding(
    yaml.parse(fs.readFileSync(nowBuildingFile, "utf8")),
  );
  return { ...site, not_found: notFound, now_building: nowBuilding };
}

function validateAgainstSchema(data, schemaFile, label) {
  const schema = JSON.parse(fs.readFileSync(schemaFile, "utf8"));
  const ajv = new Ajv({ allErrors: true });
  const validate = ajv.compile(schema);
  if (!validate(data)) {
    const msg = ajv.errorsText(validate.errors, { separator: "\n" });
    throw new Error(`${label} failed schema validation:\n${msg}`);
  }
}

export function validateSiteContent(data) {
  const { not_found: notFound, now_building: nowBuilding, ...site } = data;
  validateAgainstSchema(site, SCHEMA_FILE, "content/site.yaml");
  validateAgainstSchema(notFound, NOT_FOUND_SCHEMA_FILE, "content/not-found.yaml");
  validateAgainstSchema(
    nowBuilding,
    NOW_BUILDING_SCHEMA_FILE,
    "content/now-building.yaml",
  );
  validateHighlights(data);
  return data;
}

function validateHighlights(content) {
  if (!content.bio?.highlights?.length) return;
  const corpus = bioParagraphs(content).join("\n");
  for (const { phrase } of content.bio.highlights) {
    if (!corpus.includes(phrase)) {
      throw new Error(
        `content/site.yaml: highlight phrase not found in bio paragraphs: ${JSON.stringify(phrase)}`,
      );
    }
  }
}

export function loadValidatedSiteContent(
  siteFile = CONTENT_FILE,
  notFoundFile = NOT_FOUND_FILE,
  nowBuildingFile = NOW_BUILDING_FILE,
) {
  return validateSiteContent(
    loadSiteContent(siteFile, notFoundFile, nowBuildingFile),
  );
}

export function replaceSlot(html, name, innerHtml) {
  const open = `<!-- content:${name} -->`;
  const close = `<!-- /content:${name} -->`;
  if (!html.includes(open)) {
    throw new Error(`Missing content slot ${open} in HTML`);
  }
  const re = new RegExp(`${open}[\\s\\S]*?${close}`, "g");
  return html.replace(re, () => `${open}${innerHtml}${close}`);
}

export function replaceSlotIfPresent(html, name, innerHtml) {
  const open = `<!-- content:${name} -->`;
  if (!html.includes(open)) return html;
  return replaceSlot(html, name, innerHtml);
}

const AVATAR_SLOT_OPEN = "<!-- content:avatar -->";
const AVATAR_SLOT_CLOSE = "<!-- /content:avatar -->";

/** Avatar paths live in img attributes; slot comment markers break src URLs. */
export function applyAvatar(html, avatarPath) {
  const path = escapeAttr(avatarPath);
  if (html.includes(AVATAR_SLOT_OPEN)) {
    const re = new RegExp(`${AVATAR_SLOT_OPEN}[\\s\\S]*?${AVATAR_SLOT_CLOSE}`, "g");
    return html.replace(re, path);
  }

  return html.replace(/<img\b[^>]*\bdata-sqsp-image-block-image\b[^>]*>/g, (tag) =>
    tag.replace(
      /(data-src|data-image|src|srcset)="[^"]*"/g,
      `$1="${path}"`,
    ),
  );
}

export function applyContentToHtml(
  html,
  content,
  {
    includeBio = false,
    includeNotFound = false,
    includeNowBuilding = false,
    includeAvatar = true,
    htmlTitle = null,
  } = {},
) {
  let out = html;
  const footerLinks = syncResumeFooterLinks(content.footer_links, content.resume_pdf);

  if (htmlTitle != null) {
    out = applyHtmlTitle(out, htmlTitle);
  }
  if (includeBio) {
    out = replaceSlot(out, "bio", renderBio(content));
  }
  if (includeNotFound) {
    out = replaceSlot(out, "not-found", renderNotFound(content));
  }
  if (includeNowBuilding) {
    const nb = content.now_building;
    out = replaceSlot(out, "now-building-heading", renderNowBuildingHeading(nb));
    out = replaceSlot(out, "now-building-intro", renderNowBuildingIntro(nb));
    out = replaceSlot(out, "now-building-cards", renderNowBuildingCards(nb));
  }
  if (includeAvatar) {
    out = applyAvatar(out, content.avatar);
  }
  out = replaceSlot(out, "footer-links", renderFooterLinks(footerLinks));
  return out;
}

function copyAdminAssets(root, books) {
  const adminSource = path.join(root, "content", "admin");
  const adminDest = path.join(root, "public", "admin");
  fs.mkdirSync(adminDest, { recursive: true });
  for (const name of ["index.html", "config.yml"]) {
    fs.copyFileSync(path.join(adminSource, name), path.join(adminDest, name));
  }

  if (books.length) {
    // Populate the picker without putting CMS preferences in the generated snapshot.
    const options = books.map(({title, url}) => ({label: title, value: url}));
    const config = path.join(adminDest, "config.yml");
    fs.writeFileSync(config, fs.readFileSync(config, "utf8").replace(
      "options: [] # Hardcover titles", () => "options: " + JSON.stringify(options)));
    fs.writeFileSync(path.join(adminDest, "catalog.json"), JSON.stringify(
      books.map(({cover, ...book}) => book)));
  }
}

export function applyContent({ root = ROOT } = {}) {
  const content = loadValidatedSiteContent(
    path.join(root, "content", "site.yaml"),
    path.join(root, "content", "not-found.yaml"),
    path.join(root, "content", "now-building.yaml"),
  );
  const publicDir = path.join(root, "public");

  for (const name of HTML_TARGETS) {
    const filePath = path.join(publicDir, name);
    const html = fs.readFileSync(filePath, "utf8");
    fs.writeFileSync(
      filePath,
      applyContentToHtml(html, content, {
        includeBio: name === "index.html",
        includeNotFound: name === "404.html",
        includeAvatar: true,
        htmlTitle:
          name === "index.html"
            ? content.html_title
            : content.not_found.html_title,
      }),
    );
  }

  let books = [];
  const aiPath = path.join(publicDir, AI_HTML_TARGET);
  if (fs.existsSync(aiPath)) {
    const aiHtml = fs.readFileSync(aiPath, "utf8");
    const builtAi = applyContentToHtml(aiHtml, content, {
      includeNowBuilding: true,
      includeAvatar: true,
      htmlTitle: content.now_building.html_title,
    });
    fs.writeFileSync(aiPath, builtAi);

    const shelfFile = path.join(root, "content", "bookshelf.json");
    if (fs.existsSync(shelfFile)) {
      books = JSON.parse(fs.readFileSync(shelfFile, "utf8"));
      const settings = yaml.parse(fs.readFileSync(path.join(root, "content", "bookshelf.yaml"), "utf8"));
      const shelfDir = path.join(publicDir, "bookshelf");
      fs.mkdirSync(shelfDir, { recursive: true });
      fs.writeFileSync(path.join(shelfDir, "index.html"), renderBookshelf(builtAi, books, settings));
    }
  }

  copyAdminAssets(root, books);
  return content;
}
