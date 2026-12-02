// Turns the single-file preview build into a page fragment for a Claude artifact preview.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const html = readFileSync('dist-preview/index.html', 'utf8');
const head = html.match(/<head>([\s\S]*?)<\/head>/)[1];
const body = html.match(/<body>([\s\S]*?)<\/body>/)[1];
const keep = [...head.matchAll(/<title>[\s\S]*?<\/title>|<link[^>]*fonts[^>]*>|<style[^>]*>[\s\S]*?<\/style>|<script type="module"[^>]*>[\s\S]*?<\/script>/g)].map((m) => m[0]);
const title = keep.filter((s) => s.startsWith('<title'));
const rest = keep.filter((s) => !s.startsWith('<title') && !s.startsWith('<script'));
const scripts = keep.filter((s) => s.startsWith('<script')).map((s) => s.replace(' crossorigin', ''));
mkdirSync('artifact', { recursive: true });
writeFileSync('artifact/index.html', [...title, ...rest, body.trim(), ...scripts].join('\n'));
console.log('artifact/index.html', (readFileSync('artifact/index.html').length / 1024).toFixed(0), 'KB');
