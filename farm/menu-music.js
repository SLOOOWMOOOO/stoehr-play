// Main-menu soundtrack: the focused world plays its own music, crossfading as you swipe.
// Media elements stream (no big decoded buffers on old iPads) and are routed through
// Web Audio gains, because HTMLMediaElement.volume is read-only on iPad.
export function createMenuMusic({ getCtx, getBus }) {
  const tracks = new Map();
  let want = null, level = 0.35, fast = false;
  function track(src) {
    let t = tracks.get(src);
    if (!t) { const el = new Audio(src); el.loop = true; el.preload = 'none'; t = { el, gain: null, stop: 0 }; tracks.set(src, t); }
    const ctx = getCtx(), bus = getBus();
    if (ctx && bus && !t.gain) {
      try { const g = ctx.createGain(); g.gain.value = 0; ctx.createMediaElementSource(t.el).connect(g).connect(bus); t.gain = g; } catch (e) { console.warn('menu music', e); }
    }
    return t;
  }
  function apply() {
    const ctx = getCtx(); if (!ctx || !getBus()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime, target = document.hidden ? null : want;
    for (const [src, t] of tracks) {
      if (src === target || !t.gain) continue;
      t.gain.gain.cancelScheduledValues(now); t.gain.gain.setTargetAtTime(0, now, fast ? .08 : .35);
      clearTimeout(t.stop); t.stop = setTimeout(() => { if (want !== src || document.hidden) t.el.pause(); }, fast ? 500 : 1800);
    }
    if (!target) return;
    const t = track(target); if (!t.gain) return;
    clearTimeout(t.stop);
    if (t.el.paused) t.el.play().catch(() => {});
    t.gain.gain.cancelScheduledValues(now); t.gain.gain.setTargetAtTime(level, now, .5);
  }
  document.addEventListener('visibilitychange', apply);
  return {
    // src = track to play (null = silence); quick = leaving the menu, fade out fast
    set(src, { volume = 0.35, quick = false } = {}) { want = src || null; level = volume; fast = quick; apply(); },
    // call from a user gesture: browsers only start audio after one
    kick: apply,
  };
}
