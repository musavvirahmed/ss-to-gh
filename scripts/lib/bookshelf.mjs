import { applyHtmlTitle, escapeHtml } from "../../public/admin/html.mjs";
import { renderShelf } from "../../public/admin/shelf.mjs";
import { renderNowBuildingIntro } from "../../public/admin/render.mjs";

// Reuse the built /ai shell, including its font kit, interactive portrait and footer.
export function renderBookshelf(aiHtml, books, settings = { lead: "On my" }) {
  const start = aiHtml.indexOf('<h1 class="now-building-title">');
  const endMarker = "<!-- /content:now-building-cards -->";
  const end = aiHtml.indexOf(endMarker);
  if (start < 0 || end < start) throw new Error("Cannot locate the /ai page body");
  const shell = aiHtml.slice(0, start) + "<!-- shelf -->" + aiHtml.slice(end + endMarker.length);
  return applyHtmlTitle(shell, settings.html_title ?? "Bookshelf @ musavvir.info")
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
      '<link rel="stylesheet" href="bookshelf/bookshelf.css?v=11"/>\n<script src="bookshelf/bookshelf.js?v=11" defer></script>')
    .replace("<!-- shelf -->", () => `<h1 class="now-building-title">
            ${!settings.lead ? "" : `<span class="now-building-title-lead">${escapeHtml(settings.lead)}</span>`}
            <span class="now-building-title-main">${escapeHtml(settings.heading ?? "Bookshelf")}</span>
          </h1>
        </div>
        ${renderNowBuildingIntro(settings)}
        ${renderShelf(books, settings)}`)
    .replace(/[ \t]+$/gm, "");
}
