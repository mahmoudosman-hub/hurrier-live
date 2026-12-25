// Build index.html from src/app.jsx + src/template.html.
//
//   node src/build.mjs            writes ../index.html
//   node src/build.mjs --out FILE writes FILE instead
//
// Needs Node 18 or newer. Nothing else: the pinned Babel build is fetched once
// from unpkg and cached next to this script as babel.min.js (add it to
// .gitignore if you keep one). Set BABEL_PATH to use a local copy instead.

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BABEL_VERSION = "8.1.9";
const BABEL_URL = `https://unpkg.com/@babel/standalone@${BABEL_VERSION}/babel.min.js`;
const PLACEHOLDER = "__APP_JS__";

const args = process.argv.slice(2);
const outFlag = args.indexOf("--out");
const outPath = path.resolve(outFlag >= 0 ? args[outFlag + 1] : path.join(HERE, "..", "index.html"));

async function loadBabel() {
  const local = process.env.BABEL_PATH || path.join(HERE, "babel.min.js");
  if (!fs.existsSync(local)) {
    process.stderr.write(`fetching @babel/standalone ${BABEL_VERSION}\n`);
    const res = await fetch(BABEL_URL);
    if (!res.ok) throw new Error(`could not download Babel: HTTP ${res.status}`);
    fs.writeFileSync(local, Buffer.from(await res.arrayBuffer()));
  }
  const require = createRequire(import.meta.url);
  const Babel = require(local);
  if (Babel.version !== BABEL_VERSION) {
    throw new Error(`expected @babel/standalone ${BABEL_VERSION}, got ${Babel.version}`);
  }
  return Babel;
}

const Babel = await loadBabel();
const jsx = fs.readFileSync(path.join(HERE, "app.jsx"), "utf8");
const template = fs.readFileSync(path.join(HERE, "template.html"), "utf8");

if (!template.includes(PLACEHOLDER)) throw new Error(`template.html is missing ${PLACEHOLDER}`);

// These are the options @babel/standalone uses for an inline
// <script type="text/babel"> tag with no data-presets: preset "react" with the
// classic runtime, then "env" with no browser targets. Keeping them identical
// is what makes the built file byte-for-byte what the browser used to produce.
const { code } = Babel.transform(jsx, {
  filename: "Inline Babel script",
  presets: [["react", { runtime: "classic" }], "env"],
  targets: { browsers: undefined },
  sourceMaps: false,
});

const html = template.replace(PLACEHOLDER, code);
fs.writeFileSync(outPath, html);

const sha = (await import("crypto")).createHash("sha256").update(html).digest("hex");
process.stdout.write(`${outPath}\n${Buffer.byteLength(html)} bytes\nsha256 ${sha}\n`);
