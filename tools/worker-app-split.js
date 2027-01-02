// 2/1/70: /app/ is one 1.3 MB page sent again on every opening. The worker cuts its one <style> and its last <script> into
// /app/b/<version>.css and .js, which the phone keeps for a year; only the small rest is asked for each time. A new version = a new address.
// No resident data in these files: data comes only after LINE sign-in.
const appCut = (h) => {
  const a = h.indexOf('<style>'), b = h.indexOf('</style>', a), d = h.lastIndexOf('</script>'), c = h.indexOf('<script>', h.lastIndexOf('</script>', d - 1));
  if (a < 0 || b < a || c < b || d < c || d - c < 200000) return null;
  const no = "document.body.insertAdjacentHTML('beforeend','<p style=&quot;padding:24px;font:18px system-ui;text-align:center&quot;>เน็ตไม่เสถียร โหลดหน้าไม่ครบ<br><a href=&quot;&quot;>แตะเพื่อลองใหม่</a></p>')";
  return { css: h.slice(a + 7, b), js: h.slice(c + 8, d), html: (v) => h.slice(0, a) + '<link rel="stylesheet" href="/app/b/' + v + '.css"><link rel="preload" as="script" href="/app/b/' + v + '.js">' + h.slice(b + 8, c) + '<script src="/app/b/' + v + '.js" onerror="' + no + '"></' + 'script>' + h.slice(d + 9) };
};
if (typeof module !== 'undefined') module.exports = { appCut };
