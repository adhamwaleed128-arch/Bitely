import type { Track } from '../types/music';
import { EQ_BANDS } from '../utils/playerLogic';

const SCALE_INTERVALS: Record<Track['synth']['scale'], number[]> = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  pentatonic: [0, 3, 5, 7, 10, 12, 15],
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Unified Web Audio playback engine supporting both:
 * 1) Real local audio files (mp3, wav, flac, ogg, m4a) via HTMLAudioElement
 * 2) Rich procedural multi-instrument studio synthesis for every catalog track
 *
 * Full DSP pipeline:
 * Source -> Vocal Remover Filter -> 10-Band EQ -> Compressor (Normalize) -> Master Gain -> Analyser -> Output
 */
export class BitelyAudioEngine {
  private ctx: AudioContext | null = null;
  private inputBus: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private vocalCutFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private activeTrack: Track | null = null;
  private isPlaying = false;
  private isLocalMode = false;
  private volume = 0.78;
  private muted = false;
  private playbackRate = 1.0;
  private vocalRemover = false;
  private normalize = true;
  private eqGains: number[] = EQ_BANDS.map(() => 0);

  private currentTime = 0;
  private currentDuration = 0;
  private loadToken = 0;
  private lastTickPerf = 0;
  private stepCursor = 0;
  private schedulerTimer: number | null = null;
  private timeListeners = new Set<(time: number, duration: number) => void>();
  private endListeners = new Set<() => void>();
  private errorListeners = new Set<(message: string) => void>();
  private freqArray: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));

  public onTimeUpdate(cb: (time: number, duration: number) => void): () => void {
    this.timeListeners.add(cb);
    return () => this.timeListeners.delete(cb);
  }

  public onEnded(cb: () => void): () => void {
    this.endListeners.add(cb);
    return () => this.endListeners.delete(cb);
  }

  public onError(cb: (message: string) => void): () => void {
    this.errorListeners.add(cb);
    return () => this.errorListeners.delete(cb);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.inputBus = this.ctx.createGain();
      this.inputBus.gain.value = 1;

      // Vocal remover notch filter targeting center vocal presence range
      this.vocalCutFilter = this.ctx.createBiquadFilter();
      this.vocalCutFilter.type = 'notch';
      this.vocalCutFilter.frequency.value = 1350;
      this.vocalCutFilter.Q.value = 0.9;
      this.vocalCutFilter.gain.value = 0;

      // 10-band graphic EQ
      this.eqFilters = EQ_BANDS.map((freq, idx) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.type = idx === 0 ? 'lowshelf' : idx === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.15;
        filter.gain.value = this.eqGains[idx] ?? 0;
        return filter;
      });

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 24;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.008;
      this.compressor.release.value = 0.22;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqArray = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      // Stereo ambient ping-style delay send for synth textures
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.34;
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.32;
      this.delayWet = this.ctx.createGain();
      this.delayWet.gain.value = 0.22;
      this.delayNode.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      this.delayNode.connect(this.delayWet);
      this.delayWet.connect(this.inputBus);

      // Connect DSP chain
      let head: AudioNode = this.inputBus;
      head.connect(this.vocalCutFilter);
      head = this.vocalCutFilter;
      for (const f of this.eqFilters) {
        head.connect(f);
        head = f;
      }
      head.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.applyVocalRemoverNode();
      this.applyNormalizeNode();

      // Create white noise buffer for soft percussion
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.5, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      // Setup audio element routed into DSP chain for BOTH local files & online /api/stream/* URLs
      this.mediaEl = new Audio();
      this.mediaEl.crossOrigin = 'anonymous';
      this.mediaEl.preload = 'metadata';
      this.mediaEl.addEventListener('timeupdate', () => {
        if (this.isLocalMode && this.mediaEl && this.activeTrack) {
          this.currentTime = this.mediaEl.currentTime;
          const dur = Number.isFinite(this.mediaEl.duration) && this.mediaEl.duration > 0
            ? this.mediaEl.duration
            : this.activeTrack.duration;
          this.emitTime(this.currentTime, dur);
        }
      });
      this.mediaEl.addEventListener('loadedmetadata', () => {
        if (this.isLocalMode && this.mediaEl && this.activeTrack) {
          const dur = Number.isFinite(this.mediaEl.duration) && this.mediaEl.duration > 0
            ? this.mediaEl.duration
            : this.activeTrack.duration;
          this.emitTime(this.mediaEl.currentTime, dur);
        }
      });
      this.mediaEl.addEventListener('ended', () => {
        if (this.isLocalMode) {
          this.isPlaying = false;
          this.emitEnded();
        }
      });
      this.mediaEl.addEventListener('error', () => {
        if (this.isLocalMode && this.activeTrack) {
          this.isPlaying = false;
          this.emitError(`Unable to play “${this.activeTrack.title}”. Try another track.`);
        }
      });
      this.mediaSource = this.ctx.createMediaElementSource(this.mediaEl);
      this.mediaSource.connect(this.inputBus);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private emitTime(time: number, duration: number) {
    this.currentDuration = duration > 0 ? duration : this.currentDuration;
    this.timeListeners.forEach((cb) => cb(time, this.currentDuration));
  }

  private emitEnded() {
    this.endListeners.forEach((cb) => cb());
  }

  private emitError(message: string) {
    this.errorListeners.forEach((cb) => cb(message));
  }

  public loadTrack(track: Track, autoPlay = true, startAt = 0) {
    const token = ++this.loadToken;
    const isSame = this.activeTrack?.id === track.id;
    this.activeTrack = track;
    this.isLocalMode = Boolean(track.audioUrl);
    this.currentDuration = track.duration;

    if (this.isLocalMode && track.audioUrl) {
      this.stopScheduler();
      const ctx = this.ensureContext();
      if (ctx && this.mediaEl) {
        const absoluteTarget = track.audioUrl.startsWith('/')
          ? `${window.location.origin}${track.audioUrl}`
          : track.audioUrl;
        if (!isSame || this.mediaEl.src !== absoluteTarget) {
          this.mediaEl.src = track.audioUrl;
          this.mediaEl.preload = autoPlay ? 'auto' : 'metadata';
          this.mediaEl.load();
        }
        this.mediaEl.playbackRate = this.playbackRate;
        this.currentTime = Math.max(0, startAt);
        if (startAt > 0) {
          const applySeek = () => {
            if (token !== this.loadToken || !this.mediaEl) return;
            try {
              const safeMax = Number.isFinite(this.mediaEl.duration) && this.mediaEl.duration > 0
                ? this.mediaEl.duration
                : startAt;
              this.mediaEl.currentTime = Math.max(0, Math.min(safeMax, startAt));
            } catch {}
          };
          if (this.mediaEl.readyState >= 1) applySeek();
          else this.mediaEl.addEventListener('loadedmetadata', applySeek, { once: true });
        }
        if (autoPlay) {
          this.mediaEl.play().catch(() => {
            if (token === this.loadToken) {
              this.isPlaying = false;
            }
          });
          this.isPlaying = true;
        } else {
          this.mediaEl.pause();
          this.isPlaying = false;
        }
      }
      this.emitTime(this.currentTime, track.duration);
      return;
    }

    // Synth track
    if (this.mediaEl) {
      this.mediaEl.pause();
    }
    this.currentTime = Math.max(0, Math.min(track.duration, startAt));
    const beatsPerSec = (track.synth.bpm * this.playbackRate) / 60;
    this.stepCursor = Math.floor(this.currentTime * beatsPerSec * 2);

    if (autoPlay) {
      this.ensureContext();
      this.isPlaying = true;
      this.lastTickPerf = performance.now();
      this.startScheduler();
      // Trigger immediate opening chord so playback feels instant
      if (this.ctx && this.ctx.state === 'running') {
        this.triggerSynthStep(this.stepCursor, track);
      }
    } else {
      this.isPlaying = false;
      this.stopScheduler();
    }
    this.emitTime(this.currentTime, track.duration);
  }

  public play() {
    if (!this.activeTrack) return;
    this.ensureContext();
    this.isPlaying = true;

    if (this.isLocalMode && this.mediaEl) {
      this.mediaEl.playbackRate = this.playbackRate;
      this.mediaEl.play().catch(() => {});
      return;
    }

    this.lastTickPerf = performance.now();
    this.startScheduler();
  }

  public pause() {
    this.isPlaying = false;
    if (this.isLocalMode && this.mediaEl) {
      this.mediaEl.pause();
    }
    this.stopScheduler();
  }

  public seek(seconds: number) {
    if (!this.activeTrack) return;
    const maxDur = this.currentDuration > 0 ? this.currentDuration : this.activeTrack.duration;
    const clamped = Math.max(0, Math.min(maxDur, seconds));
    this.currentTime = clamped;
    if (this.isLocalMode && this.mediaEl) {
      if (this.mediaEl.readyState >= 1) {
        try {
          this.mediaEl.currentTime = clamped;
        } catch {}
      } else {
        const token = this.loadToken;
        this.mediaEl.addEventListener(
          'loadedmetadata',
          () => {
            if (token !== this.loadToken || !this.mediaEl) return;
            try {
              this.mediaEl.currentTime = clamped;
            } catch {}
          },
          { once: true }
        );
      }
    } else {
      const beatsPerSec = (this.activeTrack.synth.bpm * this.playbackRate) / 60;
      this.stepCursor = Math.floor(clamped * beatsPerSec * 2);
      this.lastTickPerf = performance.now();
    }
    this.emitTime(this.currentTime, maxDur);
  }

  public setVolume(value: number) {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx) {
      const target = this.muted ? 0 : this.volume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.025);
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.025);
    }
  }

  public setEqGains(gains: number[]) {
    this.eqGains = gains.slice(0, EQ_BANDS.length);
    if (this.ctx) {
      this.eqFilters.forEach((filter, i) => {
        filter.gain.setTargetAtTime(this.eqGains[i] ?? 0, this.ctx!.currentTime, 0.03);
      });
    }
  }

  public setPlaybackRate(rate: number) {
    this.playbackRate = Math.max(0.5, Math.min(2.0, rate));
    if (this.mediaEl) {
      this.mediaEl.playbackRate = this.playbackRate;
    }
  }

  public setVocalRemover(enabled: boolean) {
    this.vocalRemover = enabled;
    this.applyVocalRemoverNode();
  }

  private applyVocalRemoverNode() {
    if (!this.vocalCutFilter || !this.ctx) return;
    // Notch out vocal band strongly when karaoke mode is active
    this.vocalCutFilter.type = this.vocalRemover ? 'notch' : 'peaking';
    this.vocalCutFilter.frequency.setTargetAtTime(1450, this.ctx.currentTime, 0.04);
    this.vocalCutFilter.Q.setTargetAtTime(this.vocalRemover ? 0.55 : 1.0, this.ctx.currentTime, 0.04);
    this.vocalCutFilter.gain.setTargetAtTime(this.vocalRemover ? -20 : 0, this.ctx.currentTime, 0.04);
  }

  public setNormalize(enabled: boolean) {
    this.normalize = enabled;
    this.applyNormalizeNode();
  }

  private applyNormalizeNode() {
    if (!this.compressor || !this.ctx) return;
    this.compressor.threshold.setTargetAtTime(this.normalize ? -18 : 0, this.ctx.currentTime, 0.04);
    this.compressor.ratio.setTargetAtTime(this.normalize ? 4 : 1, this.ctx.currentTime, 0.04);
  }

  public getFrequencyData(): Uint8Array {
    if (this.analyser && this.isPlaying) {
      this.analyser.getByteFrequencyData(this.freqArray);
      return this.freqArray;
    }
    this.freqArray.fill(0);
    return this.freqArray;
  }

  public getCurrentTime(): number {
    return this.currentTime;
  }

  public getDuration(): number {
    return this.currentDuration || this.activeTrack?.duration || 0;
  }

  private startScheduler() {
    if (this.schedulerTimer !== null) return;
    let lastStepTime = performance.now();

    this.schedulerTimer = window.setInterval(() => {
      if (!this.isPlaying || !this.activeTrack || this.isLocalMode) return;

      const now = performance.now();
      const dt = Math.min(0.25, (now - this.lastTickPerf) / 1000);
      this.lastTickPerf = now;
      this.currentTime += dt * this.playbackRate;

      const dur = this.activeTrack.duration;
      if (this.currentTime >= dur) {
        this.currentTime = dur;
        this.emitTime(dur, dur);
        this.isPlaying = false;
        this.stopScheduler();
        this.emitEnded();
        return;
      }

      const eighthMs = (60 / (this.activeTrack.synth.bpm * this.playbackRate) / 2) * 1000;
      if (now - lastStepTime >= eighthMs) {
        lastStepTime = now;
        this.stepCursor += 1;
        if (this.ctx && this.ctx.state === 'running') {
          this.triggerSynthStep(this.stepCursor, this.activeTrack);
        }
      }

      this.emitTime(this.currentTime, dur);
    }, 75);
  }

  private stopScheduler() {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  /**
   * Plays one musical 8th-note step tailored to each track's style, key, and progression.
   */
  private triggerSynthStep(step: number, track: Track) {
    const ctx = this.ctx;
    const bus = this.inputBus;
    if (!ctx || !bus) return;

    const now = ctx.currentTime;
    const { synth } = track;
    const scale = SCALE_INTERVALS[synth.scale];
    const barIndex = Math.floor(step / 8);
    const stepInBar = step % 8;
    const degree = synth.chordProgression[barIndex % synth.chordProgression.length];
    const beatSec = 60 / (synth.bpm * this.playbackRate);

    const getScaleMidi = (deg: number, octaveOffset = 0) => {
      const len = scale.length;
      const wrapped = ((deg % len) + len) % len;
      const octShift = Math.floor(deg / len);
      return synth.rootMidi + scale[wrapped] + (octShift + octaveOffset) * 12;
    };

    // 1. Lush pad / electric piano chord on beat 1 of each bar
    if (stepInBar === 0) {
      const chordTones = [getScaleMidi(degree), getScaleMidi(degree + 2), getScaleMidi(degree + 4)];
      if (synth.style === 'lofi' || synth.style === 'ambient' || synth.style === 'piano') {
        chordTones.push(getScaleMidi(degree + 6));
      }
      const chordDur = beatSec * 3.85;
      chordTones.forEach((midi, idx) => {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = synth.style === 'synthwave' ? 'sawtooth' : synth.style === 'piano' ? 'triangle' : 'sine';
        osc.detune.value = (idx - 1) * 5.5;
        osc.frequency.setValueAtTime(midiToFreq(midi), now);

        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(synth.style === 'piano' ? 2200 : 800 + synth.warmth * 900, now);
        lp.frequency.exponentialRampToValueAtTime(420, now + chordDur);

        const peak = synth.style === 'piano' ? 0.058 : 0.042;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + (synth.style === 'ambient' ? 0.35 : 0.035));
        g.gain.exponentialRampToValueAtTime(0.0001, now + chordDur);

        osc.connect(lp);
        lp.connect(g);
        g.connect(bus);
        if (this.delayNode && idx === 1) {
          g.connect(this.delayNode);
        }
        osc.start(now);
        osc.stop(now + chordDur + 0.05);
      });
    }

    // 2. Warm Bassline
    if (
      (synth.style === 'electronic' || synth.style === 'synthwave') &&
      (stepInBar === 0 || stepInBar === 2 || stepInBar === 4 || stepInBar === 6)
    ) {
      this.playBass(midiToFreq(getScaleMidi(degree, -1)), now, beatSec * 0.48, 0.14 * (0.65 + synth.energy * 0.35));
    } else if (stepInBar === 0 || stepInBar === 4) {
      this.playBass(midiToFreq(getScaleMidi(degree, -1)), now, beatSec * 1.1, 0.11);
    }

    // 3. Soft Melody / Arpeggio Lead (reduced when vocal remover / karaoke mode is enabled!)
    const melodyMix = this.vocalRemover ? 0.22 : 1.0;
    const shouldPlayLead =
      (synth.style === 'synthwave' && stepInBar % 2 === 1) ||
      (synth.style === 'electronic' && (stepInBar === 1 || stepInBar === 3 || stepInBar === 5 || stepInBar === 7)) ||
      (synth.style === 'indie' && (stepInBar === 0 || stepInBar === 3 || stepInBar === 6)) ||
      (synth.style === 'piano' && (stepInBar === 2 || stepInBar === 5 || stepInBar === 7)) ||
      (synth.style === 'lofi' && (stepInBar === 2 || stepInBar === 6)) ||
      (synth.style === 'ambient' && stepInBar === 4);

    if (shouldPlayLead && barIndex > 0) {
      const pattern = [0, 2, 4, 2, 5, 4, 3, 2];
      const leadMidi = getScaleMidi(degree + pattern[(step + barIndex) % pattern.length], 1);
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = synth.style === 'synthwave' || synth.style === 'indie' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(midiToFreq(leadMidi), now);
      filt.type = 'lowpass';
      filt.frequency.value = 1800 + synth.energy * 1600;
      const peak = (0.048 + synth.energy * 0.025) * melodyMix;
      const noteLen = synth.style === 'ambient' ? beatSec * 2.2 : beatSec * 0.72;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + noteLen);
      osc.connect(filt);
      filt.connect(g);
      g.connect(bus);
      if (this.delayNode) g.connect(this.delayNode);
      osc.start(now);
      osc.stop(now + noteLen + 0.04);
    }

    // 4. Tasteful Drums / Percussion
    if (synth.style !== 'ambient' && synth.style !== 'piano') {
      const isKick =
        synth.style === 'electronic' || synth.style === 'synthwave'
          ? stepInBar === 0 || stepInBar === 2 || stepInBar === 4 || stepInBar === 6
          : stepInBar === 0 || stepInBar === 5;
      if (isKick) {
        this.playKick(now, 0.19 * (0.6 + synth.energy * 0.4));
      }

      const isSnare = stepInBar === 4 || (synth.style === 'indie' && stepInBar === 2);
      if (isSnare && stepInBar === 4) {
        this.playSnare(now, 0.065 * (0.5 + synth.energy * 0.5));
      }

      const isHat = stepInBar % 2 === 1 || (synth.style === 'electronic' && stepInBar === 6);
      if (isHat) {
        this.playHat(now, 0.024 * (0.5 + synth.energy * 0.5));
      }
    }
  }

  private playBass(freq: number, now: number, dur: number, vol: number) {
    if (!this.ctx || !this.inputBus) return;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.inputBus);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  private playKick(now: number, vol: number) {
    if (!this.ctx || !this.inputBus) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.inputBus);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  private playSnare(now: number, vol: number) {
    if (!this.ctx || !this.inputBus || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 1800;
    hp.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.inputBus);
    src.start(now);
    src.stop(now + 0.14);
  }

  private playHat(now: number, vol: number) {
    if (!this.ctx || !this.inputBus || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.inputBus);
    src.start(now);
    src.stop(now + 0.06);
  }

  public dispose() {
    this.stopScheduler();
    if (this.mediaEl) {
      this.mediaEl.pause();
      this.mediaEl.src = '';
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const audioEngine = new BitelyAudioEngine();
