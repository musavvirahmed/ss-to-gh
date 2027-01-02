# Content

This folder holds all the copy for [musavvir.info](https://musavvir.info/).

Whenever any content needs editing, it must happen from here. Do NOT directly edit the 'admin/index.html', 'ai/index.html', '404.html', or '/index.html' pages.

## Edit via the browser

Open [musavvir.info/admin](https://musavvir.info/admin/).

1. Choose **Sign in with Token**.
2. Use a GitHub [personal access token](https://github.com/settings/tokens) with `repo` scope on `musavvirahmed/ss-to-gh`.
3. Save. This commits the YAML in `content/` to `main`. Cloudflare rebuilds the site.

All four entries in **Site content** show unsaved edits in the Preview pane.
Select **Responsive Design Mode** next to Expand to switch between desktop,
tablet and mobile layouts.

In **Bookshelf**, edit the heading and introduction, toggle sections and dates,
or select individual titles to hide. Hidden titles remain in the public catalog.
Use Hardcover to change a book’s privacy or reading status. The weekly sync
updates the catalog and title picker separately from your display settings.

## Or, edit via YAML files

Edit [`site.yaml`](site.yaml), [`not-found.yaml`](not-found.yaml), [`now-building.yaml`](now-building.yaml), or [`bookshelf.yaml`](bookshelf.yaml). Then:

```bash
npm test
git add content/ public/
git commit -m "Update site content"
```

## Notes

- `html_title` is the title for the browser tab and for social previews. It is not the heading on the page.
- Put `{{location}}` in the first bio paragraph.
- Highlight phrases must match the bio text exactly.
- For a new résumé, put the PDF in `public/s/`. Then set `resume_pdf`. The footer Résumé link updates when you apply content.
- For a Building with AI card with no button, leave `cta_href` blank.

The Cloudflare Pages build command is `npm run apply-content`. The output directory is `public`.

After you change slot structure, run `npm run init-content-slots`. You can run that command more than once.
