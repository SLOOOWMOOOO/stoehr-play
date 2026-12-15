// ACTION audio: dynamic trap score, gunshots, reload, zombie voices.
// Three user buses (Sounds / Musik / Schüsse) -> soft limiter -> speakers.
// Music: one seamless trap loop through a low-pass filter. When the room is quiet
// only the deep 808s come "through the walls"; as zombies close in, the player
// fires or health drops, the filter opens and the beat hits at full width.
const BASE = './assets/action/';
const FILES = {
  shot: ['shot1', 'shot2', 'shot3', 'shot4'], reload: ['reload'], empty: ['empty'],
  groan: ['z_groan1', 'z_groan2', 'z_groan3', 'z_groan4'], attack: ['z_attack1', 'z_attack2'],
  hurt: ['z_hurt1', 'z_hurt2', 'z_hurt3'], death: ['z_death1', 'z_death2'],
};
const MUSIC = 'trap', MUSIC_FALLBACK = 'ambient';
const cache = new Map(); // decoded buffers survive between rounds

export function volumeGain(v) { return Math.pow((v ?? 80) / 80, 2); }

export function createActionAudio(ctx, settings) {
  const out = ctx.createDynamicsCompressor();
  out.threshold.value = -10; out.knee.value = 8; out.ratio.value = 4; out.attack.value = .003; out.release.value = .2;
  out.connect(ctx.destination);
  const bus = {};
  for (const k of ['music', 'sfx', 'shots']) { bus[k] = ctx.createGain(); bus[k].connect(out); }
  // dynamic music chain: source -> low-pass -> intensity gain -> fade -> music bus
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340; lp.Q.value = 1.1;
  const level = ctx.createGain(); level.gain.value = .72;
  const fade = ctx.createGain(); fade.gain.value = 0;
  lp.connect(level).connect(fade).connect(bus.music);
  const last = {};
  let musicSrc = null, alive = true, groans = 0, intensity = 0, dip = 0, sent = -1;

  function decode(ab) { return new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)); }
  async function load(name) {
    if (cache.has(name)) return cache.get(name);
    const p = fetch(BASE + name + '.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(decode)
      .catch(e => { cache.delete(name); console.warn('audio', name, e); return null; });
    cache.set(name, p); return p;
  }
  // music first so the room is never silent, then everything else
  load(MUSIC).then(buf => buf || load(MUSIC_FALLBACK)).then(startMusic);
  Promise.all(Object.values(FILES).flat().map(load));

  function setVolumes() {
    const t = ctx.currentTime;
    const sfxOn = settings.sfx !== false, musOn = settings.music !== false;
    bus.music.gain.setTargetAtTime(musOn ? .6 * volumeGain(settings.volMusic) : 0, t, .08);
    bus.sfx.gain.setTargetAtTime(sfxOn ? volumeGain(settings.volSfx) : 0, t, .05);
    bus.shots.gain.setTargetAtTime(sfxOn ? .8 * volumeGain(settings.volShots) : 0, t, .05);
  }
  setVolumes();

  function startMusic(buf) {
    if (!alive || !buf || musicSrc) return;
    musicSrc = ctx.createBufferSource(); musicSrc.buffer = buf; musicSrc.loop = true; // loop is baked seamless
    musicSrc.connect(lp); musicSrc.start();
    fade.gain.setValueAtTime(0, ctx.currentTime); fade.gain.linearRampToValueAtTime(1, ctx.currentTime + 3);
  }

  // Called every frame with the raw threat (0..1). Fast attack, slow release.
  function updateMusic(target, dt) {
    target = Math.max(0, Math.min(1, target));
    const rate = target > intensity ? 1.6 : .3;
    intensity += (target - intensity) * Math.min(1, dt * rate * 3);
    dip = Math.max(0, dip - dt * 1.4);
    const i = intensity * (1 - dip * .85);
    const q = Math.round(i * 60) / 60; // only touch the graph when it audibly changes
    if (q === sent) return; sent = q;
    const t = ctx.currentTime;
    lp.frequency.setTargetAtTime(340 * Math.pow(18000 / 340, Math.pow(q, 1.15)), t, .12);
    lp.Q.setTargetAtTime(1.1 - q * .4, t, .2);
    level.gain.setTargetAtTime(.72 + q * .28, t, .15);
  }

  function pick(kind) {
    const list = FILES[kind]; let i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && i === last[kind]) i = (i + 1) % list.length;
    last[kind] = i; return list[i];
  }
  async function play(kind, { to = 'sfx', gain = 1, rate = 1, pan = 0, onEnd = null } = {}) {
    if (!alive || ctx.state === 'closed') return;
    const buf = await load(pick(kind)); if (!buf || !alive) return;
    const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = gain;
    let node = src.connect(g);
    if (ctx.createStereoPanner && pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); node = node.connect(p); }
    node.connect(bus[to]); src.onended = onEnd; src.start();
  }
  // distance falloff + left/right pan relative to the camera's right vector
  function spatial(pos, listener, right) {
    const dx = pos.x - listener.x, dz = pos.z - listener.z, d = Math.hypot(dx, dz);
    const gain = d > 30 ? 0 : 1 / (1 + Math.pow(d / 3.4, 1.3));
    const pan = right ? (dx * right.x + dz * right.z) / Math.max(d, 1) * .75 : 0;
    return { gain, pan, d };
  }

  return {
    setVolumes, updateMusic,
    get intensity() { return intensity; },
    // getting hit muffles the beat for a moment, like a ringing ear
    hit() { dip = 1; sent = -1; },
    // round over: let the beat sink away; a new round brings it back
    endRound() { fade.gain.setTargetAtTime(.25, ctx.currentTime, .6); },
    newRound() { intensity = 0; dip = 0; sent = -1; fade.gain.setTargetAtTime(1, ctx.currentTime, .5); },
    shot() { play('shot', { to: 'shots', gain: .85 + Math.random() * .15, rate: .96 + Math.random() * .08 }); },
    reload() { play('reload', { gain: .9 }); },
    empty() { play('empty', { gain: .7 }); },
    zombie(kind, pos, listener, right) {
      const s = spatial(pos, listener, right); if (s.gain < .02) return;
      if (kind === 'groan') { if (groans >= 3) return; groans++; }
      play(kind, { gain: s.gain * (kind === 'groan' ? .75 : 1), pan: s.pan, rate: .9 + Math.random() * .2, onEnd: kind === 'groan' ? () => groans-- : null });
    },
    dispose() { alive = false; try { musicSrc?.stop(); } catch {} out.disconnect(); },
  };
}
