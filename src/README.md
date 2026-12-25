# Dashboard source

`index.html` in the repo root is a **build output**. Do not edit it by hand: it is
compiled JavaScript, and any change made there is lost the next time it is built.

Edit `app.jsx` instead, then rebuild.

## Rebuild

    node src/build.mjs

That writes `../index.html` and prints the byte size and sha256. Needs Node 18 or
newer, nothing else. On the first run it downloads `@babel/standalone` 8.1.9 from
unpkg and caches it next to this script as `src/babel.min.js`; later runs reuse it.
Set `BABEL_PATH` to use a local copy instead, or `--out FILE` to write somewhere
other than the root `index.html`.

The same inputs always produce the same bytes, so the printed sha256 is a cheap way
to check a rebuild did not change anything unexpected.

## What the build does

`app.jsx` holds the whole dashboard: the JSX that used to sit inline in `index.html`
inside `<script type="text/babel">`. `template.html` holds everything around it, with
the single placeholder `__APP_JS__` where the compiled script goes.

The build compiles `app.jsx` with the exact options `@babel/standalone` used to use
for that inline tag: preset `react` with the classic runtime, then `env` with no
browser targets, no source maps. That is why the output matches what the browser was
producing when it compiled the page itself.

Babel is pinned to 8.1.9 on purpose. A different version can emit different helpers
and break that guarantee.

## Bumping the version

Four places, all of them plain text:

- `app.jsx`: `const APP_VERSION = "10.48";`
- `template.html`: the HTML comment on line 2, the `<title>`, and the loading text
  inside `#root`

Then rebuild.

## Other files

- `../index.html` is the live dashboard, built from this folder.
- `../test/index.html` is a copy of a build kept for trying changes before promoting
  them. It is not generated automatically; replace it with a build when needed.
- `../hurrier-tampermonkey.user.js` is the feeder that runs on the Hurrier page. It
  is not built from here.
