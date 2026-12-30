/**
 * Lightweight Web Audio API soundscape & SFX engine for AUTOPSY.
 * - Soft ambient tension bed (~8-12% level) to eliminate dead air between clips
 * - Escalating last-3-seconds heartbeat + clock-tick pulses
 * - Crisp procedural SFX for click-to-interrupt, sabotage twists, timeouts, and mute trap
 */

class AutopsyAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  // Ambient tension bed nodes
  private ambientMaster: GainNode | null = null;
  private ambientOscA: OscillatorNode | null = null;
  private ambientOscB: OscillatorNode | null = null;
  private ambientLfo: OscillatorNode | null = null;
  private ambientNoise: AudioBufferSourceNode | null = null;
  private ambientRunning = false;

  // Per-element Web Audio analysers for real-time robot narrator lip-sync
  private analyserMap = new WeakMap<
    HTMLAudioElement,
    { analyser: AnalyserNode; data: Uint8Array<ArrayBuffer> }
  >();

  public attachAudioAnalyser(el: HTMLAudioElement, url: string): void {
    if (typeof window === "undefined") return;
    if (this.analyserMap.has(el)) return;
    // Only attach for same-origin URLs so cross-origin media is never silenced by CORS
    try {
      const resolved = new URL(url, window.location.href);
      if (resolved.origin !== window.location.origin) return;
    } catch {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const source = ctx.createMediaElementSource(el);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.68;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      const data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.analyserMap.set(el, { analyser, data });
    } catch {
      // Fallback syllable cadence runs automatically if attach fails
    }
  }

  public getAudioLevel(el: HTMLAudioElement | null): number | null {
    if (!el || this.muted) return null;
    const entry = this.analyserMap.get(el);
    if (!entry) return null;
    try {
      entry.analyser.getByteTimeDomainData(entry.data);
      let sumSq = 0;
      for (let i = 0; i < entry.data.length; i++) {
        const sample = (entry.data[i] - 128) / 128;
        sumSq += sample * sample;
      }
      const rms = Math.sqrt(sumSq / entry.data.length);
      return Math.min(1, rms * 4.2);
    } catch {
      return null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ambientMaster || !this.ctx) {
      if (!muted && this.ambientRunning) {
        this.startAmbientBed();
      }
      return;
    }
    try {
      const now = this.ctx.currentTime;
      this.ambientMaster.gain.cancelScheduledValues(now);
      this.ambientMaster.gain.setTargetAtTime(muted ? 0.0001 : 0.095, now, 0.08);
    } catch {
      // Progressive enhancement
    }
  }

  public startAmbientBed(): void {
    this.ambientRunning = true;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.ambientMaster) {
      try {
        const now = ctx.currentTime;
        this.ambientMaster.gain.cancelScheduledValues(now);
        this.ambientMaster.gain.setTargetAtTime(
          this.muted ? 0.0001 : 0.095,
          now,
          0.2
        );
      } catch {
        // Ignore ramp errors
      }
      return;
    }

    try {
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(210, ctx.currentTime);
      filter.Q.setValueAtTime(2.4, ctx.currentTime);

      // Slow breathing filter modulation for subtle suspense
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = "sine";
      lfo.frequency.setValueAtTime(0.14, ctx.currentTime);
      lfoGain.gain.setValueAtTime(55, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      // Soft warm fifth drone (low A1 + E2, slightly detuned)
      const oscA = ctx.createOscillator();
      const oscAGain = ctx.createGain();
      oscA.type = "triangle";
      oscA.frequency.setValueAtTime(55, ctx.currentTime);
      oscAGain.gain.setValueAtTime(0.28, ctx.currentTime);
      oscA.connect(oscAGain);
      oscAGain.connect(filter);

      const oscB = ctx.createOscillator();
      const oscBGain = ctx.createGain();
      oscB.type = "sine";
      oscB.frequency.setValueAtTime(82.8, ctx.currentTime);
      oscBGain.gain.setValueAtTime(0.18, ctx.currentTime);
      oscB.connect(oscBGain);
      oscBGain.connect(filter);

      // Very gentle room-tone air bed (brownish filtered noise)
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.025 * white) / 1.025;
        lastOut = output[i];
        output[i] *= 1.8;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.14, ctx.currentTime);
      noise.connect(noiseGain);
      noiseGain.connect(filter);

      filter.connect(master);
      master.connect(ctx.destination);

      oscA.start();
      oscB.start();
      lfo.start();
      noise.start();

      master.gain.setTargetAtTime(
        this.muted ? 0.0001 : 0.095,
        ctx.currentTime,
        0.35
      );

      this.ambientMaster = master;
      this.ambientOscA = oscA;
      this.ambientOscB = oscB;
      this.ambientLfo = lfo;
      this.ambientNoise = noise;
    } catch {
      this.stopAmbientBed();
    }
  }

  public setAmbientDuck(ducked: boolean): void {
    if (!this.ambientMaster || !this.ctx || this.muted) return;
    try {
      this.ambientMaster.gain.setTargetAtTime(
        ducked ? 0.055 : 0.095,
        this.ctx.currentTime,
        0.18
      );
    } catch {
      // Optional
    }
  }

  public stopAmbientBed(): void {
    this.ambientRunning = false;
    const stopNode = (node: AudioScheduledSourceNode | null) => {
      if (!node) return;
      try {
        node.stop();
        node.disconnect();
      } catch {
        // Already stopped
      }
    };
    if (this.ambientMaster && this.ctx) {
      try {
        this.ambientMaster.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
      } catch {
        // Ignore
      }
    }
    const oscA = this.ambientOscA;
    const oscB = this.ambientOscB;
    const lfo = this.ambientLfo;
    const noise = this.ambientNoise;
    const master = this.ambientMaster;

    this.ambientOscA = null;
    this.ambientOscB = null;
    this.ambientLfo = null;
    this.ambientNoise = null;
    this.ambientMaster = null;

    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        stopNode(oscA);
        stopNode(oscB);
        stopNode(lfo);
        stopNode(noise);
        try {
          master?.disconnect();
        } catch {
          // Ignore
        }
      }, 120);
    }
  }

  public playTone(
    frequency: number,
    durationSec: number,
    type: OscillatorType = "sine",
    gainPeak = 0.045,
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const startAt = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, startAt);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(gainPeak, startAt + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + durationSec + 0.02);
    } catch {
      // Progressive enhancement
    }
  }

  public playStartChime(): void {
    this.playTone(220, 0.14, "triangle", 0.045);
    this.playTone(330, 0.16, "triangle", 0.032, 0.07);
  }

  public playDecisionBell(): void {
    this.playTone(330, 0.12, "square", 0.025);
  }

  public playChoiceConfirm(): void {
    this.playTone(440, 0.09, "triangle", 0.042);
    this.playTone(560, 0.12, "triangle", 0.032, 0.07);
  }

  public playInterruptSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      // Quick comedic pitch-drop record-scratch blip
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.13);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } catch {
      // Optional
    }
  }

  public playCountdownTick(secondsLeft: number): void {
    if (secondsLeft > 3) {
      this.playTone(500, 0.04, "sine", 0.016);
      return;
    }
    // Escalating last-3-seconds clock tick + low heartbeat double thump
    const urgency = 4 - Math.max(1, secondsLeft); // 1, 2, 3
    const tickFreq = 720 + urgency * 95;
    const tickGain = 0.028 + urgency * 0.009;
    const heartGain = 0.075 + urgency * 0.02;

    this.playTone(tickFreq, 0.07, "square", tickGain);
    this.playTone(86, 0.11, "sine", heartGain);
    this.playTone(70, 0.13, "sine", heartGain * 0.72, 0.16);
  }

  public playTimeoutBuzzer(): void {
    this.playTone(130, 0.36, "sawtooth", 0.065);
    this.playTone(98, 0.32, "triangle", 0.055, 0.04);
  }

  public playFakeEditZap(): void {
    this.playTone(290, 0.12, "sawtooth", 0.036);
    this.playTone(195, 0.1, "square", 0.024, 0.06);
  }

  public playButtonSwapWhoosh(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(590, now + 0.12);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.24);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.048, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    } catch {
      // Optional
    }
  }

  public playMuteTrapBuzz(): void {
    this.playTone(165, 0.09, "square", 0.04);
    this.playTone(145, 0.14, "square", 0.045, 0.11);
  }

  public playVerdictChord(): void {
    this.playTone(196, 0.34, "triangle", 0.048);
    this.playTone(233, 0.34, "triangle", 0.032, 0.03);
    this.playTone(294, 0.38, "triangle", 0.026, 0.06);
  }
}

export const audioEngine = new AutopsyAudioEngine();
