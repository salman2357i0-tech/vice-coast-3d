export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.unlocked = false;
    this.master = null;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.screechGain = null;
    this.sirenOsc = null;
    this.sirenGain = null;
    this.surfGain = null;
    this.sirenPhase = 0;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.42 : 0;
      this.master.connect(this.ctx.destination);

      // Layered V8 engine oscillators
      const engFilter = this.ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 460;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 55;
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 110;
      this.engineOsc1.connect(engFilter);
      this.engineOsc2.connect(engFilter);
      engFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc1.start();
      this.engineOsc2.start();

      // White noise buffer for tire screech, ocean surf, and gunshots
      const bufLen = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = noiseBuf;

      // Tire screech bandpass
      const screechSrc = this.ctx.createBufferSource();
      screechSrc.buffer = noiseBuf;
      screechSrc.loop = true;
      const screechFilter = this.ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1650;
      screechFilter.Q.value = 6.5;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      screechSrc.connect(screechFilter);
      screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.master);
      screechSrc.start();

      // Ambient ocean surf lowpass
      const surfSrc = this.ctx.createBufferSource();
      surfSrc.buffer = noiseBuf;
      surfSrc.loop = true;
      const surfFilter = this.ctx.createBiquadFilter();
      surfFilter.type = 'lowpass';
      surfFilter.frequency.value = 340;
      this.surfGain = this.ctx.createGain();
      this.surfGain.gain.value = 0.08;
      surfSrc.connect(surfFilter);
      surfFilter.connect(this.surfGain);
      this.surfGain.connect(this.master);
      surfSrc.start();

      // Police siren
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'sine';
      this.sirenOsc.frequency.value = 680;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.master);
      this.sirenOsc.start();

      this.unlocked = true;
    } catch (err) {
      console.warn('Audio init skipped:', err);
    }
  }

  toggleMute() {
    this.enabled = !this.enabled;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.enabled ? 0.42 : 0, this.ctx.currentTime, 0.05);
    }
    return this.enabled;
  }

  update(dt, { inVehicle, speedMps, throttle, drifting, beachProximity, copDistance, wanted }) {
    if (!this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (inVehicle) {
      const absSpd = Math.abs(speedMps);
      const gearMod = (absSpd % 11) / 11;
      const rpm = 52 + gearMod * 95 + Math.min(absSpd * 1.4, 48) + (throttle > 0 ? 18 : 0);
      this.engineOsc1.frequency.setTargetAtTime(rpm, now, 0.05);
      this.engineOsc2.frequency.setTargetAtTime(rpm * 1.98, now, 0.05);
      this.engineGain.gain.setTargetAtTime(0.08 + Math.min(absSpd / 45, 0.14) + (throttle > 0 ? 0.05 : 0), now, 0.08);
      this.screechGain.gain.setTargetAtTime(drifting && absSpd > 6 ? 0.11 : 0, now, 0.06);
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.12);
      this.screechGain.gain.setTargetAtTime(0, now, 0.08);
    }

    // Surf swells closer to beach
    const surfVol = 0.03 + THREE_CLAMP(beachProximity, 0, 1) * 0.11;
    this.surfGain.gain.setTargetAtTime(surfVol, now, 0.25);

    // Police siren when wanted & nearby
    if (wanted > 0 && copDistance < 95) {
      this.sirenPhase += dt * 4.2;
      const freq = 640 + Math.sin(this.sirenPhase) * 240;
      const prox = THREE_CLAMP(1 - copDistance / 95, 0, 1);
      this.sirenOsc.frequency.setTargetAtTime(freq, now, 0.03);
      this.sirenGain.gain.setTargetAtTime(prox * 0.09, now, 0.08);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.15);
    }
  }

  playHorn() {
    if (!this.unlocked || !this.enabled) return;
    const now = this.ctx.currentTime;
    for (const f of [340, 425]) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.34);
    }
  }

  playChime(pitch = 660) {
    if (!this.unlocked || !this.enabled) return;
    const now = this.ctx.currentTime;
    [pitch, pitch * 1.25, pitch * 1.5].forEach((f, idx) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      const t = now + idx * 0.055;
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + 0.3);
    });
  }

  playCrash(strength = 0.6) {
    if (!this.unlocked || !this.enabled) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(120 + strength * 40, now);
    o.frequency.exponentialRampToValueAtTime(36, now + 0.22);
    g.gain.setValueAtTime(Math.min(0.24, 0.08 + strength * 0.16), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    o.connect(g);
    g.connect(this.master);
    o.start(now);
    o.stop(now + 0.26);
  }

  playGunshot(weaponId) {
    if (!this.unlocked || !this.enabled || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const cfg = {
      pistol:  { bp: 1550, q: 0.7, dur: 0.19, vol: 0.48, sub: 145, subDur: 0.09, tail: 0.28 },
      smg:     { bp: 1850, q: 0.9, dur: 0.13, vol: 0.36, sub: 175, subDur: 0.06, tail: 0.18 },
      rifle:   { bp: 1200, q: 0.55, dur: 0.24, vol: 0.56, sub: 118, subDur: 0.11, tail: 0.36 },
      shotgun: { bp: 760,  q: 0.45, dur: 0.38, vol: 0.72, sub: 88,  subDur: 0.20, tail: 0.52 },
    }[weaponId] || { bp: 1400, q: 0.7, dur: 0.2, vol: 0.45, sub: 140, subDur: 0.09, tail: 0.26 };

    // 1. High-energy crack burst
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cfg.bp * 1.4, now);
    filter.frequency.exponentialRampToValueAtTime(cfg.bp * 0.45, now + cfg.dur);
    filter.Q.value = cfg.q;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(cfg.vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + cfg.dur);
    nSrc.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.master);
    nSrc.start(now, Math.random() * 0.5);
    nSrc.stop(now + cfg.dur + 0.02);

    // 2. Low-end punch thump
    const sub = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(cfg.sub * 1.35, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + cfg.subDur);
    sGain.gain.setValueAtTime(cfg.vol * 0.75, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + cfg.subDur);
    sub.connect(sGain);
    sGain.connect(this.master);
    sub.start(now);
    sub.stop(now + cfg.subDur + 0.02);

    // 3. Distant city echo tail
    const echo = this.ctx.createBufferSource();
    echo.buffer = this.noiseBuf;
    const eFilter = this.ctx.createBiquadFilter();
    eFilter.type = 'lowpass';
    eFilter.frequency.value = 620;
    const eGain = this.ctx.createGain();
    eGain.gain.setValueAtTime(0.001, now + 0.05);
    eGain.gain.linearRampToValueAtTime(cfg.vol * 0.16, now + 0.11);
    eGain.gain.exponentialRampToValueAtTime(0.001, now + cfg.tail);
    echo.connect(eFilter);
    eFilter.connect(eGain);
    eGain.connect(this.master);
    echo.start(now + 0.04, Math.random() * 0.5);
    echo.stop(now + cfg.tail + 0.05);

    // 4. Shotgun pump-rack mechanical clack
    if (weaponId === 'shotgun') {
      const rackAt = now + 0.34;
      for (const [off, freq] of [[0, 620], [0.11, 920]]) {
        const cl = this.ctx.createOscillator();
        const cg = this.ctx.createGain();
        cl.type = 'square';
        cl.frequency.setValueAtTime(freq, rackAt + off);
        cl.frequency.exponentialRampToValueAtTime(220, rackAt + off + 0.045);
        cg.gain.setValueAtTime(0.001, rackAt + off);
        cg.gain.linearRampToValueAtTime(0.09, rackAt + off + 0.008);
        cg.gain.exponentialRampToValueAtTime(0.001, rackAt + off + 0.06);
        cl.connect(cg);
        cg.connect(this.master);
        cl.start(rackAt + off);
        cl.stop(rackAt + off + 0.07);
      }
    }
  }

  playReload() {
    if (!this.unlocked || !this.enabled) return;
    const now = this.ctx.currentTime;
    for (const [off, f1, f2] of [[0, 520, 260], [0.35, 380, 690], [0.62, 880, 440]]) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(f1, now + off);
      o.frequency.exponentialRampToValueAtTime(f2, now + off + 0.055);
      g.gain.setValueAtTime(0.001, now + off);
      g.gain.linearRampToValueAtTime(0.065, now + off + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.065);
      o.connect(g);
      g.connect(this.master);
      o.start(now + off);
      o.stop(now + off + 0.075);
    }
  }

  playDryFire() {
    if (!this.unlocked || !this.enabled) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1400, now);
    o.frequency.exponentialRampToValueAtTime(520, now + 0.03);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    o.connect(g);
    g.connect(this.master);
    o.start(now);
    o.stop(now + 0.04);
  }

  playMelee() {
    if (!this.unlocked || !this.enabled) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, now);
    o.frequency.exponentialRampToValueAtTime(55, now + 0.14);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    o.connect(g);
    g.connect(this.master);
    o.start(now);
    o.stop(now + 0.16);
  }
}

function THREE_CLAMP(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
