// All sound is generated: engine, tyres, wind, skids, bumps and the horn. Everything made from noise is kept low-pitched, because bright noise is heard as a hiss.
export class Sound {
  constructor() { this.on = true; this.quiet = true; this.x = null; }
  start() {
    if (this.x) { if (this.x.state === 'suspended') this.x.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const x = this.x = new AC();
    this.master = x.createGain(); this.master.gain.value = this.level; const limit = x.createDynamicsCompressor(); this.master.connect(limit); limit.connect(x.destination);
    const buf = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = (type, f, q) => { const s = x.createBufferSource(), b = x.createBiquadFilter(), g = x.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(this.master); s.start(0, Math.random()); return { b, g: g.gain }; };
    this.road = noise('lowpass', 210, .4); this.wind = noise('lowpass', 150, .3); this.skid = noise('bandpass', 720, 7); this.thud = noise('lowpass', 170, .8);
    const shape = x.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 2.4); shape.curve = c;
    this.lp = x.createBiquadFilter(); this.lp.type = 'lowpass'; this.eng = x.createGain(); this.eng.gain.value = 0; this.osc = [[1, 'sawtooth', .5], [.5, 'triangle', .75], [2.01, 'square', .1]].map(([k, t, v]) => { const o = x.createOscillator(), g = x.createGain(); o.type = t; g.gain.value = v; o.connect(g); g.connect(shape); o.start(); return { o, k }; });
    shape.connect(this.lp); this.lp.connect(this.eng); this.eng.connect(this.master);
    this.hornG = x.createGain(); this.hornG.gain.value = 0; const hf = x.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 1100; hf.Q.value = .6; hf.connect(this.hornG); this.hornG.connect(this.master); for (const f of [392, 494]) { const o = x.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(hf); o.start(); }
  }
  get level() { return this.on && !this.quiet ? .55 : 0; } // quiet while a menu is open
  set(on, quiet = this.quiet) { this.on = on; this.quiet = quiet; if (this.x) this.master.gain.setTargetAtTime(this.level, this.x.currentTime, .05); }
  horn(v) { if (v) this.start(); if (this.x) this.hornG.gain.setTargetAtTime(v ? .5 : 0, this.x.currentTime, .015); }
  update(c, cockpit) {
    if (!this.x) return; const t = this.x.currentTime, set = (p, v, k = .06) => p.setTargetAtTime(v, t, k), sp = Math.min(1, Math.abs(c.u) / 22), f = c.rpm / 120 * (c.type?.cylinders || 3); // one bang per cylinder every two turns
    for (const { o, k } of this.osc) set(o.frequency, f * k * (1 + Math.sin(t * 9) * .006), .03); set(this.lp.frequency, 220 + c.rpm * .1 + c.throttle * 330 * (cockpit ? .7 : 1)); set(this.eng.gain, .09 + c.throttle * .15 + c.rpm / 6000 * .06);
    set(this.road.g, sp * (cockpit ? .2 : .15) + c.rough * .25); set(this.wind.g, sp * sp * .22); set(this.skid.g, Math.abs(c.u) > 3 ? Math.min(.2, Math.max(0, c.slip - .24) * 1.2) : 0, .05); set(this.thud.g, c.hit > .1 ? c.hit * 1.3 : 0, .02);
  }
}
