import { formatLakhsSpoken } from '@/engine/format';

export interface AudioSettings {
  unlocked: boolean;
  muted: boolean;
  voiceEnabled: boolean;
  sfxEnabled: boolean;
  voiceVolume: number; // 0..1
  sfxVolume: number; // 0..1
}

export interface BroadcastCaption {
  id: number;
  text: string;
  kind: 'entry' | 'bid' | 'warning' | 'result';
  timestampMs: number;
}

type SettingsListener = (settings: AudioSettings) => void;
type CaptionListener = (caption: BroadcastCaption | null) => void;

class AudioControllerImpl {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private settings: AudioSettings = {
    unlocked: false,
    muted: false,
    voiceEnabled: true,
    sfxEnabled: true,
    voiceVolume: 0.9,
    sfxVolume: 0.75,
  };
  private settingsListeners = new Set<SettingsListener>();
  private captionListeners = new Set<CaptionListener>();
  private currentCaption: BroadcastCaption | null = null;
  private captionCounter = 0;
  private captionClearTimer: ReturnType<typeof setTimeout> | null = null;
  private selectedVoice: SpeechSynthesisVoice | null = null;

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public subscribeSettings(listener: SettingsListener): () => void {
    this.settingsListeners.add(listener);
    listener(this.getSettings());
    return () => {
      this.settingsListeners.delete(listener);
    };
  }

  public subscribeCaption(listener: CaptionListener): () => void {
    this.captionListeners.add(listener);
    listener(this.currentCaption);
    return () => {
      this.captionListeners.delete(listener);
    };
  }

  private emitSettings(): void {
    const snap = this.getSettings();
    for (const l of this.settingsListeners) l(snap);
  }

  private emitCaption(text: string, kind: BroadcastCaption['kind']): void {
    this.captionCounter += 1;
    const cap: BroadcastCaption = {
      id: this.captionCounter,
      text,
      kind,
      timestampMs: Date.now(),
    };
    this.currentCaption = cap;
    for (const l of this.captionListeners) l(cap);

    if (this.captionClearTimer) clearTimeout(this.captionClearTimer);
    this.captionClearTimer = setTimeout(() => {
      this.currentCaption = null;
      for (const l of this.captionListeners) l(null);
    }, 5500);
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.pickVoice();
    if (!this.settings.unlocked) {
      this.settings.unlocked = true;
      this.emitSettings();
    }
  }

  public updateSettings(patch: Partial<Omit<AudioSettings, 'unlocked'>>): void {
    this.settings = { ...this.settings, ...patch };
    if (this.settings.muted || !this.settings.voiceEnabled) {
      this.cancelSpeech();
    }
    this.emitSettings();
  }

  public toggleMute(): void {
    this.updateSettings({ muted: !this.settings.muted });
  }

  public toggleVoice(): void {
    this.updateSettings({ voiceEnabled: !this.settings.voiceEnabled });
  }

  private pickVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    if (this.selectedVoice) return this.selectedVoice;
    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) return null;

    const preferredLangs = ['en-IN', 'en-GB', 'en-AU', 'en-US'];
    for (const lang of preferredLangs) {
      const match = voices.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
      if (match) {
        this.selectedVoice = match;
        return match;
      }
    }
    const anyEn = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    this.selectedVoice = anyEn ?? voices[0] ?? null;
    return this.selectedVoice;
  }

  public cancelSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech synthesis quirks
      }
    }
  }

  private speak(text: string, kind: BroadcastCaption['kind']): void {
    this.emitCaption(text, kind);
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      !this.settings.unlocked ||
      this.settings.muted ||
      !this.settings.voiceEnabled
    ) {
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voice = this.pickVoice();
      if (voice) utter.voice = voice;
      utter.rate = 1.05;
      utter.pitch = 0.95;
      utter.volume = Math.max(0, Math.min(1, this.settings.voiceVolume));
      window.speechSynthesis.speak(utter);
    } catch {
      // Graceful fallback when speech synthesis is unavailable
    }
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const durationSec = 1.2;
    const len = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private canPlaySfx(): boolean {
    return (
      typeof window !== 'undefined' &&
      this.settings.unlocked &&
      !this.settings.muted &&
      this.settings.sfxEnabled &&
      this.ctx !== null
    );
  }

  // -------------------------------------------------------------------------
  // Synthesized Web Audio SFX
  // -------------------------------------------------------------------------

  /** Mechanical click on each paddle raise */
  public playPaddleClick(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vol = this.settings.sfxVolume;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);

    gain.gain.setValueAtTime(0.28 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Low heartbeat pulse at 3s, 2s, and 1s */
  public playHeartbeat(secondsLeft: number): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vol = this.settings.sfxVolume;
    const intensity = secondsLeft <= 1 ? 1.2 : secondsLeft <= 2 ? 1.0 : 0.85;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(76, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);

    gain.gain.setValueAtTime(0.32 * vol * intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** Resonant wooden gavel knock + filtered stadium crowd-cheer burst on SOLD */
  public playGavelSold(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vol = this.settings.sfxVolume;

    // 1. Resonant wooden gavel thud
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(195, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(68, now + 0.18);
    bodyGain.gain.setValueAtTime(0.55 * vol, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.25);

    // Wood transient snap
    const snapOsc = ctx.createOscillator();
    const snapGain = ctx.createGain();
    snapOsc.type = 'square';
    snapOsc.frequency.setValueAtTime(640, now);
    snapOsc.frequency.exponentialRampToValueAtTime(160, now + 0.04);
    snapGain.gain.setValueAtTime(0.22 * vol, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    snapOsc.connect(snapGain);
    snapGain.connect(ctx.destination);
    snapOsc.start(now);
    snapOsc.stop(now + 0.05);

    // 2. Crowd cheer noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.ensureNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now + 0.08);
    filter.Q.setValueAtTime(0.7, now + 0.08);

    const cheerGain = ctx.createGain();
    cheerGain.gain.setValueAtTime(0.001, now + 0.06);
    cheerGain.gain.linearRampToValueAtTime(0.24 * vol, now + 0.22);
    cheerGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

    noise.connect(filter);
    filter.connect(cheerGain);
    cheerGain.connect(ctx.destination);
    noise.start(now + 0.06);
    noise.stop(now + 1.18);
  }

  /** Soft muted low tone on UNSOLD */
  public playUnsold(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vol = this.settings.sfxVolume;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.32);

    gain.gain.setValueAtTime(0.2 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  // -------------------------------------------------------------------------
  // Auction Broadcast Commentary Lines
  // -------------------------------------------------------------------------
  public announceEntry(setNumber: number, playerName: string, basePriceLakhs: number): void {
    const line = `Next player in Set ${setNumber}, ${playerName}, base price ${formatLakhsSpoken(basePriceLakhs)}.`;
    this.speak(line, 'entry');
  }

  public announceBid(amountLakhs: number, franchiseShortName: string): void {
    this.playPaddleClick();
    const line = `${formatLakhsSpoken(amountLakhs)} with ${franchiseShortName}!`;
    this.speak(line, 'bid');
  }

  public announceGoingOnce(): void {
    const line = 'Going once… Going twice…';
    this.speak(line, 'warning');
  }

  public announceSold(franchiseName: string, amountLakhs: number): void {
    this.playGavelSold();
    const line = `Sold to ${franchiseName} for ${formatLakhsSpoken(amountLakhs)}!`;
    this.speak(line, 'result');
  }

  public announceUnsold(playerName: string): void {
    this.playUnsold();
    const line = `${playerName}. Unsold.`;
    this.speak(line, 'result');
  }
}

export const audioController = new AudioControllerImpl();
