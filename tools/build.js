#!/usr/bin/env node
// Tiny static-site build step. No dependencies — just Node's fs/path.
//
// What it does:
//   1. Copies frontend/ to dist/ at the repo root.
//   2. In every .html file, replaces <!-- @include NAME --> with the
//      contents of frontend/partials/NAME.html.
//   3. frontend/partials/ itself is not copied into dist/ — it's build-time
//      only, nothing there is meant to be requested directly by a browser.
//
// Usage:
//   node tools/build.js          one-off build
//   node tools/build.js --watch  rebuild automatically on any change under frontend/
//
// backend/main.py serves dist/ — run this at least once before starting the
// backend, and again after every change to frontend/ (or just use --watch).

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'frontend');
const OUT = path.join(ROOT, 'dist');
const PARTIALS_DIR = path.join(SRC, 'partials');
const INCLUDE_RE = /<!--\s*@include\s+([\w-]+)\s*-->/g;

function readPartial(name) {
  const file = path.join(PARTIALS_DIR, `${name}.html`);
  if (!fs.existsSync(file)) {
    throw new Error(`@include ${name} — no such partial at ${path.relative(ROOT, file)}`);
  }
  return fs.readFileSync(file, 'utf8').replace(/\n$/, '');
}

function resolveIncludes(html) {
  return html.replace(INCLUDE_RE, (_match, name) => readPartial(name));
}

function copyDir(srcDir, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (entry.name === 'partials') continue; // build-time only, not served

    const srcPath = path.join(srcDir, entry.name);
    const outPath = path.join(outDir, entry.name);

    if (entry.isDirectory()) {
      copyDir(srcPath, outPath);
    } else if (entry.name.endsWith('.html')) {
      const raw = fs.readFileSync(srcPath, 'utf8');
      fs.writeFileSync(outPath, resolveIncludes(raw));
    } else {
      fs.copyFileSync(srcPath, outPath);
    }
  }
}

function build() {
  const started = Date.now();
  fs.rmSync(OUT, { recursive: true, force: true });
  copyDir(SRC, OUT);
  console.log(`[build] frontend/ -> dist/ (${Date.now() - started}ms)`);
}

build();

if (process.argv.includes('--watch')) {
  console.log('[build] watching frontend/ for changes...');
  let pending = null;
  fs.watch(SRC, { recursive: true }, () => {
    clearTimeout(pending);
    pending = setTimeout(() => {
      try {
        build();
      } catch (e) {
        console.error('[build] failed:', e.message);
      }
    }, 100); // debounce rapid-fire saves
  });
}
