// patch(workerText, text of worker-pt-pages.js) -> new worker text (test or live)
function patchPages(s, PP){
  const one = (re, f) => { const n = (s.match(new RegExp(re.source, 'g')) || []).length; if (n !== 1) throw new Error(n + 'x ' + re.source.slice(0, 60)); s = s.replace(re, f); };
  one(/  if \(b\.action === ['"]logs['"] \|\| b\.action === ['"]staff['"]\) return phSum\(b, raw, ctx\);/, (m) => "  if (b.action === 'branchPages') return phPages(b, ctx);\n" + m);
  one(/const j2? = await fwd\(\);\s*(?:\/\/[^\n]*\n\s*)?const pk = b\.action === ['"]savePlan['"] \? b\.key : b\.action === ['"]saveLog['"] \? b\.patient : ['"]{2};/, (m) => m + "\n    if (" + /^const (j2?) /.exec(m)[1] + "?.ok && (pk || b.action === 'editLog' && b.patient)) await phPagesDrop(pk || b.patient);");
  one(/async function physioApi\(request, ctx, env\) \{/, (m) => PP + '\n' + m);
  return s;
}
if (typeof module !== 'undefined') module.exports = patchPages;
