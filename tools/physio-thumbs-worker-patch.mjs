// Adds physio photo thumbnails (action imgTicket + GET /physio/thumb) to a worker.js; optional PAGES_SHA.
// usage: node physio-thumbs-worker-patch.mjs worker.js snippet.js [PAGES_SHA]
import fs from 'fs';
const [f, sn, sha] = process.argv.slice(2);
let s = fs.readFileSync(f, 'utf8'); const add = fs.readFileSync(sn, 'utf8');
if (s.includes('async function physioThumb')) throw new Error('already patched');
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error('anchor not found once: ' + a); s = s.replace(a, b); };
rep('async function physioApi(request, ctx) {', add + 'async function physioApi(request, ctx) {');
rep("  try { raw = await request.text(); b = JSON.parse(raw); } catch (e) { return jres({ ok: false, error: 'bad request' }, 400); }\n  if (b.action === 'warmBranch') return phbWarm(b, ctx);\n",
    "  try { raw = await request.text(); b = JSON.parse(raw); } catch (e) { return jres({ ok: false, error: 'bad request' }, 400); }\n  if (b.action === 'warmBranch') return phbWarm(b, ctx);\n  if (b.action === 'imgTicket') return phImgTicket(b);\n");
rep("    if (p === '/physio/api') return physioApi(request, ctx);\n", "    if (p === '/physio/api') return physioApi(request, ctx);\n    if ((p === '/physio/thumb' || p === '/app/physio/thumb') && request.method === 'GET') return physioThumb(request, url, ctx);\n");
if (sha) { const m = s.match(/const PAGES_SHA = '([0-9a-f]{40})';/); if (!m) throw new Error('PAGES_SHA not found'); console.log('PAGES_SHA ' + m[1] + ' -> ' + sha); s = s.replace(m[0], `const PAGES_SHA = '${sha}'; // physio thumbnails live, Note approved. rollback PAGES_SHA = ${m[1]}`); }
fs.writeFileSync(f, s); console.log('patched ' + f);
