"use strict";
export const Sound = (() => {
  let ctx, master, music, sfx, revIn, noiseBuf, timer, amb = null, started = false;
  let nextChord = 0, chordIdx = 0;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  // Chaque monde a sa propre musique : accords (notes MIDI) et notes de cloches
  const MOODS = {
    space:       { ch: [[50,57,61,64,66],[47,54,57,61,62],[43,50,54,59,61],[45,52,57,59,64]], bells: [74,76,78,81,83,86,88,90,93], gap: 8.5 },
    profil:      { ch: [[45,52,57,60,64],[41,48,53,57,64],[48,52,55,59,64],[43,50,55,59,62]], bells: [69,72,76,79,81,84,88], gap: 8 },
    experiences: { ch: [[48,55,59,62,64],[45,52,55,59,64],[41,48,52,57,60],[43,50,53,57,60]], bells: [76,79,83,84,88,91], gap: 6.5 },
    formation:   { ch: [[46,53,57,60,62],[43,50,53,57,60],[51,55,58,62,65],[41,48,53,55,60]], bells: [70,74,77,79,82,84,86], gap: 9 },
    competences: { ch: [[52,59,63,66,68],[49,56,59,63,66],[45,52,56,59,63],[47,54,59,61,66]], bells: [80,83,85,87,90,92,95], gap: 9 },
    associatif:  { ch: [[43,50,55,59,62],[48,55,59,62,64],[40,47,52,55,59],[50,54,57,62,64]], bells: [71,74,76,79,81,83,86], gap: 7 },
    passions:    { ch: [[53,57,60,64,67],[50,57,60,64,65],[46,53,57,60,62],[48,55,58,62,65]], bells: [72,76,77,79,81,84,88], gap: 7.5 },
    contact:     { ch: [[44,51,55,58,63],[41,48,51,56,60],[49,53,56,60,63],[51,55,58,61,65]], bells: [75,79,80,82,87,91], gap: 9.5 },
  };
  let mood = MOODS.space;

  function impulse(sec, decay) {
    const len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return b;
  }
  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    const rev = ctx.createConvolver(); rev.buffer = impulse(6, 2.4);
    revIn = ctx.createGain(); revIn.connect(rev);
    const revOut = ctx.createGain(); revOut.gain.value = .6; rev.connect(revOut); revOut.connect(master);
    music = ctx.createGain(); music.gain.value = .5; music.connect(master);
    const mWet = ctx.createGain(); mWet.gain.value = .9; music.connect(mWet); mWet.connect(revIn);
    sfx = ctx.createGain(); sfx.gain.value = .85; sfx.connect(master);
    const sWet = ctx.createGain(); sWet.gain.value = .45; sfx.connect(sWet); sWet.connect(revIn);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }
  function env(g, t0, peak, a, hold, rel) {
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.setValueAtTime(peak, t0 + a + hold); g.gain.linearRampToValueAtTime(0.0001, t0 + a + hold + rel);
  }
  function pad(freq, t0, dur, vol) {
    const g = ctx.createGain(); env(g, t0, vol, dur * .35, dur * .25, dur * .4);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.Q.value = .4;
    f.connect(g); g.connect(music);
    [-8, 0, 8].forEach((det, i) => {
      const o = ctx.createOscillator(); o.type = i === 1 ? 'sine' : 'triangle'; o.frequency.value = freq; o.detune.value = det;
      const og = ctx.createGain(); og.gain.value = i === 1 ? 1 : .45; o.connect(og); og.connect(f); o.start(t0); o.stop(t0 + dur + .2);
    });
  }
  function choir(freq, t0, dur, vol) {  // une « voix » céleste (formants de la voyelle « a »)
    const src = ctx.createOscillator(); src.type = 'sawtooth'; src.frequency.value = freq;
    const vib = ctx.createOscillator(); vib.frequency.value = 4.6; const vg = ctx.createGain(); vg.gain.value = freq * .005;
    vib.connect(vg); vg.connect(src.frequency);
    const out = ctx.createGain(); env(out, t0, vol, dur * .4, dur * .2, dur * .4); out.connect(music);
    [[730, 1, 9], [1100, .55, 10], [2650, .22, 12]].forEach(([fr, a, q]) => {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = q;
      const ga = ctx.createGain(); ga.gain.value = a; src.connect(bp); bp.connect(ga); ga.connect(out);
    });
    src.start(t0); vib.start(t0); src.stop(t0 + dur + .2); vib.stop(t0 + dur + .2);
  }
  function bell(freq, t0, vol, dest, decay = 3) {
    [[1, 1], [2.756, .28], [5.4, .08]].forEach(([m, a]) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = Math.min(freq * m, 18000);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol * a, t0 + .01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay / m);
      o.connect(g); g.connect(dest || music); o.start(t0); o.stop(t0 + decay + .1);
    });
  }
  function playChord(ch, t) {
    const D = 13;
    ch.forEach(n => pad(mtof(n), t, D, .038));
    choir(mtof(ch[3] + 12), t + .5, D - 1, .016);
    choir(mtof(ch[4] + 12), t + 1, D - 2, .012);
    pad(mtof(ch[0] - 12), t, D, .05);
  }
  function tick() {
    if (!ctx) return;
    const now = ctx.currentTime;
    while (nextChord < now + 1.5) { playChord(mood.ch[chordIdx % mood.ch.length], nextChord); nextChord += mood.gap; chordIdx++; }
    if (Math.random() < .13) { // petite phrase de cloches, jamais deux fois la même
      const B = mood.bells; let i = (Math.random() * B.length) | 0, n = Math.random() < .35 ? 3 : 1;
      for (let k = 0; k < n; k++) { bell(mtof(B[i]), now + .05 + k * .42 + Math.random() * .05, .022 - k * .004); i = Math.max(0, Math.min(B.length - 1, i + (Math.random() < .5 ? 1 : -1))); }
    }
  }
  function noise(dur) { const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true; return n; }
  function panner(from, to, t, dur) {
    if (!ctx.createStereoPanner) return ctx.createGain();
    const p = ctx.createStereoPanner(); p.pan.setValueAtTime(from, t); p.pan.linearRampToValueAtTime(to, t + dur); return p;
  }
  const ok = () => ctx && started;

  function begin() {
    if (started || !ctx || ctx.state !== 'running') return;
    started = true; nextChord = ctx.currentTime + .1;
    master.gain.setTargetAtTime(.9, ctx.currentTime, 1.4);
    timer = setInterval(tick, 400); tick();
    if (wanted) { const w = wanted; wanted = null; api.world(w.id, w.amb); }
  }
  let wanted = null;
  // un souffle continu dont on règle la force et la couleur pendant le voyage
  let wind = null;
  function windNode() {
    if (wind) return wind; const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = .55; f.frequency.value = 300; g.gain.value = .0001; n.connect(f); f.connect(g); g.connect(sfx); n.start();
    const r = noise(), rf = ctx.createBiquadFilter(), rg = ctx.createGain(); rf.type = 'lowpass'; rf.frequency.value = 85; rg.gain.value = .0001; r.connect(rf); rf.connect(rg); rg.connect(master); r.start();
    return wind = { f, g, rg };
  }

  const api = {
    get started() { return started; },
    get state() { return ctx ? ctx.state : 'none'; },
    // le son est toujours actif : il part dès que le navigateur l'autorise
    start() {
      init(); if (!ctx) return;
      if (!ctx.onstatechange) ctx.onstatechange = begin;
      if (ctx.state !== 'running') { const r = ctx.resume(); if (r && r.then) r.then(begin, () => {}); } begin();
    },
    // force du vent (0-1), grondement (0-1), hauteur du souffle en Hz
    air(force, rumble, hz) { if (!ok()) return; const w = windNode(), t = ctx.currentTime; w.g.gain.setTargetAtTime(Math.max(.0001, force * .5), t, .12); w.rg.gain.setTargetAtTime(Math.max(.0001, rumble * 1.5), t, .12); w.f.frequency.setTargetAtTime(hz || 400, t, .15); },
    world(id, amb) { if (!ok()) { wanted = { id, amb }; return; } mood = MOODS[id] || MOODS.space; chordIdx = 0; nextChord = Math.min(nextChord, ctx.currentTime + 2.2); api.ambience(amb); api.musicLevel(amb ? .34 : .5); },
    suspend(h) { if (!ok()) return; h ? ctx.suspend() : ctx.resume(); },
    hover(i) { if (!ok()) return; const t = ctx.currentTime; bell(mtof(MOODS.space.bells[i % 9]), t, .03, sfx, 1.4); },
    click() { if (!ok()) return; const t = ctx.currentTime; const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(600, t + .1);
      const g = ctx.createGain(); g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.0001, t + .15);
      o.connect(g); g.connect(sfx); o.start(t); o.stop(t + .2); },
    whoosh(up = true, dur = 1.6) {
      if (!ok()) return; const t = ctx.currentTime;
      const n = noise(); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.3;
      bp.frequency.setValueAtTime(up ? 170 : 2800, t); bp.frequency.exponentialRampToValueAtTime(up ? 2800 : 150, t + dur);
      const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.45, t + dur * .55); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      const p = panner(up ? -.7 : .7, up ? .7 : -.7, t, dur);
      n.connect(bp); bp.connect(g); g.connect(p); p.connect(sfx); n.start(t); n.stop(t + dur + .1);
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(up ? 80 : 440, t); o.frequency.exponentialRampToValueAtTime(up ? 440 : 70, t + dur);
      const og = ctx.createGain(); og.gain.setValueAtTime(.0001, t); og.gain.exponentialRampToValueAtTime(.07, t + dur * .6); og.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(og); og.connect(sfx); o.start(t); o.stop(t + dur + .1);
    },

    ambience(kind) {
      if (!ok()) return;
      const t = ctx.currentTime;
      if (amb) { const old = amb; old.g.gain.setTargetAtTime(0.0001, t, .8); setTimeout(() => old.nodes.forEach(n => { try { n.stop(); } catch (e) {} }), 4000); amb = null; }
      if (!kind) return;
      const g = ctx.createGain(); g.gain.value = 0.0001; g.connect(master); g.gain.setTargetAtTime(1, t + .3, 1.5);
      const nodes = [];
      const n = noise(); nodes.push(n);
      const f = ctx.createBiquadFilter(); const lv = ctx.createGain();
      n.connect(f); f.connect(lv); lv.connect(g);
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); nodes.push(lfo); lfo.connect(lg);
      if (kind === 'sea') { f.type = 'lowpass'; f.frequency.value = 700; lv.gain.value = .12; lfo.frequency.value = .11; lg.gain.value = .1; lg.connect(lv.gain); }
      else if (kind === 'city') { f.type = 'lowpass'; f.frequency.value = 420; lv.gain.value = .11; lfo.frequency.value = .05; lg.gain.value = .03; lg.connect(lv.gain); }
      else if (kind === 'meadow') { f.type = 'lowpass'; f.frequency.value = 500; lv.gain.value = .05; lfo.frequency.value = .07; lg.gain.value = .02; lg.connect(lv.gain);
        const chirp = () => { if (!amb || amb.g !== g) return; const tt = ctx.currentTime; for (let i = 0; i < 2 + Math.random() * 3; i++) { const o = ctx.createOscillator(), og = ctx.createGain(), b = 2600 + Math.random() * 1800, s = tt + i * .13;
            o.frequency.setValueAtTime(b, s); o.frequency.exponentialRampToValueAtTime(b * 1.35, s + .07); og.gain.setValueAtTime(.0001, s); og.gain.exponentialRampToValueAtTime(.025, s + .02); og.gain.exponentialRampToValueAtTime(.0001, s + .1);
            const p = panner(Math.random() * 1.6 - .8, Math.random() * 1.6 - .8, s, .1); o.connect(og); og.connect(p); p.connect(g); o.start(s); o.stop(s + .15); }
          setTimeout(chirp, 1500 + Math.random() * 4000); };
        setTimeout(chirp, 1200); }
      else { f.type = 'bandpass'; f.Q.value = .8; f.frequency.value = 500; lv.gain.value = .16; lfo.frequency.value = .09; lg.gain.value = 300; lg.connect(f.frequency); }
      // petits événements sonores propres à chaque monde
      const every = (min, max, fn) => { const go = () => { if (!amb || amb.g !== g) return; fn(ctx.currentTime); setTimeout(go, min + Math.random() * (max - min)); }; setTimeout(go, 900); };
      if (kind === 'crystal') {           // cristaux qui tintent
        lv.gain.value = .07;
        every(700, 2600, tt => { const base = [84, 88, 91, 95, 96, 100][(Math.random() * 6) | 0]; for (let i = 0; i < 1 + (Math.random() * 3 | 0); i++) bell(mtof(base + [0, 7, 12][i]), tt + i * .09, .02, g, 4); });
      } else if (kind === 'radio') {      // bips d'antennes au loin
        lv.gain.value = .1;
        every(2200, 5200, tt => { const fq = [1320, 1760, 990][(Math.random() * 3) | 0]; for (let i = 0; i < 3; i++) { const o = ctx.createOscillator(), og = ctx.createGain(), s0 = tt + i * .22; o.type = 'sine'; o.frequency.value = fq; og.gain.setValueAtTime(.0001, s0); og.gain.exponentialRampToValueAtTime(.018, s0 + .01); og.gain.exponentialRampToValueAtTime(.0001, s0 + .12); const p = panner(.6, .6, s0, .1); o.connect(og); og.connect(p); p.connect(g); o.start(s0); o.stop(s0 + .15); } });
      } else if (kind === 'lava') {       // la lave gronde et crépite
        f.type = 'lowpass'; f.frequency.value = 150; lv.gain.value = .42; lg.gain.value = 40;
        every(120, 900, tt => { const nn = noise(), bp = ctx.createBiquadFilter(), og = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = 900 + Math.random() * 2600; bp.Q.value = 3; og.gain.setValueAtTime(.0001, tt); og.gain.exponentialRampToValueAtTime(.02 + Math.random() * .03, tt + .004); og.gain.exponentialRampToValueAtTime(.0001, tt + .05 + Math.random() * .06); const p = panner(Math.random() * 1.6 - .8, 0, tt, .1); nn.connect(bp); bp.connect(og); og.connect(p); p.connect(g); nn.start(tt, Math.random() * 2); nn.stop(tt + .15); });
      } else if (kind === 'city') {       // passages lointains de navettes
        every(3500, 8000, tt => { const o = ctx.createOscillator(), og = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; o.type = 'sawtooth'; const b = 90 + Math.random() * 60; o.frequency.setValueAtTime(b * 1.15, tt); o.frequency.linearRampToValueAtTime(b * .85, tt + 4); og.gain.setValueAtTime(.0001, tt); og.gain.linearRampToValueAtTime(.012, tt + 2); og.gain.linearRampToValueAtTime(.0001, tt + 4); const d = Math.random() < .5 ? 1 : -1, p = panner(-d, d, tt, 4); o.connect(lp); lp.connect(og); og.connect(p); p.connect(g); o.start(tt); o.stop(tt + 4.1); });
      } else if (kind === 'pages') {      // souffle doux et feuilles qui tournent
        lv.gain.value = .08;
        every(1600, 4200, tt => { const nn = noise(); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2500 + Math.random() * 2000; bp.Q.value = 1.2; const og = ctx.createGain(); og.gain.setValueAtTime(.0001, tt); og.gain.exponentialRampToValueAtTime(.05, tt + .05); og.gain.exponentialRampToValueAtTime(.0001, tt + .35); nn.connect(bp); bp.connect(og); og.connect(g); nn.start(tt); nn.stop(tt + .4); });
      }
      n.start(t); lfo.start(t);
      amb = { g, nodes };
    },
    musicLevel(v) { if (ok()) music.gain.setTargetAtTime(v, ctx.currentTime, 1.2); },
    land() { // les pieds touchent le sol, puis l'accord du monde
      if (!ok()) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(36, t + 1.1);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.42, t + .06); g.gain.exponentialRampToValueAtTime(.0001, t + 1.4); o.connect(g); g.connect(sfx); o.start(t); o.stop(t + 1.5);
      mood.bells.slice(0, 5).forEach((m, i) => bell(mtof(m), t + .35 + i * .13, .04, sfx, 3.2));
    },
    arrive() { if (!ok()) return; const t = ctx.currentTime; [74, 78, 81, 86, 90].forEach((m, i) => bell(mtof(m), t + i * .085, .05, sfx, 2.6)); },
  };
  return api;
})();
