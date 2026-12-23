# onurbarut.github.io

Personal site for **Onur Barut, PhD** — Lead Machine Learning Engineer (Applied AI, GenAI & Search).
Live at [onurbarut.github.io](https://onurbarut.github.io).

A static portfolio (`index.html`), a blog under `blog/`, and the **Wizardic Quest** browser game under `games/`.

## No build step

Plain HTML, CSS and JavaScript — no Jekyll, no bundler, no framework, no dependencies.
The empty `.nojekyll` file tells GitHub Pages to serve the files as they are.
Editing a file and pushing it *is* the deploy.

## Preview locally

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Use HTTP for local previews so directory URLs such as `/blog/` resolve to their `index.html` pages and the game’s modules load normally.

Handy while testing: `?theme=light` or `?theme=dark` forces a palette for one page load,
overriding both the saved choice and the OS preference. It is never written to storage.

## Layout

```
index.html                 portfolio and latest blog post
404.html                   not-found page, same styling
blog/index.html            blog archive, newest first
blog/<slug>/index.html     individual article
blog/feed.xml              RSS feed
assets/css/style.css       design tokens, light + dark palettes, print styles
assets/js/main.js          theme toggle, mobile nav, scroll-spy, scroll reveals
assets/img/onur.jpg        portrait
assets/img/favicon.svg     "OB" monogram
assets/Onur_Barut_CV.pdf   linked from the Download CV button
games/wizardic_quest/      HTML5 Canvas game (ES modules, no bundler)
robots.txt                 allow all
.nojekyll                  serve statically, do not run Jekyll
```

## Conventions worth keeping

- **Theme** — every colour is a CSS custom property. The dark palette is declared twice, under
  `@media (prefers-color-scheme: dark)` and under `:root[data-theme="dark"]`, so an explicit
  toggle wins in both directions. Contrast ratios for each token pair are documented at the top
  of `style.css`; keep them at or above 4.5:1 for body text.
- **Fonts** — the Google Fonts stylesheet loads asynchronously and the system fallback stacks
  carry the layout on their own. Nothing may depend on a webfont arriving.
- **Motion** — scroll reveals are opt-in: `main.js` adds `.has-reveal` only when motion is
  allowed *and* `IntersectionObserver` exists, so no-JS and reduced-motion visitors never meet
  a hidden element.
- **Budget** — CSS + JS together stay under 60 KB, and no third-party JavaScript ships.
- After editing the script, check it still parses: `node --check assets/js/main.js`.

## Updating current work

The Now section is a dated snapshot, not a launch history. When refreshing it,
update its date, the footer and the homepage sitemap date together. Keep project
claims grounded in confirmed details; add public product/repository links when
available. Teaching dates describe past work until a new term is confirmed.
The `/games/` landing page links to the playable Wizardic Quest prototype.

## Adding a blog post

1. Copy an existing `blog/<slug>/index.html` and choose a descriptive, stable slug. Update the title, description, canonical URL, article metadata, byline and date. The page uses the shared styles and theme toggle.
2. Create a public GitHub issue for the article following the format of [the first thread](https://github.com/onurbarut/onurbarut.github.io/issues/1). Keep the feedback CSS, script and section from the article template. Set the feedback link to the new issue URL and check that it opens the right thread.
3. Add a dated entry to the top of `blog/index.html` and `blog/feed.xml`. In the feed, use the canonical article URL as the link and GUID.
4. Add the article URL to `sitemap.xml` and refresh the archive’s modification date. Update the homepage’s latest-post link, summary and date. Keep the Now and footer dates aligned with the homepage sitemap date when refreshing that snapshot.
5. Preview the article, archive, feed and homepage locally. Check mobile layout, keyboard links and both themes before publishing.

## Reader feedback

Readers sign in on GitHub to comment or react to the opening issue. The blog
reads public counts and comments from the GitHub API as the section approaches
the viewport. No token is stored on the site. The thread link also works when
JavaScript is disabled or the API is rate-limited.

The blog displays 👍 ❤️ 🎉 🚀 and up to ten recent user comments as plain text.
It skips blank comments and bodies longer than 160 Unicode code points.
GitHub accepts longer comments and other reactions. Moderate the original
thread on GitHub, including deleting spam or locking a thread if needed.
