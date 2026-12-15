/* Hintergrundmusik für die Spiele: ein nahtloser Loop pro Welt, leise unter den Spielgeräuschen. */
window.gameMusic = (() => {
  let VOLUME = .32; const FADE = .9;
  let ctx = null, on = false, current = null, wanted = null;
  const buffers = {}, loading = {};

  function load(name) {
    if (buffers[name]) return Promise.resolve(buffers[name]);
    loading[name] ||= fetch('music/' + name + '.mp3')
      .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(data => new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail)))
      .then(b => (buffers[name] = b))
      .catch(e => { delete loading[name]; throw e; });
    return loading[name];
  }

  function fadeOut(track) {
    if (!track) return;
    const t = ctx.currentTime;
    track.gain.gain.cancelScheduledValues(t);
    track.gain.gain.setValueAtTime(track.gain.gain.value, t);
    track.gain.gain.linearRampToValueAtTime(0, t + FADE);
    try { track.source.stop(t + FADE + .05); } catch {}
  }

  async function play(name) {
    wanted = name;
    if (!on || !ctx) return;
    if (!name) { fadeOut(current); current = null; return; }
    if (current?.name === name) return;
    let buffer;
    try { buffer = await load(name); } catch { return; }
    if (wanted !== name || !on) return;
    fadeOut(current);
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = 0;
    source.connect(gain).connect(ctx.destination);
    const t = ctx.currentTime;
    source.start(t);
    gain.gain.linearRampToValueAtTime(VOLUME, t + FADE);
    current = { name, source, gain };
  }

  return {
    enable(value, audioContext) {
      on = !!value;
      if (audioContext) ctx = audioContext;
      if (!on) { if (ctx) fadeOut(current); current = null; }
    },
    play,
    volume(v) { VOLUME = v; if (current && ctx) current.gain.gain.setTargetAtTime(v, ctx.currentTime, .1); },
    stop() { wanted = null; if (ctx) fadeOut(current); current = null; },
  };
})();
document.addEventListener('visibilitychange', () => {
  // Im Hintergrund nichts abspielen
  if (document.hidden) window.gameMusic.stop();
});
