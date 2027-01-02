// applied in node here and in the dashboard page: patch(workerText, live)
function patch(s, live, PT, RC){
  const one=(a,b)=>{const n=s.split(a).length-1;if(n!==1)throw new Error(n+'x '+a.slice(0,60));s=s.replace(a,()=>b);};
  const q=live?'"':"'";
  one('async function physioApi(request, ctx) {','async function physioApi(request, ctx, env) {');
  one('return physioApi(request, ctx);','return physioApi(request, ctx, env);');
  if(live) one('    if (b.cached) return jres({ ok: true, miss: true });\n  }\n  const j = await fwd();','    if (b.cached) { const nm = await phNames(env, who, b); return jres(nm || { ok: true, miss: true }); }\n  }\n  const j = await fwd();');
  else one('    if (b.cached) return jres({ ok: true, miss: true });   // nothing kept yet: the page asks for fresh data next','    if (b.cached) { const nm = await phNames(env, who, b); return jres(nm || { ok: true, miss: true }); }');
  one(live?'  if (j.ok && (b.action !== "me" || j.status === "approved")) {':"  if (j.ok && (b.action !== 'me' || j.status === 'approved')) {",
      '  { const q = phKeep(env, who, b, j); if (b.action === "me" || !ctx) await q; else ctx.waitUntil(q); }\n'+(live?'  if (j.ok && (b.action !== "me" || j.status === "approved")) {':"  if (j.ok && (b.action !== 'me' || j.status === 'approved')) {"));
  if(live){
    one('if (p === "/na/api") return naDbApi(request, env, ctx);','if (p === "/na/api") return naDbApi(request, env, ctx); if (p === "/roster/api") return rosterApi(request, env, ctx);');
    one('CONFIG.app = CONFIG.app.replace("\' };", "\', NADB: \'/na/api\' };");','CONFIG.app = CONFIG.app.replace("\' };", "\', NADB: \'/na/api\' };"); CONFIG.roster = CONFIG.roster.replace("\' };", "\', COPY: \'/roster/api\' };");\n'+RC+'\n'+PT+'\n');
  } else {
    const a=s.indexOf('const RC_KEEP'),e=s.indexOf('async function rosterApi('); if(a<0||e<a)throw new Error('rc');
    const ra=RC.indexOf('const RC_KEEP'),re=RC.indexOf('async function rosterApi(');
    s=s.slice(0,a)+RC.slice(ra,re)+PT+'\n'+s.slice(e);
  }
  return s;
}
if(typeof module!=='undefined')module.exports=patch;
