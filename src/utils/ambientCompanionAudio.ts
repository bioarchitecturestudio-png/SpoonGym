// Original Ambient & Procedural Sound System for Gnome Companions & WoodCraft CAD
// Designed for peaceful focus, warm organic immersion, and sacred golden proportion acoustics.

export interface AudioSettings {
  masterVolume: number; // 0.0 - 1.0
  ambientVolume: number; // 0.0 - 1.0
  eventVolume: number; // 0.0 - 1.0
  isMuted: boolean;
  windEnabled: boolean;
  woodCreaksEnabled: boolean;
  distantTonesEnabled: boolean;
  crystalShimmerEnabled: boolean;
  gnomeSoundsEnabled: boolean;
}

const STORAGE_KEY = "woodcraft_ambient_audio_settings_v2";

const DEFAULT_SETTINGS: AudioSettings = {
  masterVolume: 0.7,
  ambientVolume: 0.45,
  eventVolume: 0.6,
  isMuted: false,
  windEnabled: true,
  woodCreaksEnabled: true,
  distantTonesEnabled: true,
  crystalShimmerEnabled: true,
  gnomeSoundsEnabled: true,
};

// Golden Ratio Musical Tuning & Lydian / Pentatonic Modal Pitch Tables (Hz)
const PHI = 1.61803398875;
const BASE_PENTATONIC = [220, 247.5, 277.18, 329.63, 370, 440, 495, 554.37, 659.25, 740, 880, 1108.73];
const LYDIAN_CHORD = [130.81, 164.81, 196.0, 246.94, 293.66, 392.0, 493.88, 587.33]; // C Lydian / E minor ethereal
const GOLDEN_OVERTONES = [110 * 1, 110 * PHI, 110 * PHI * PHI, 110 * Math.pow(PHI, 3), 110 * Math.pow(PHI, 4)];

class AmbientCompanionAudioEngine {
  private ctx: AudioContext | null = null;
  private settings: AudioSettings = { ...DEFAULT_SETTINGS };
  private listeners: Set<(settings: AudioSettings) => void> = new Set();

  // Master Gain & Limiter Nodes
  private masterGain: GainNode | null = null;
  private ambientBusGain: GainNode | null = null;
  private eventBusGain: GainNode | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;

  // Ambient Generator Nodes & Timers
  private isAmbientRunning: boolean = false;
  private windNode: AudioNode | null = null;
  private windGain: GainNode | null = null;
  private ambientTimerIds: number[] = [];

  constructor() {
    this.loadSettings();
  }

  // ==========================================
  // INITIALIZATION & AUDIO CONTEXT LIFECYCLE
  // ==========================================
  private getContext(): AudioContext | null {
    if (typeof window === "undefined") return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.setupMasterGraph();
    }

    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private setupMasterGraph() {
    if (!this.ctx) return;

    // 1. High-Fidelity Master Compressor / Peak Limiter (Prevents all clipping)
    this.masterCompressor = this.ctx.createDynamicsCompressor();
    this.masterCompressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
    this.masterCompressor.knee.setValueAtTime(8, this.ctx.currentTime);
    this.masterCompressor.ratio.setValueAtTime(6, this.ctx.currentTime);
    this.masterCompressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
    this.masterCompressor.release.setValueAtTime(0.2, this.ctx.currentTime);

    // 2. Master Gain Node (handles master volume & mute smooth ramp)
    this.masterGain = this.ctx.createGain();
    const targetMasterGain = this.settings.isMuted ? 0.0001 : Math.max(0.0001, this.settings.masterVolume);
    this.masterGain.gain.setValueAtTime(targetMasterGain, this.ctx.currentTime);

    // 3. Ambient Sub-Bus Gain Node
    this.ambientBusGain = this.ctx.createGain();
    this.ambientBusGain.gain.setValueAtTime(Math.max(0.0001, this.settings.ambientVolume), this.ctx.currentTime);

    // 4. Event/UI Sub-Bus Gain Node
    this.eventBusGain = this.ctx.createGain();
    this.eventBusGain.gain.setValueAtTime(Math.max(0.0001, this.settings.eventVolume), this.ctx.currentTime);

    // 5. Connect the Graph
    this.ambientBusGain.connect(this.masterCompressor);
    this.eventBusGain.connect(this.masterCompressor);
    this.masterCompressor.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Start background ambient generator if not muted
    if (!this.settings.isMuted) {
      this.startAmbientGenerators();
    }
  }

