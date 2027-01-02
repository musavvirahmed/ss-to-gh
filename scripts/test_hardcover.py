import unittest
from hardcover import read_shelf, colors, accent, Image


def row(i):
    return {"id": i, "status_id": 3, "privacy_setting_id": 1,
            "user_book_reads": [{"finished_at": "2025-03-01"}],
            "book": {"title": "Title", "slug": f"title-{i}", "image": None,
                     "cached_contributors": [{"author": {"name": "Author"}}]}}


def api(rows, username="musavvir"):
    def query(_, variables):
        if not variables:
            return {"me": [{"username": username, "id": 10}]}
        assert variables["user"] == 10
        start = variables["after"]
        return {"user_books": rows[start:start+50]}
    return query


class ShelfTests(unittest.TestCase):
    def test_paged(self):
        rows = [row(i) for i in range(1, 103)]
        rows[0]["status_id"] = 2
        rows[1]["user_book_reads"] = []
        books = read_shelf(api(rows))
        self.assertEqual(len(books), 102)
        self.assertNotIn("finished", books[0][0])
        self.assertEqual(books[1][0]["finished"], "2025-03-01")
        self.assertIsNone(books[-1][0]["finished"])

    def test_rejects_bad_data(self):
        for query in [api([]), api([row(1)], "other"), api([{**row(1), "privacy_setting_id": 3}]),
                      api([row(1), row(1)]), api([row(1), {**row(2), "book": row(1)["book"]}])]:
            with self.assertRaises(ValueError):
                read_shelf(query)

    def test_palette_and_cache(self):
        image = Image.new("RGB", (96, 144), "#fff7eb")
        image.paste("#155591", (20, 20, 70, 80))
        self.assertEqual(accent(image), ("#fff7eb", "#155591"))
        book = read_shelf(api([row(1)]))[0][0]
        old = {"cover": "https://assets.hardcover.app/a", "accent": "#fff7eb", "ink": "#155591"}
        self.assertEqual(colors((book, old["cover"]), {book["url"]: old}), {**book, **old})


if __name__ == "__main__":
    unittest.main()
