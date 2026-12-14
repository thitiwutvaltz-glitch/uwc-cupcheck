// Applies the PR 80 warmBranch block to a worker.js (test worker on the Mac). Usage: node proc-branch-worker-patch.mjs worker.js snippet.js
import fs from 'fs';
const [, , wf, sf] = process.argv;
let s = fs.readFileSync(wf, 'utf8'); const snip = fs.readFileSync(sf, 'utf8');
if (s.includes('prbWarm')) { console.log('already patched'); process.exit(0); }
const a = 'async function procApi(request, ctx) {';
if (s.split(a).length !== 2) throw new Error('procApi anchor count ' + (s.split(a).length - 1));
let i = s.indexOf(a); s = s.slice(0, i) + snip + s.slice(i);
i = s.indexOf(a);
const b = "  const isPt = b.action === 'patient' && b.key;";
const j = s.indexOf(b, i); if (j < 0) throw new Error('isPt anchor missing');
s = s.slice(0, j) + "  if (b.action === 'warmBranch') return prbWarm(b, ctx);\n" + s.slice(j);
const c = '  if (pk && ok) await cPut(await prGen(pk), { t: Date.now() }, PR_KEEP_S);';
if (s.split(c).length !== 2) throw new Error('prGen anchor count ' + (s.split(c).length - 1));
s = s.replace(c, c + '\n  if (pk && ok) await prbDropAll(phBranch(pk));');
fs.writeFileSync(wf, s); console.log('patched OK');
