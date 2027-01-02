// patch(workerText, text of worker-proc-first.js) -> new worker text (test or live)
function patchFirst(s, PF){
  const one = (re, f) => { const n = (s.match(new RegExp(re.source, 'g')) || []).length; if (n !== 1) throw new Error(n + 'x ' + re.source.slice(0, 60)); s = s.replace(re, f); };
  one(/async function procApi\(request, ctx\) \{/, (m) => PF + '\n' + m);
  one(/  const isPt = b\.action === ['"]patient['"] && b\.key;\n  if \(isPt && b\.cached\) \{\n    const who = await verifyLine\(b\.idToken\);\n    const m = who && \(?await prMayShare/, (m) => "  const first = await prFirst(b, raw, ctx, fwdText); if (first) return first;\n" + m);
  one(/j: \{ status: j\.status, role: j\.role, branches: j\.branches \}/, () => 'j: { status: j.status, name: j.name, role: j.role, branches: j.branches }');
  one(/  if \(pk && ok\) await prbDropAll\(phBranch\(pk\)\);/, (m) => m + '\n  if (ok) await prFirstOld(b);');
  return s;
}
if (typeof module !== 'undefined') module.exports = patchFirst;
