// Adds the /proc/tdelay test route to the test worker.js. Usage: node proc-tdelay-worker-patch.mjs worker.js snippet.js
import fs from 'fs';
const [, , wf, sf] = process.argv;
let s = fs.readFileSync(wf, 'utf8');
if (s.includes("'/proc/tdelay'")) { console.log('already patched'); process.exit(0); }
const a = "    if (p === '/proc/api' || p === '/app/proc/api') return procApi(request, ctx);\n";
if (s.split(a).length !== 2) throw new Error('anchor count ' + (s.split(a).length - 1));
s = s.replace(a, a + fs.readFileSync(sf, 'utf8'));
fs.writeFileSync(wf, s); console.log('patched OK');
