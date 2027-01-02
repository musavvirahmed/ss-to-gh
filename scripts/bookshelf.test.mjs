import yaml from "yaml";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderBookshelf } from "./lib/bookshelf.mjs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const ai = read("public/ai/index.html");
const sample = {
  title: "Test <book>: A & B",
  author: "A. Writer",
  url: "https://www.goodreads.com/book/show/1",
};

test("the built bookshelf links from the footer and uses the existing shell", () => {
  const snapshot = JSON.parse(read("content/bookshelf.json"));
  const settings = yaml.parse(read("content/bookshelf.yaml"));
  const html = read("public/bookshelf/index.html");
  assert.equal(html, renderBookshelf(ai, snapshot, settings));
  assert.match(html, /name="robots" content="noindex"/);
  assert.match(html, /rel="canonical" href="https:\/\/musavvir.info\/bookshelf\/"/);
  assert.match(html, /data-profile-photo-slot/);
  assert.match(html, /bookshelf\/bookshelf.css/);
  assert.match(html, /bookshelf\/bookshelf.js/);
  assert.doesNotMatch(html, /shelf-controls|book-details/);
  assert.doesNotMatch(html, /now-building-cards|Building with AI @/);
  const footer = html.match(/<nav id="content-footer-links"[^]*?<\/nav>/)[0];
  for (const file of ["public/index.html", "public/404.html", "public/ai/index.html"]) {
    assert.ok(read(file).includes(footer));
  }
  for (const book of snapshot) {
    const visible = !settings.hidden_books?.includes(book.url) &&
      (book.finished === undefined ? settings.show_current !== false : settings.show_finished !== false);
    assert.equal(html.includes('href="' + book.url + '"'), visible);
  }
});

test("the shelf only uses the /ai type styles", () => {
  const page = renderBookshelf(ai, [sample]);
  for (const style of ["title", "title-lead", "title-main", "card-p"]) {
    const className = `class="now-building-${style}"`;
    assert.ok(ai.includes(className));
    assert.ok(page.includes(className));
  }
  assert.doesNotMatch(read("public/bookshelf/bookshelf.css"),
    /(?:font[\w-]*|line-height|letter-spacing|text-transform)\s*:/i);
});

test("year groups link directly to Goodreads, current first and undated last", () => {
  const dated = (id, finished) => ({ ...sample, url: sample.url + id, finished });
  const html = renderBookshelf(ai, [
    dated(2, null), dated(3, "2018-01-03"), dated(4, "2024-06-07"), sample, dated(5, "2024-11-01"),
  ]);
  assert.deepEqual([...html.matchAll(/<div class="volume" id="book-(\d+)"/g)].map(m => m[1]),
    ["1", "15", "14", "13", "12"]);
  assert.equal(html.match(/role="group" aria-label="2024"/g).length, 1);
  assert.match(html, /role="group" aria-label="Currently reading"/);
  assert.match(html, /id="book-15">\s*<a class="book" href="https:\/\/www\.goodreads\.com\/book\/show\/15"/);
  assert.doesNotMatch(html, /undated|date unknown/i);
  assert.equal(html.match(/target="_blank" rel="noopener noreferrer" title="View/g).length, 5);
  assert.match(html, /Finished 7 June 2024/);
  assert.match(html, /Test &lt;book&gt;: A &amp; B/);
  assert.match(html, /<h2 class="now-building-title-main">Test &lt;book&gt;<\/h2>/);
  assert.match(renderBookshelf(ai, []), /Nothing on the shelf/);
});

test("malformed books fail the build", () => {
  for (const change of [{ url: "javascript:alert(1)" }, { author: "" }, { finished: "2023-02-29" }]) {
    assert.throws(() => renderBookshelf(ai, [{ ...sample, ...change }]));
  }
  assert.throws(() => renderBookshelf(ai, [sample, sample]), /duplicate/);
});

test("cover colours use contrasting ink and reject unsafe styles", () => {
  const page = accent => renderBookshelf(ai, [{ ...sample, accent }]);
  assert.match(page("#1a222d"), /--color: #1a222d; --ink: white/);
  assert.match(page("#fdf202"), /--color: #fdf202; --ink: black/);
  assert.doesNotMatch(page(undefined), /style="--color:/);
  assert.throws(() => page('#000000";'), /Invalid cover accent/);
});

test("Hardcover titles have safe links and stable IDs", () => {
  const book = { ...sample, url: "https://hardcover.app/books/test-title" };
  const page = renderBookshelf(ai, [book]);
  assert.match(page, /id="book-hc-test-title"/);
  assert.match(page, /Open on Hardcover in a new tab/);
  assert.throws(() => renderBookshelf(ai, [{ ...book, url: book.url + '" onclick="alert(1)' }]));
});

test("CMS shelf settings control headings, sections, dates and individual titles", () => {
  const finished = { ...sample, url: sample.url + "2", finished: "2024-06-07" };
  const page = settings => renderBookshelf(ai, [sample, finished], settings);
  const html = page({ heading: "My & yours", intro: "**Hello**", show_dates: false });
  assert.match(html, /My &amp; yours/);
  assert.match(html, /<strong>Hello<\/strong>/);
  assert.doesNotMatch(html, /Finished 7 June|aria-label="2024"/);
  assert.match(html, /aria-label="Currently reading"/);
  assert.doesNotMatch(page({ show_current: false }), /id="book-1"/);
  assert.doesNotMatch(page({ show_finished: false }), /id="book-12"/);
  assert.match(page({ hidden_books: [sample.url], show_finished: false }), /Nothing on the shelf/);
});

test("preview catalog and CMS title choices follow the Hardcover snapshot", () => {
  const books = JSON.parse(read("content/bookshelf.json"));
  const catalog = JSON.parse(read("public/admin/catalog.json"));
  assert.deepEqual(catalog, books.map(({ cover, ...book }) => book));
  const config = yaml.parse(read("public/admin/config.yml"));
  const shelf = config.collections[0].files.find(file => file.name === "bookshelf");
  assert.deepEqual(shelf.fields.find(field => field.name === "hidden_books").options,
    books.map(({ title, url }) => ({ label: title, value: url })));
});
