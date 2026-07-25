import type { GameSettings } from "../settings/GameSettings";

export type AudioCue =
  | "comms"
  | "alert"
  | "collect"
  | "impact"
  | "event"
  | "quack";

type AudioContextConstructor = typeof AudioContext;

export class AudioDirector {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private thrusterOscillator: OscillatorNode | null = null;
  private thrusterGain: GainNode | null = null;
  private unlocked = false;
  private settings: GameSettings;

  constructor(settings: GameSettings) {
    this.settings = settings;
  }

  updateSettings(settings: GameSettings): void {
    this.settings = settings;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(
        settings.muted ? 0 : 0.65,
        this.context.currentTime,
        0.02,
      );
    }
    if (settings.muted) this.setThruster(false);
    if (!settings.voiceEnabled && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  async unlock(): Promise<void> {
    if (this.unlocked) return;
    const constructor = (
      window.AudioContext ??
      (window as typeof window & {
        webkitAudioContext?: AudioContextConstructor;
      }).webkitAudioContext
    );
    if (!constructor) return;
    try {
      this.context = new constructor();
      this.master = this.context.createGain();
      this.master.gain.value = this.settings.muted ? 0 : 0.65;
      this.master.connect(this.context.destination);
      await this.context.resume();
      this.unlocked = true;
      this.playCue("comms");
    } catch {
      this.context = null;
      this.master = null;
    }
  }

  playCue(cue: AudioCue): void {
    if (!this.context || !this.master || this.settings.muted) return;
    const patterns: Record<
      AudioCue,
      readonly [frequency: number, durationS: number, gain: number, type: OscillatorType]
    > = {
      comms: [620, 0.08, 0.08, "sine"],
      alert: [190, 0.24, 0.12, "square"],
      collect: [880, 0.12, 0.09, "sine"],
      impact: [72, 0.22, 0.18, "triangle"],
      event: [410, 0.28, 0.1, "sawtooth"],
      quack: [240, 0.16, 0.14, "square"],
    };
    const [frequency, durationS, gainValue, type] = patterns[cue];
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(40, frequency * (cue === "quack" ? 1.8 : 0.72)),
      now + durationS,
    );
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationS);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + durationS);
  }

  setThruster(active: boolean): void {
    if (
      !active ||
      !this.context ||
      !this.master ||
      this.settings.muted
    ) {
      if (this.thrusterGain && this.context) {
        this.thrusterGain.gain.setTargetAtTime(
          0.0001,
          this.context.currentTime,
          0.025,
        );
      }
      if (this.thrusterOscillator) {
        const oscillator = this.thrusterOscillator;
        window.setTimeout(() => {
          try {
            oscillator.stop();
          } catch {
            // The oscillator may already be stopped during scene disposal.
          }
        }, 120);
      }
      this.thrusterOscillator = null;
      this.thrusterGain = null;
      return;
    }
    if (this.thrusterOscillator) return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = "sawtooth";
    oscillator.frequency.setValueAtTime(58, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.06);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start();
    this.thrusterOscillator = oscillator;
    this.thrusterGain = gain;
  }

  speak(message: string): void {
    if (
      !this.unlocked ||
      this.settings.muted ||
      !this.settings.voiceEnabled ||
      !("speechSynthesis" in window)
    ) {
      return;
    }
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = "ko-KR";
    utterance.rate = 1.06;
    utterance.pitch = 0.92;
    utterance.volume = 0.72;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  debugState(): {
    readonly unlocked: boolean;
    readonly muted: boolean;
    readonly voiceEnabled: boolean;
    readonly thrusterActive: boolean;
  } {
    return {
      unlocked: this.unlocked,
      muted: this.settings.muted,
      voiceEnabled: this.settings.voiceEnabled,
      thrusterActive: this.thrusterOscillator !== null,
    };
  }

  dispose(): void {
    this.setThruster(false);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    void this.context?.close();
    this.context = null;
    this.master = null;
    this.unlocked = false;
  }
}
