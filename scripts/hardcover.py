"""Build the public shelf from @musavvir. Credentials only go to the GraphQL API."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from io import BytesIO
import json
import os
import re
from urllib.request import Request, urlopen
from urllib.error import URLError

from cover_colors import SNAPSHOT, Image, accent

API = "https://api.hardcover.app/v1/graphql"
QUERY = """
query Shelf($user: Int!, $after: Int!) {
  user_books(where: {user_id: {_eq: $user}, id: {_gt: $after},
    status_id: {_in: [2,3]}, privacy_setting_id: {_eq: 1}},
    order_by: {id: asc}, limit: 50) {
    id status_id privacy_setting_id
    user_book_reads(where: {finished_at: {_is_null: false}},
                    order_by: {finished_at: desc}, limit: 1) { finished_at }
    book { title slug cached_contributors image { url } }
  }
}
"""


def graphql(query, variables):
    token = re.sub(r"^Bearer\s+", "", os.environ["HARDCOVER_TOKEN"].strip(), flags=re.I)
    payload = json.dumps({"query": query, "variables": variables}).encode()
    request = Request(API, data=payload, headers={
        "Authorization": "Bearer " + token, "Content-Type": "application/json",
        "User-Agent": "musavvir.info bookshelf/1.0"})
    with urlopen(request, timeout=30) as response:
        result = json.load(response)
    if result.get("errors"):
        # Never log account data or authentication details.
        for error in result["errors"]:
            print("GraphQL error:", error.get("extensions", {}).get("path", "unknown field"))
        raise ValueError("Hardcover returned GraphQL errors")
    return result["data"]


def read_shelf(query=graphql):
    me, = query("query Account { me { id username } }", {})["me"]
    if me["username"].lower() != "musavvir":
        raise ValueError("Wrong Hardcover account")
    after = 0
    books = {}
    while True:
        rows = query(QUERY, {"user": me["id"], "after": after})["user_books"]
        if not isinstance(rows, list):
            raise ValueError("Incomplete Hardcover response")
        if not rows:
            break
        for row in rows:
            if row["id"] <= after or row["privacy_setting_id"] != 1 or row["status_id"] not in (2, 3):
                raise ValueError("Unexpected shelf result")
            after = row["id"]
            source = row["book"]
            slug = source["slug"]
            if not re.fullmatch(r"[a-zA-Z0-9_-]+", slug) or slug in books:
                raise ValueError("Invalid or duplicate Hardcover slug")
            contributors = source["cached_contributors"] or []
            authors = [c["author"]["name"] for c in contributors
                       if c.get("author") and c.get("contribution") in (None, "", "Author")]
            book = {"title": source["title"].strip(), "author": ", ".join(authors) or "Unknown author",
                    "url": "https://hardcover.app/books/" + slug}
            if row["status_id"] == 3:
                reads = row["user_book_reads"]
                book["finished"] = date.fromisoformat(reads[0]["finished_at"][:10]).isoformat() if reads else None
            books[slug] = (book, (source["image"] or {}).get("url"))
    if not books:
        raise ValueError("Empty shelf. Retaining last published version.")
    return sorted(books.values(), key=lambda pair: pair[0].get("finished", "now") or "", reverse=True)


def colors(pair, cache):
    book, url = pair
    previous = cache.get(book["url"], {})
    if url and url == previous.get("cover") and previous.get("accent"):
        return {**book, **{k: previous[k] for k in ("cover", "accent", "ink")}}
    if url and re.fullmatch(r"https://assets\.hardcover\.app/[^\s]+", url):
        try:
            request = Request(url, headers={"User-Agent": "musavvir.info bookshelf/1.0",
                                            "Accept": "image/jpeg,image/png,image/webp,image/*"})
            with urlopen(request, timeout=12) as response:
                data = response.read(8_000_001)
            if len(data) <= 8_000_000:
                with Image.open(BytesIO(data)) as image:
                    book["accent"], book["ink"] = accent(image)
                    book["cover"] = url
                    return book
        except (URLError, OSError, ValueError, Image.DecompressionBombError) as error:
            print("Cover unavailable, retrying next sync:", getattr(error, "code", type(error).__name__))
    return {**book, **{k: previous[k] for k in ("cover", "accent", "ink") if k in previous}}


if __name__ == "__main__":
    pairs = read_shelf()
    cache = {b["url"]: b for b in json.loads(SNAPSHOT.read_text())}
    with ThreadPoolExecutor(max_workers=3) as pool:
        books = list(pool.map(lambda pair: colors(pair, cache), pairs))
    print(f"Fetched {len(books)} public books, {sum('accent' in b for b in books)} cover palettes.")
    temporary = SNAPSHOT.with_suffix(".tmp")
    temporary.write_text(json.dumps(books, ensure_ascii=False, indent=2) + "\n")
    temporary.replace(SNAPSHOT)
