// patch(workerText, text of worker-proc-names.js, text of worker-na-db.js) -> new worker text (test or live)
function patchNames(s, PN, NA){
  const one = (re, f) => { const n = (s.match(new RegExp(re.source, 'g')) || []).length; if (n !== 1) throw new Error(n + 'x ' + re.source.slice(0, 60)); s = s.replace(re, f); };
  one(/async function procApi\(request, ctx\) \{/, () => PN + '\nasync function procApi(request, ctx, env) {');
  one(/return procApi\(request, ctx\);/, () => 'return procApi(request, ctx, env);');
  one(/\n  const first = await prFirst\(b, raw, ctx, fwdText\); if \(first\) return first;/, () => "\n  const first = await prFirst(b, raw, ctx, fwdText); if (first) return b.action === 'boot' ? pnBoot(env, ctx, b, first) : first;");
  // inside procApi, right before the cache copy of "me" is made
  const a = s.indexOf('async function procApi('), k = s.indexOf('const keep = (async () => {', a), e = s.indexOf('\n}', a);
  if (a < 0 || k < 0 || k > e) throw new Error('keep');
  s = s.slice(0, k) + 'await pnPerm(env, ctx, b, j);\n    ' + s.slice(k);
  // the NA names: the permission moves from the cache to D1
  // (the worker holds that code on ONE line, followed on the same line by the CONFIG lines, which stay; anything else is refused)
  const x = s.indexOf('\nconst ND_BR = ') + 1, z = s.indexOf('\n', x), old = s.slice(x, z), t = old.indexOf('CONFIG.app = CONFIG.app.replace('), c = NA.indexOf('const ND_BR = ');
  if (!x || z < 0 || c < 0 || t < 0 || !/async function naDbApi\(.*\}\s*$/.test(old.slice(0, t)) || s.split('async function naDbApi(').length !== 2) throw new Error('na');
  return s.slice(0, x) + NA.slice(c).trimEnd() + '\n' + old.slice(t) + s.slice(z);
}
if (typeof module !== 'undefined') module.exports = patchNames;