  private loadSettings() {
    if (typeof window === "undefined") return;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
      }
    } catch {
      this.settings = { ...DEFAULT_SETTINGS };
    }
  }

  private saveSettings() {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {}
    this.notifyListeners();
  }

  public subscribe(fn: (settings: AudioSettings) => void): () => void {
    this.listeners.add(fn);
    fn(this.getSettings());
    return () => this.listeners.delete(fn);
  }

  private notifyListeners() {
    const current = this.getSettings();
    this.listeners.forEach((fn) => {
      try {
        fn(current);
      } catch {}
    });
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  // ==========================================
  // VOLUME & MUTE CONTROLS WITH SMOOTH RAMPS
  // ==========================================
  public setMasterVolume(vol: number) {
    this.settings.masterVolume = Math.max(0, Math.min(1, vol));
    this.saveSettings();

    const ctx = this.getContext();
    if (ctx && this.masterGain && !this.settings.isMuted) {
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(
        Math.max(0.0001, this.settings.masterVolume),
        ctx.currentTime + 0.15
      );
    }
  }

  public setAmbientVolume(vol: number) {
    this.settings.ambientVolume = Math.max(0, Math.min(1, vol));
    this.saveSettings();

    const ctx = this.getContext();
    if (ctx && this.ambientBusGain) {
      this.ambientBusGain.gain.cancelScheduledValues(ctx.currentTime);
      this.ambientBusGain.gain.linearRampToValueAtTime(
        Math.max(0.0001, this.settings.ambientVolume),
        ctx.currentTime + 0.15
      );
    }
  }

  public setEventVolume(vol: number) {
    this.settings.eventVolume = Math.max(0, Math.min(1, vol));
    this.saveSettings();

    const ctx = this.getContext();
    if (ctx && this.eventBusGain) {
      this.eventBusGain.gain.cancelScheduledValues(ctx.currentTime);
      this.eventBusGain.gain.linearRampToValueAtTime(
        Math.max(0.0001, this.settings.eventVolume),
        ctx.currentTime + 0.15
      );
    }
  }

  public setMuted(muted: boolean) {
    this.settings.isMuted = muted;
    this.saveSettings();

    const ctx = this.getContext();
    if (ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      if (muted) {
        this.masterGain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
        this.stopAmbientGenerators();
      } else {
        this.masterGain.gain.linearRampToValueAtTime(
          Math.max(0.0001, this.settings.masterVolume),
          ctx.currentTime + 0.35
        );
        this.startAmbientGenerators();
      }
    }
  }

  public toggleMute(): boolean {
    const nextMuted = !this.settings.isMuted;
    this.setMuted(nextMuted);
    return nextMuted;
  }

  public isSoundEnabled(): boolean {
    return !this.settings.isMuted && this.settings.masterVolume > 0;
  }

  public updateLayerToggle(key: keyof AudioSettings, value: boolean) {
    (this.settings as any)[key] = value;
    this.saveSettings();
  }

  // ==========================================
  // PROCEDURAL AMBIENT GENERATOR (Wind, Creaks, Tones, Shimmer)
  // ==========================================
  public startAmbientGenerators() {
    if (this.isAmbientRunning || this.settings.isMuted) return;
    const ctx = this.getContext();
    if (!ctx || !this.ambientBusGain) return;

    this.isAmbientRunning = true;

    // 1. Soft Mountain Wind Breeze Loop (Procedural Pink Noise Buffer + Slow Filter Sweep)
    if (this.settings.windEnabled) {
      this.initSoftWindLayer(ctx);
    }

    // 2. Sparse Procedural Wood Creaks Scheduler (Random 10 - 28 sec intervals)
    const scheduleNextWoodCreak = () => {
      const delayMs = 10000 + Math.random() * 18000;
      const tid = window.setTimeout(() => {
        if (this.isAmbientRunning && this.settings.woodCreaksEnabled && !this.settings.isMuted) {
          this.synthesizeSparseWoodCreak();
        }
        scheduleNextWoodCreak();
      }, delayMs);
      this.ambientTimerIds.push(tid);
    };
    scheduleNextWoodCreak();

    // 3. Sparse Distant Modal Tones Scheduler (Random 16 - 36 sec intervals)
    const scheduleNextDistantTone = () => {
      const delayMs = 16000 + Math.random() * 22000;
      const tid = window.setTimeout(() => {
        if (this.isAmbientRunning && this.settings.distantTonesEnabled && !this.settings.isMuted) {
          this.synthesizeSparseDistantTone();
        }
        scheduleNextDistantTone();
      }, delayMs);
      this.ambientTimerIds.push(tid);
    };
    scheduleNextDistantTone();

    // 4. Sparse Crystalline Shimmer Scheduler (Random 20 - 45 sec intervals)
    const scheduleNextCrystalShimmer = () => {
      const delayMs = 20000 + Math.random() * 25000;
      const tid = window.setTimeout(() => {
        if (this.isAmbientRunning && this.settings.crystalShimmerEnabled && !this.settings.isMuted) {
          this.synthesizeSparseCrystalShimmer();
        }
        scheduleNextCrystalShimmer();
      }, delayMs);
      this.ambientTimerIds.push(tid);
    };
    scheduleNextCrystalShimmer();
  }

  public stopAmbientGenerators() {
    this.isAmbientRunning = false;
    this.ambientTimerIds.forEach((id) => clearTimeout(id));
    this.ambientTimerIds = [];

    if (this.windGain && this.ctx) {
      this.windGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.windGain.gain.linearRampToValueAtTime(0.0001, this.ctx.currentTime + 0.3);
    }
    if (this.windNode) {
      try {
        (this.windNode as any).stop?.();
      } catch {}
      this.windNode = null;
    }
  }

  private initSoftWindLayer(ctx: AudioContext) {
    if (!this.ambientBusGain) return;

    try {
      // Create 4 seconds of smooth pink/brown noise
      const bufferSize = ctx.sampleRate * 4;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.035;
        b6 = white * 0.115926;
      }

      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = buffer;
      noiseSource.loop = true;

      // Resonant Lowpass Filter swept by slow LFO
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = "lowpass";
      windFilter.frequency.setValueAtTime(280, ctx.currentTime);
      windFilter.Q.setValueAtTime(2.5, ctx.currentTime);

      // Slow organic LFO for wind breathing
      const lfo = ctx.createOscillator();
      lfo.frequency.setValueAtTime(0.08, ctx.currentTime); // ~12 sec breath cycle
      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(140, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(windFilter.frequency);

      // Gentle wind gain node
      this.windGain = ctx.createGain();
      this.windGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      this.windGain.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 1.5); // Warm subtle background

      noiseSource.connect(windFilter);
      windFilter.connect(this.windGain);
      this.windGain.connect(this.ambientBusGain);

      noiseSource.start();
      lfo.start();
      this.windNode = noiseSource;
    } catch {}
  }

  // Sparse Procedural Wood Creak (Physical Karplus/Comb Resonance)
  public synthesizeSparseWoodCreak() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.ambientBusGain) return;

    try {
      const now = ctx.currentTime;
      const baseFreq = 75 + Math.random() * 45; // Low wooden fundamental

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.7, now + 0.4);

      filter.type = "bandpass";
      filter.frequency.setValueAtTime(320 + Math.random() * 180, now);
      filter.Q.setValueAtTime(4.0, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.04, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ambientBusGain);

      osc.start(now);
      osc.stop(now + 0.5);
    } catch {}
  }

  // Sparse Distant Pentatonic / Lydian Bell Tone
  public synthesizeSparseDistantTone() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.ambientBusGain) return;

    try {
      const now = ctx.currentTime;
      const freq = BASE_PENTATONIC[Math.floor(Math.random() * BASE_PENTATONIC.length)];
      const panVal = (Math.random() * 2 - 1) * 0.7; // Spatial spread

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      let panner: StereoPannerNode | null = null;

      try {
        if (ctx.createStereoPanner) {
          panner = ctx.createStereoPanner();
          panner.pan.setValueAtTime(panVal, now);
        }
      } catch {}

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(freq, now);

      // Detuned soft overtone
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(freq * 1.003, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.05, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

      osc1.connect(gain);
      osc2.connect(gain);

      if (panner) {
        gain.connect(panner);
        panner.connect(this.ambientBusGain);
      } else {
        gain.connect(this.ambientBusGain);
      }

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 3.3);
      osc2.stop(now + 3.3);
    } catch {}
  }

  // Sparse Crystalline Texture Shimmer (FM Synthesis)
  public synthesizeSparseCrystalShimmer() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.ambientBusGain) return;

    try {
      const now = ctx.currentTime;
      const carrierFreq = 1600 + Math.random() * 1200;
      const modFreq = 220 + Math.random() * 80;

      const carrier = ctx.createOscillator();
      const modulator = ctx.createOscillator();
      const modGain = ctx.createGain();
      const outGain = ctx.createGain();

      carrier.type = "sine";
      carrier.frequency.setValueAtTime(carrierFreq, now);

      modulator.type = "sine";
      modulator.frequency.setValueAtTime(modFreq, now);
      modGain.gain.setValueAtTime(80, now);

      modulator.connect(carrier.frequency);

      outGain.gain.setValueAtTime(0.0001, now);
      outGain.gain.linearRampToValueAtTime(0.03, now + 0.2);
      outGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.0);

      carrier.connect(outGain);
      outGain.connect(this.ambientBusGain);

      carrier.start(now);
      modulator.start(now);
      carrier.stop(now + 2.1);
      modulator.stop(now + 2.1);
    } catch {}
  }

  // ==========================================
  // GNOME COMPANION SOUND BANK
  // ==========================================

  // Tiny Gnome Footsteps (Delicate tap-rustle with stereo spatial jitter)
  public playGnomeFootstep(pan: number = 0) {
    if (!this.isSoundEnabled() || !this.settings.gnomeSoundsEnabled) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      const basePitch = 480 + Math.random() * 160;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(basePitch, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.035);

      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1200, now);
      filter.Q.setValueAtTime(1.5, now);

      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

      let panner: StereoPannerNode | null = null;
      try {
        if (ctx.createStereoPanner) {
          panner = ctx.createStereoPanner();
          panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, pan)), now);
        }
      } catch {}

      osc.connect(filter);
      filter.connect(gain);

      if (panner) {
        gain.connect(panner);
        panner.connect(this.eventBusGain);
      } else {
        gain.connect(this.eventBusGain);
      }

      osc.start(now);
      osc.stop(now + 0.045);
    } catch {}
  }

  // Soft Gnome Cloak / Cloth Rustle
  public playGnomeClothRustle(pan: number = 0) {
    if (!this.isSoundEnabled() || !this.settings.gnomeSoundsEnabled) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const bufferSize = ctx.sampleRate * 0.08;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.05;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1800, now);
      filter.frequency.exponentialRampToValueAtTime(600, now + 0.07);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.04, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.eventBusGain);

      noise.start(now);
      noise.stop(now + 0.08);
    } catch {}
  }

  // Melodious Divine Companion & Worker Bee Humming
  public playGnomeHum() {
    if (!this.isSoundEnabled() || !this.settings.gnomeSoundsEnabled) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const pentatonicPhrase = [
        BASE_PENTATONIC[2],
        BASE_PENTATONIC[4],
        BASE_PENTATONIC[5],
        BASE_PENTATONIC[7],
      ];

      pentatonicPhrase.forEach((freq, idx) => {
        const noteStart = now + idx * 0.16;
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, noteStart);

        // Vocal vibrato
        lfo.type = "sine";
        lfo.frequency.setValueAtTime(5.5, noteStart);
        lfoGain.gain.setValueAtTime(6, noteStart);
        lfo.connect(osc.frequency);

        gain.gain.setValueAtTime(0.0001, noteStart);
        gain.gain.linearRampToValueAtTime(0.045, noteStart + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.19);

        osc.connect(gain);
        gain.connect(this.eventBusGain!);

        osc.start(noteStart);
        lfo.start(noteStart);
        osc.stop(noteStart + 0.2);
        lfo.stop(noteStart + 0.2);
      });
    } catch {}
  }

  // Gentle Pure Sine Gnome Whistle
  public playGnomeWhistle() {
    if (!this.isSoundEnabled() || !this.settings.gnomeSoundsEnabled) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const startFreq = 880 + Math.random() * 200;
      const endFreq = startFreq + (Math.random() > 0.5 ? 220 : -180);

      osc.type = "sine";
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.18);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.04, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      osc.connect(gain);
      gain.connect(this.eventBusGain);

      osc.start(now);
      osc.stop(now + 0.25);
    } catch {}
  }

  // Artisan Gnome Tool (Chisel, Hammer, Plane, Oil Buff, Mallet)
  public playGnomeTool(toolType: "chisel" | "hammer" | "plane" | "buff" | "tap" = "tap") {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      if (toolType === "chisel") {
        // Wood scraping chirp
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(420 + Math.random() * 80, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.04);
        gain.gain.setValueAtTime(0.04, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
        osc.connect(gain);
        gain.connect(this.eventBusGain);
        osc.start(now);
        osc.stop(now + 0.05);
      } else if (toolType === "hammer") {
        // Wood mallet tap
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(680 + Math.random() * 100, now);
        osc.frequency.exponentialRampToValueAtTime(180, now + 0.045);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
        osc.connect(gain);
        gain.connect(this.eventBusGain);
        osc.start(now);
        osc.stop(now + 0.06);
      } else if (toolType === "buff") {
        // Organic oil polish chime
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(480, now);
        osc.frequency.exponentialRampToValueAtTime(960, now + 0.09);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
        osc.connect(gain);
        gain.connect(this.eventBusGain);
        osc.start(now);
        osc.stop(now + 0.12);
      } else {
        // Subtle tactile wood tap
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(260, now + 0.035);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
        osc.connect(gain);
        gain.connect(this.eventBusGain);
        osc.start(now);
        osc.stop(now + 0.045);
      }
    } catch {}
  }

  // Gentle Divine Worker Bee Hum & Friendly Buzz (Warm harmonic A3 220Hz with soft pentatonic chime)
  public playBeeGentleBuzz() {
    if (!this.isSoundEnabled() || !this.settings.gnomeSoundsEnabled) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      // Bee primary warm harmonic buzz
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      const baseFreq = 220 + Math.random() * 20; // ~A3 frequency of honeybee wingbeat
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.linearRampToValueAtTime(baseFreq * 1.08, now + 0.08);
      osc.frequency.linearRampToValueAtTime(baseFreq * 0.96, now + 0.16);

      sub.type = "sine";
      sub.frequency.setValueAtTime(baseFreq * 2, now); // 2nd harmonic warmth

      // Warm low-pass filter to make it gentle, cozy, friendly and never harsh
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(750, now);
      filter.Q.setValueAtTime(1.8, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(this.eventBusGain);

      osc.start(now);
      sub.start(now);
      osc.stop(now + 0.22);
      sub.stop(now + 0.22);
    } catch {}
  }

  // Kind Nectar Droplet & Pollen Chime
  public playNectarChime() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const notes = [554.37, 659.25, 880, 1108.73]; // Golden pentatonic honey chord
      const freq = notes[Math.floor(Math.random() * notes.length)];

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.33, now + 0.12);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.05, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

      osc.connect(gain);
      gain.connect(this.eventBusGain);

      osc.start(now);
      osc.stop(now + 0.3);
    } catch {}
  }

  // Playful Worker Bee Vocalization / Friendly Chirp
  public playGnomeVocalization() {
    this.playBeeGentleBuzz();
  }

  // ==========================================
  // DIMENSIONAL PORTALS SOUND BANK (Opening, Closing, Shimmer, Spatial Move)
  // ==========================================

  // Dimensional Portal Opening with Spatial Panning
  public playPortalOpen(panDirection: "left_to_right" | "right_to_left" | "center" = "center") {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(260, now);
      osc1.frequency.exponentialRampToValueAtTime(780, now + 0.28);

      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(264, now); // Slight binaural beat
      osc2.frequency.exponentialRampToValueAtTime(784, now + 0.28);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(200, now);
      filter.frequency.exponentialRampToValueAtTime(3200, now + 0.25);
      filter.Q.setValueAtTime(3.5, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

      let panner: StereoPannerNode | null = null;
      try {
        if (ctx.createStereoPanner) {
          panner = ctx.createStereoPanner();
          const startPan = panDirection === "left_to_right" ? -0.8 : panDirection === "right_to_left" ? 0.8 : 0;
          const endPan = panDirection === "left_to_right" ? 0.8 : panDirection === "right_to_left" ? -0.8 : 0;
          panner.pan.setValueAtTime(startPan, now);
          panner.pan.linearRampToValueAtTime(endPan, now + 0.3);
        }
      } catch {}

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);

      if (panner) {
        gain.connect(panner);
        panner.connect(this.eventBusGain);
      } else {
        gain.connect(this.eventBusGain);
      }

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.35);
      osc2.stop(now + 0.35);
    } catch {}
  }

  // Dimensional Portal Closing
  public playPortalClose(pan: number = 0) {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(720, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.22);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2800, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.2);

      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.eventBusGain);

      osc.start(now);
      osc.stop(now + 0.25);
    } catch {}
  }

  // Portal Harmonic Shimmer
  public playPortalShimmer() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const chord = [880, 1108.73, 1318.51, 1661.22];
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.04);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.04);
        gain.gain.linearRampToValueAtTime(0.04, now + idx * 0.04 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.04 + 0.28);
        osc.connect(gain);
        gain.connect(this.eventBusGain!);
        osc.start(now + idx * 0.04);
        osc.stop(now + idx * 0.04 + 0.3);
      });
    } catch {}
  }

  // ==========================================
  // APP ACTIONS (Generate, Modify, Validate, Export)
  // ==========================================

  // Organic Generative Spoon Bloom Sound
  public playDesignGenerate() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      // Golden ratio harmonic chord bloom (Root, Maj 3rd, 5th, 9th)
      const chord = [329.63, 415.3, 493.88, 659.25, 740.0]; // E Maj9 bloom
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.05);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.05);
        gain.gain.linearRampToValueAtTime(0.06, now + idx * 0.05 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.05 + 0.45);

        osc.connect(gain);
        gain.connect(this.eventBusGain!);
        osc.start(now + idx * 0.05);
        osc.stop(now + idx * 0.05 + 0.5);
      });
    } catch {}
  }

  // Subtle Parameter Modification Tactile Notch
  public playDesignModify() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(550, now + 0.03);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
      osc.connect(gain);
      gain.connect(this.eventBusGain);
      osc.start(now);
      osc.stop(now + 0.04);
    } catch {}
  }

  // CNC Geometry Validation Sound (Reassuring Golden Ratio Chord)
  public playDesignValidate() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const notes = [587.33, 880.0, 1174.66]; // D5, A5, D6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.04);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.04);
        gain.gain.linearRampToValueAtTime(0.07, now + idx * 0.04 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.04 + 0.35);
        osc.connect(gain);
        gain.connect(this.eventBusGain!);
        osc.start(now + idx * 0.04);
        osc.stop(now + idx * 0.04 + 0.38);
      });
    } catch {}
  }

  // Exporting Spoon Designs / CNC Documentation Package
  public playDesignExport() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const notes = [440, 554.37, 659.25, 880, 1318.51];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + idx * 0.05);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.05);
        gain.gain.linearRampToValueAtTime(0.08, now + idx * 0.05 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.05 + 0.4);
        osc.connect(gain);
        gain.connect(this.eventBusGain!);
        osc.start(now + idx * 0.05);
        osc.stop(now + idx * 0.05 + 0.45);
      });
    } catch {}
  }

  // ==========================================
  // RARE EVENTS (Interactions, Discoveries, Celebrations)
  // ==========================================

  // Gnomes Interacting (Dual-voice whisper & harmonic chime)
  public playGnomeInteraction() {
    if (!this.isSoundEnabled() || !this.settings.gnomeSoundsEnabled) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      // Sprite A vocalization
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(620, now);
      osc1.frequency.exponentialRampToValueAtTime(840, now + 0.08);
      gain1.gain.setValueAtTime(0.05, now);
      gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      osc1.connect(gain1);
      gain1.connect(this.eventBusGain);
      osc1.start(now);
      osc1.stop(now + 0.1);

      // Sprite B responsive vocalization (0.12s later)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(840, now + 0.12);
      osc2.frequency.exponentialRampToValueAtTime(1120, now + 0.22);
      gain2.gain.setValueAtTime(0.05, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc2.connect(gain2);
      gain2.connect(this.eventBusGain);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.25);
    } catch {}
  }

  // Gnome Discovery (Wonderous Ascending Modal Arpeggio)
  public playDiscovery() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const notes = [440, 554.37, 659.25, 880, 1108.73, 1318.51];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.06);
        gain.gain.linearRampToValueAtTime(0.07, now + idx * 0.06 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.4);
        osc.connect(gain);
        gain.connect(this.eventBusGain!);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.45);
      });
    } catch {}
  }

  // Tiny Celebration (Delicate cascade of bells)
  public playCelebration() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const notes = [659.25, 783.99, 987.77, 1318.51, 1567.98];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.045);
        gain.gain.setValueAtTime(0.06, now + idx * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + 0.22);
        osc.connect(gain);
        gain.connect(this.eventBusGain!);
        osc.start(now + idx * 0.045);
        osc.stop(now + idx * 0.045 + 0.25);
      });
    } catch {}
  }

  // ==========================================
  // VERY RARE "END OF TIMES" (ESCHATOLOGY) SYMPHONY
  // Tension -> Instability -> Sublime Peaceful Resolution
  // ==========================================
  public playEschatologySymphony() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.masterGain) return;

    try {
      const now = ctx.currentTime;

      // 1. Stage 1: Atmospheric Tension (Deep 50Hz/52Hz Binaural Drone + Slow Tape Flutter)
      const droneOsc1 = ctx.createOscillator();
      const droneOsc2 = ctx.createOscillator();
      const droneGain = ctx.createGain();
      const droneFilter = ctx.createBiquadFilter();

      droneOsc1.type = "sawtooth";
      droneOsc1.frequency.setValueAtTime(50, now);
      droneOsc1.frequency.linearRampToValueAtTime(75, now + 2.5);

      droneOsc2.type = "sine";
      droneOsc2.frequency.setValueAtTime(52.5, now);
      droneOsc2.frequency.linearRampToValueAtTime(78, now + 2.5);

      droneFilter.type = "lowpass";
      droneFilter.frequency.setValueAtTime(140, now);
      droneFilter.frequency.exponentialRampToValueAtTime(600, now + 2.4);

      droneGain.gain.setValueAtTime(0.0001, now);
      droneGain.gain.linearRampToValueAtTime(0.09, now + 0.8);
      droneGain.gain.linearRampToValueAtTime(0.12, now + 2.2);
      droneGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.0);

      droneOsc1.connect(droneFilter);
      droneOsc2.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(this.masterCompressor!);

      droneOsc1.start(now);
      droneOsc2.start(now);
      droneOsc1.stop(now + 3.1);
      droneOsc2.stop(now + 3.1);

      // 2. Stage 2: Dimensional Instability & Swirling Vortex (1.2s - 2.8s)
      const vortexOsc = ctx.createOscillator();
      const vortexLfo = ctx.createOscillator();
      const vortexLfoGain = ctx.createGain();
      const vortexGain = ctx.createGain();

      vortexOsc.type = "sawtooth";
      vortexOsc.frequency.setValueAtTime(120, now + 1.0);
      vortexOsc.frequency.exponentialRampToValueAtTime(440, now + 2.7);

      vortexLfo.frequency.setValueAtTime(7.0, now + 1.0);
      vortexLfoGain.gain.setValueAtTime(35, now + 1.0);
      vortexLfo.connect(vortexOsc.frequency);

      vortexGain.gain.setValueAtTime(0.0001, now + 1.0);
      vortexGain.gain.linearRampToValueAtTime(0.07, now + 2.0);
      vortexGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

      vortexOsc.connect(vortexGain);
      vortexGain.connect(this.masterCompressor!);

      vortexOsc.start(now + 1.0);
      vortexLfo.start(now + 1.0);
      vortexOsc.stop(now + 3.3);
      vortexLfo.stop(now + 3.3);

      // 3. Stage 3: Beautiful Peaceful Resolution (2.8s -> 6.5s)
      // Sublime Warm Golden Major 9th Chord Bloom fading into serene quiet
      const resolutionChord = [130.81, 196.0, 246.94, 293.66, 392.0, 493.88, 587.33, 880.0];
      const resStart = now + 2.8;

      resolutionChord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, resStart + idx * 0.03);

        gain.gain.setValueAtTime(0.0001, resStart + idx * 0.03);
        gain.gain.linearRampToValueAtTime(0.07, resStart + idx * 0.03 + 0.3);
        gain.gain.exponentialRampToValueAtTime(0.0001, resStart + idx * 0.03 + 3.8);

        osc.connect(gain);
        gain.connect(this.masterCompressor!);

        osc.start(resStart + idx * 0.03);
        osc.stop(resStart + idx * 0.03 + 4.0);
      });
    } catch {}
  }

  // ==========================================
  // BASIC UI TACTILE CLICKS & LEGACY HOOKS
  // ==========================================
  public playClick() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.035);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
      osc.connect(gain);
      gain.connect(this.eventBusGain);
      osc.start(now);
      osc.stop(now + 0.04);
    } catch {}
  }

  public playWindowZoom() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.07);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      osc.connect(gain);
      gain.connect(this.eventBusGain);
      osc.start(now);
      osc.stop(now + 0.08);
    } catch {}
  }

  public playBubbleSnap() {
    if (!this.isSoundEnabled()) return;
    const ctx = this.getContext();
    if (!ctx || !this.eventBusGain) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.05);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(gain);
      gain.connect(this.eventBusGain);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch {}
  }

  public playSaveSuccess() {
    this.playDesignValidate();
  }
}

export const ambientAudio = new AmbientCompanionAudioEngine();
