// Adds PR #82 (proc photo thumbnails: action imgTicket + GET /proc/thumb) to a worker.js and sets PAGES_SHA.
// usage: node proc-thumbs-worker-patch.mjs worker.js snippet.js <PAGES_SHA>
import fs from 'fs';
const [f, sn, sha] = process.argv.slice(2);
let s = fs.readFileSync(f, 'utf8'); const add = fs.readFileSync(sn, 'utf8');
if (s.includes('async function procThumb') || s.includes("'imgTicket'")) throw new Error('already patched');
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error('anchor not found once: ' + a); s = s.replace(a, b); };
rep('async function procApi(request, ctx) {', add + 'async function procApi(request, ctx) {');
rep("  if (b.action === 'warmBranch') return prbWarm(b, ctx);\n", "  if (b.action === 'warmBranch') return prbWarm(b, ctx);\n  if (b.action === 'imgTicket') return imgTicket(b);\n");
rep("    if (p === '/proc/api' || p === '/app/proc/api') return procApi(request, ctx);\n", "    if (p === '/proc/api' || p === '/app/proc/api') return procApi(request, ctx);\n    if ((p === '/proc/thumb' || p === '/app/proc/thumb') && request.method === 'GET') return procThumb(request, url, ctx);\n");
if (sha) { const m = s.match(/const PAGES_SHA = '([0-9a-f]{40})';/); if (!m) throw new Error('PAGES_SHA not found'); console.log('PAGES_SHA ' + m[1] + ' -> ' + sha); s = s.replace(m[0], `const PAGES_SHA = '${sha}'; // 14/12/69 21:xx: proc photo thumbnails (PR #82) live, Note approved. rollback PAGES_SHA = ${m[1]}`); }
fs.writeFileSync(f, s); console.log('patched ' + f);
