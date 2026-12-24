import { Input, Output, Conversion, BlobSource, BufferTarget, Mp4OutputFormat, MP4, QTFF, MATROSKA, WEBM } from 'mediabunny';
// Shrink a phone clip to 720p H.264 MP4 on the phone. Resolves null when shrinking is not possible or not worth it.
export async function shrink(file, o){
  o = o || {};
  const input = new Input({ source: new BlobSource(file), formats: [MP4, QTFF, WEBM, MATROSKA] });
  try{
    const v = await input.getPrimaryVideoTrack(), a = await input.getPrimaryAudioTrack();
    if (!v) return null;
    const dur = await input.computeDuration(), w = await v.getDisplayWidth(), h = await v.getDisplayHeight();
    const vb = o.bitrate || 1800000, short = o.short || 720;
    if (!(dur > 0) || file.size * 8 / dur < vb * 1.6) return null;
    const s = Math.min(1, short / Math.min(w, h)), ev = x => Math.max(2, Math.round(x * s / 2) * 2);
    const st = await v.computePacketStats(120);
    const vo = { codec: 'avc', width: ev(w), height: ev(h), fit: 'fill', bitrate: vb, keyFrameInterval: 2, forceTranscode: true };
    if (st.averagePacketRate > 33) vo.frameRate = 30;
    const target = new BufferTarget();
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
    const c = await Conversion.init({ input, output, video: t => t.id === v.id ? vo : { discard: true }, audio: t => a && t.id === a.id ? {} : { discard: true }, showWarnings: false });
    if (!c.isValid || !c.utilizedTracks.includes(v) || (a && !c.utilizedTracks.includes(a))) return null;
    let last = Date.now(), stalled = false;
    c.onProgress = p => { last = Date.now(); if (o.onProgress) o.onProgress(p); };
    const tick = setInterval(() => {
      if (document.visibilityState !== 'visible') last = Date.now();
      if ((o.cancelled && o.cancelled()) || Date.now() - last > 25000) { stalled = true; c.cancel().catch(() => {}); }
    }, 1000);
    try{ await c.execute(); } finally { clearInterval(tick); }
    if (stalled || !target.buffer || target.buffer.byteLength > file.size * 0.8) return null;
    return new File([target.buffer], 'video.mp4', { type: 'video/mp4' });
  } finally { try{ input.dispose(); }catch(e){} }
}
