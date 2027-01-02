# Scripts

This folder contains build helpers, smoke checks, and unit tests for the static site.

Edit page copy in [`content/`](../content/). These scripts bake that copy into `public/` and check the result.

## Commands

| npm script | What it does |
| ---------- | ------------ |
| `npm run apply-content` | Writes `content/*.yaml` into HTML slots under `public/`. Cloudflare Pages runs this on every build. |
| `npm run init-content-slots` | Adds or repairs HTML content markers. Safe to run more than once. |
| `npm run serve:public` | Serves `public/` locally. Serves custom `404.html` and maps `/home` to the homepage. |
| `npm test` | Runs content smoke, unit tests, and the avatar geometry smoke. |

## Files

| Path | Role                                                                            |
| ---- | ------------------------------------------------------------------------------- |
| `apply-content.mjs` | Entry point for the content bake.                                |
| `init-html-content-slots.mjs` | One-time (or post-promote) HTML slot surgery.          |
| `serve-public.py` | Local preview server for `public/`.                                |
| `content-smoke.mjs` | Schema, bake idempotency, and HTML assertions.                   |
| `avatar-geometry-smoke.mjs` | Playwright check that the profile photo stays square.    |
| `site-content.test.mjs` | Unit tests for the content library.                          |
| `interactive-profile-photo.test.mjs` | Unit tests for the interactive portrait script. |
| `lib/` | Shared content bake and validation code.                                      |
| `templates/` | CSS and markup pieces used by the scripts.                              |

## Usual flow

```bash
npm run apply-content
npm test
npm run serve:public
```

After you change slot structure in the HTML, run `npm run init-content-slots`, then apply content again.

## Refreshing the bookshelf

The Sync bookshelf GitHub Action runs on Mondays at 05:17 UTC and supports
manual runs on main. Set the repository Actions secret `HARDCOVER_TOKEN`
from https://hardcover.app/account/api. Replace it if it expires or is revoked.
The token belongs only in GitHub Secrets.

The script accepts @musavvir’s public currently reading and finished books.
Hardcover replaces the initial Goodreads snapshot on the first successful sync.
Reading dates come from the most recent completed read. A missing date stays
blank. Only selected metadata, cover references and sampled colours are saved.
No requests to Hardcover are needed in visitors’ browsers.

An empty response, wrong account, unexpected privacy status, invalid record or
failed build stops publication. Removing a book or making it private removes
it at the next successful sync. Previous public versions remain in Git history.
Unchanged snapshots skip publication. The Action updates the shelf data, HTML,
preview catalog and CMS title picker. The existing Cloudflare Pages integration deploys main.

Run `python3 -B scripts/test_hardcover.py` with Pillow installed for offline
fixture tests and `node --test scripts/bookshelf.test.mjs` for rendering tests.
