import { applyHtmlTitle, escapeHtml } from "./html.mjs";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

function readingDate(finished) {
  if (finished === undefined) return { group: "Currently reading", label: "Currently reading" };
  if (finished === null) return { group: "Finished", label: "" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(finished) ||
      new Date(finished).toISOString().slice(0, 10) !== finished) {
    throw new Error("Expected an ISO finish date, null for undated, or omit for currently reading");
  }
  return { group: finished.slice(0, 4), label: "Finished " + dateFormat.format(new Date(finished)) };
}

const arrow = `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M5 19 19 5M5 5h14v14"/>
        </svg>`;

function coverStyle(accent, lettering) {
  if (accent === undefined) return "";
  if (typeof accent !== "string" || !/^#[0-9a-f]{6}$/i.test(accent)) throw new Error("Invalid cover accent");
  // Choose whichever of white and black has the higher WCAG contrast ratio.
  function brightness(hexColor) {
    const [r, g, b] = hexColor.slice(1).match(/../g).map(hex => {
    const c = parseInt(hex, 16) / 255;
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  });
    return .2126 * r + .7152 * g + .0722 * b;
  }
  const luminance = brightness(accent);
  if (typeof lettering === "string" && /^#[0-9a-f]{6}$/i.test(lettering)) {
    const ratio = (luminance + .05) / (brightness(lettering) + .05);
    if (Math.max(ratio, 1 / ratio) >= 4.5) return ` style="--color: ${accent}; --ink: ${lettering}"`;
  }
  const ink = (luminance + .05) ** 2 > .0525 ? "black" : "white";
  return ` style="--color: ${accent}; --ink: ${ink}"`;
}

function renderShelf(books) {
  if (!Array.isArray(books)) throw new Error("Expected a list of books");
  if (!books.length) return '<p class="now-building-intro">Nothing on the shelf right now.</p>';

  const groups = new Map();
  const ids = new Set();
  const sortKey = book => book.finished === undefined ? "now" : book.finished ?? "";
  const sorted = [...books].sort((a, b) => sortKey(b).localeCompare(sortKey(a)));

  for (const book of sorted) {
    if (!book.title?.trim() || !book.author?.trim()) throw new Error("Missing book title or author");
    const match = /^https:\/\/www\.goodreads\.com\/book\/show\/(\d+)(?:[.-][\w.-]+)?$/.exec(book.url);
    const hardcover = /^https:\/\/hardcover\.app\/books\/([a-zA-Z0-9_-]+)$/.exec(book.url);
    const id = hardcover ? "hc-" + hardcover[1] : match?.[1];
    if (!id || ids.has(id)) throw new Error("Invalid or duplicate book URL");
    const service = hardcover ? "Hardcover" : "Goodreads";
    ids.add(id);
    const { group, label } = readingDate(book.finished);
    const title = escapeHtml(book.title);
    const author = escapeHtml(book.author);
    const shortTitle = escapeHtml(book.title.split(": ")[0]);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(`<div class="volume" id="book-${id}"${coverStyle(book.accent, book.ink)}>
        <a class="book" href="${book.url}" target="_blank" rel="noopener noreferrer" title="View ${title} on ${service}"
            aria-label="${title} by ${author}. ${label ? label + ". " : ""}Open on ${service} in a new tab.">
          ${label ? `<span class="now-building-title-lead">${label}</span>` : ""}
          ${arrow}
          <div>
            <h2 class="now-building-title-main">${shortTitle}</h2>
            <p class="now-building-card-p">${author}</p>
          </div>
        </a>
      </div>`);
  }

  const shelves = Array.from(groups, ([group, volumes]) =>
    `<div role="group" aria-label="${group}">
      ${volumes.join("\n      ")}
    </div>`);
  return `<div class="books">${shelves.join("\n    ")}</div>`;
}

// Reuse the built /ai shell, including its font kit, interactive portrait and footer.
export function renderBookshelf(aiHtml, books) {
  const start = aiHtml.indexOf('<h1 class="now-building-title">');
  const endMarker = "<!-- /content:now-building-cards -->";
  const end = aiHtml.indexOf(endMarker);
  if (start < 0 || end < start) throw new Error("Cannot locate the /ai page body");
  const shell = aiHtml.slice(0, start) + "<!-- shelf -->" + aiHtml.slice(end + endMarker.length);
  return applyHtmlTitle(shell, "Bookshelf @ musavvir.info")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .replaceAll('content="https://musavvir.info/ai"', 'content="https://musavvir.info/bookshelf/"')
    .replace('href="https://musavvir.info/ai"', 'href="https://musavvir.info/bookshelf/"')
    .replace('href="#page"', 'href="/bookshelf/#page"')
    .replace('data-now-building="true"', 'data-bookshelf')
    .replace("</head>", '<meta name="robots" content="noindex"/>\n</head>')
    .replace('<meta name="description" content="" />',
      '<meta name="description" content="What I’m reading and books I’ve finished, by year."/>')
    .replace('<script src="highlights.js" defer></script>',
      '<link rel="stylesheet" href="bookshelf/bookshelf.css?v=10"/>\n<script src="bookshelf/bookshelf.js?v=10" defer></script>')
    .replace("<!-- shelf -->", () => `<h1 class="now-building-title">
            <span class="now-building-title-lead">On my</span>
            <span class="now-building-title-main">Bookshelf</span>
          </h1>
        </div>
        ${renderShelf(books)}`)
    .replace(/[ \t]+$/gm, "");
}
