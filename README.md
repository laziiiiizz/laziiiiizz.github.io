# Portfolio

The source of my portfolio site: six systems I built and tested, each with its results and its limits.

Two rules shape it:

- Every result on the site has a row in the evidence register, with its source, its date and its weak point.
- Every ring is a chart. One lobe is one test, and an open red lobe is a miss.

## Run it

Needs Node 22.23.4 or newer.

```
npm ci
npm run dev
```

Open http://localhost:4321. For the finished version:

```
npm run build
npm run preview
```

After `npm ci` it works without a connection. Fonts, images and scripts are all in this folder, and Astro's usage reports are switched off in `astro.config.mjs`.

## Check it

| Command | What it does |
|---|---|
| `npm run check` | Types, in strict mode |
| `npm run lint` | ESLint |
| `npm test` | Unit tests for the logic behind the demos |
| `npm run e2e` | Browser tests on desktop, phone, Firefox and WebKit. Run `npx playwright install` once first |
| `npm run links` | Opens every outside link, and compares each quoted line with the public file it comes from |
| `npm run measure -- load` | Loading, layout shift, input delay and weight |
| `npm run measure -- scroll` | Time between frames while scrolling |

The browser tests build the site first. If a preview is already running they use it, so build before you test.

What they cover:

- the demos, and what happens when a script, a font, an image or one drawing fails
- the same picture at every stop on the way down and on the way back
- the keyboard in both directions, automatic accessibility checks in both themes, text twice as large, wide spacing, low and narrow windows, and paper
- no console errors, no requests to other sites, no private data in the build, page weight
- every number on a project page: it needs a row in the evidence register, or a line in the test that says why not

## Where things are

| Folder | What is in it |
|---|---|
| `src/data` | The facts: projects, evidence, recorded runs |
| `src/lib` | Plain functions with unit tests: hashing, rules, geometry |
| `src/scripts` | One file for each moving scene |
| `src/components`, `src/layouts`, `src/pages` | The pages |
| `src/styles` | Colours, type and shared styles |
| `public` | Fonts, images and the résumé PDF |
| `scripts` | Puts the page head in order, makes the preview cards and the PDF, checks links, measures speed |
| `tests`, `e2e` | Unit tests and browser tests |

## How a scene works

1. The page ships complete as HTML and SVG. It reads fine without scripts.
2. If scripts run and motion is welcome, a scene takes over its section.
3. A scene is a function of the scroll position. Scroll back and the same pictures return in reverse order.
4. If a scene fails, the plain drawing in the page comes back and the controls that need the scene are hidden.
5. A scene stays in place only when all of it fits in the window. In a low window, or with large text, it scrolls like any other section.

There is no animation library. Drawings use canvas and WebGL, and the 3D land on the Syracuse page is one shader over public elevation data.

## How a page loads

A page needs five files before its first picture: itself, one stylesheet, one font, one script, and a small start script that picks light or dark. Because the security policy is part of the page, Chrome asks for nothing behind the start script until it has run, so `scripts/head-order.mjs` moves it to the end of the head after each build. All of them then load in one trip. The scenes follow, each in its own small file.

## Change something

- **A result:** change its row in `src/data/evidence.ts` first. Pages refer to rows by id, so a missing row fails the type check.
- **The résumé:** edit `src/pages/resume.astro`. Then build, preview, run `npm run files`, and build again. That remakes the PDF and the preview cards from the pages. `scripts/made-from.json` records the text they were made from, and a test fails when the pages have moved on.
- **The address:** set `SITE_URL` before building. It is used for the sitemap, canonical links and previews, and it is printed on the résumé, so run `npm run files` again after changing it.

## Forced versions

`overrides` in `package.json` replaces `css-what` and `domutils`. Astro's SVG optimiser asks for versions with published security advisories. Remove the two lines once `npm audit` is clean without them.

## Publish

`npm run build` writes plain files to `dist`. Any static host can serve them.

The workflow in `.github/workflows/site.yml` checks every push. It also looks for secrets in the whole history. It publishes to GitHub Pages only when it is started by hand from the Actions tab. Once a week, Dependabot proposes updates for the packages and the workflow.

Links start at the root of the address. On GitHub Pages the repository therefore has to be called `laziiiiizz.github.io`, or have a domain of its own.

## Credits

- Typefaces: Archivo and Martian Mono, SIL Open Font License. The licence texts are in `public/fonts`.
- Elevation data: US Geological Survey 3D Elevation Program, public domain.
