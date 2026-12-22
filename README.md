# xcookies_x

xcookies_x is a static, mobile-first German shopping-list app for selecting Christmas
cookie recipes and aggregating their ingredients. It runs locally and can be deployed
to GitHub Pages.

## Features

- Select recipe batches and aggregate ingredients.
- Split shopping lists by Markdown hashtag.
- Scale ranges using the upper bound.
- Check pantry items and override shopping-list amounts.
- Copy or print a shopping list.
- Store uploaded recipes and app state in browser `localStorage`.
- Open repository recipes as rendered HTML in a new tab.
- Convert supported units and known cup measurements.

## Local development

Use Node.js 20 or newer.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The development command rebuilds repository
recipes before starting Vite.

Other commands:

```sh
npm test
npm run build
npm run preview
```

The production build is written to `dist/`.

## Recipe Markdown

Repository recipes are read from `assets/recipes/*.md` during the build. Recipes
may use Obsidian-style checklists or normal Markdown lists.

```md
# Mein Rezept

## Teig
#ingredients
- [ ] Mehl: 250 g
- [ ] Lebkuchengewürz: 2 TL
- [ ] Rum/Wasser: 2 EL
```

Basic rules:

- A hashtag starts a shopping-list category and continues until another hashtag or
  a recipe/section boundary, as supported by the parser.
- Ingredient entries use `Name, specifier: amount unit`.
- `-` and `*` lists are accepted.
- Obsidian checkbox syntax is optional.
- Indented lines are currently treated as notes and are not parsed as ingredients.
- Unknown or ambiguous ingredient lines produce parser warnings.
- A YAML front matter `title` has priority. Structural headings such as
  `Zutaten`, `Zeiten`, `Zubereitung`, and `Notizen` do not become recipe titles.
- If no explicit/usable heading or title exists, the filename is used.

Users can also upload or paste Markdown in the app. Uploaded recipes remain in
browser `localStorage`. Reset clears selections and persisted pantry/amount state;
uploaded recipes remain until removed explicitly.

## Units

The app preserves source units where possible and aggregates exact compatible units.
Metric equivalents for `g/kg` and `ml/l` are supported.

Additional conventions:

- `MSp` is expanded and converted to `0.5 TL` when combined with teaspoon amounts.
- `Päckchen` and unknown units require a number and are not guessed.
- Supported cup conversions are configured in the app. Unknown cup ingredients
  remain unconverted.
- Known dry cups use grams; oil uses millilitres; honey uses grams.

Cup conversion is approximate and shown with a note where applicable.

## GitHub Pages

The repository is expected at:

`https://t-pi.github.io/xcookies_x/`

The deployment workflow is
[`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml).

After pushing `main`:

1. Open the repository on GitHub.
2. Go to **Settings** → **Pages**.
3. Set **Source** to **GitHub Actions**.
4. Run or wait for **Deploy GitHub Pages** under **Actions**.

The workflow uses Node.js 24, `npm ci`, `npm run build`, and the GitHub Pages
artifact/deploy actions. If the repository or GitHub account is renamed, update
the `base` setting in `vite.config.js`.

For a custom domain, configure that domain in GitHub Pages and change Vite's base
from `/xcookies_x/` to `/` in `vite.config.js`.

## Versioning

This project follows Semantic Versioning (SemVer):

- `MAJOR` for incompatible changes.
- `MINOR` for backwards-compatible features.
- `PATCH` for backwards-compatible fixes.

The source of truth is `package.json`/`package-lock.json`. When preparing a release,
also update [CHANGELOG.md](CHANGELOG.md), and tag it:

```sh
git tag -a v1.0.0 -m "v1.0.0"
git push origin v1.0.0
```

## Contributing

Before opening a pull request or publishing a release:

```sh
npm test
npm run build
```

Record user-visible changes under the Unreleased section of [CHANGELOG.md](CHANGELOG.md).
