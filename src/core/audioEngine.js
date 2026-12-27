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

      // White noise buffer for tire screech & ocean surf
      const bufLen = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;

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
}

function THREE_CLAMP(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
