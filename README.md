# Xevon

The Xevon website. Static HTML, CSS and JavaScript. There is no bot or API backend.

## Pages

- `xevon-site/index.html` — home, features and pricing
- `xevon-site/download/` — download page
- `xevon-site/account/` — account preview
- `xevon-site/buy.html` and `xevon-site/free.html` — key pages

## Run locally

```bash
node tools/serve-xevon.mjs
```

Open http://localhost:3000.

## Publish

The `Publish the Xevon site` workflow sends `xevon-site` to GitHub Pages.
In the repository, open Settings > Pages and set Source to **GitHub Actions**.
