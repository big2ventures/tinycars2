// Turns the configurator's one-file preview build into a page for a Claude artifact preview.
// Run from the repo root after the preview build: node configurator/scripts/artifact.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const html = readFileSync('configurator/dist-preview/index.html', 'utf8');
const head = html.match(/<head>([\s\S]*?)<\/head>/)[1];
const body = html.match(/<body>([\s\S]*?)<\/body>/)[1];
const keep = [...head.matchAll(/<title>[\s\S]*?<\/title>|<meta name="claude[^>]*>|<link[^>]*fonts[^>]*>|<style>[\s\S]*?<\/style>|<script type="module"[^>]*>[\s\S]*?<\/script>/g)].map((m) => m[0]);
const first = keep.filter((s) => s.startsWith('<title') || s.startsWith('<meta'));
const rest = keep.filter((s) => !first.includes(s) && !s.startsWith('<script'));
const scripts = keep.filter((s) => s.startsWith('<script')).map((s) => s.replace(' crossorigin', ''));
mkdirSync('configurator/artifact', { recursive: true });
writeFileSync('configurator/artifact/index.html', [...first, ...rest, body.trim(), ...scripts].join('\n'));
console.log('configurator/artifact/index.html', (readFileSync('configurator/artifact/index.html').length / 1024).toFixed(0), 'KB');
