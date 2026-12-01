// Puts the clips in rec/*.b64 into index.html between /*REC_START*/ and /*REC_END*/. Run: node soundlab/rec/embed.cjs
const fs = require('fs'), path = require('path');
const dir = __dirname, page = path.join(dir, '..', 'index.html');
const names = { ggIdle: 'ggidle', ggRev: 'ggrev', idle: 'idle', racing: 'racing' };
const body = Object.entries(names).map(([k, f]) => `${k}:'${fs.readFileSync(path.join(dir, f + '.b64'), 'utf8').trim()}'`).join(',\n');
const html = fs.readFileSync(page, 'utf8').replace(/\/\*REC_START\*\/[\s\S]*?\/\*REC_END\*\//, `/*REC_START*/\n${body}\n}/*REC_END*/`);
fs.writeFileSync(page, html.replace(/\/\*REC_END\*\/\}\/\*REC_END\*\//, '/*REC_END*/'));
