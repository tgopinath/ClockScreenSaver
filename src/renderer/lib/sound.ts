/**
 * Ambient sounds and alarm tones, made with Web Audio at run time: no sound files, nothing
 * downloaded. Noise is generated once into a looping buffer; alarm tones are short
 * oscillator notes repeated while the alarm rings.
 */
import type { AlarmSound, AmbientSound } from '../../shared/extras';

type NoiseKind = Exclude<AmbientSound, 'off'>;

/** Seconds of sound in each looping buffer (waves need a whole swell). */
export const LOOP_SECONDS: Record<NoiseKind, number> = { white: 4, pink: 4, brown: 4, rain: 6, waves: 10, fan: 4 };

/**
 * Fills `out` with one loop of the given sound. Pure apart from `rand`, so it can be tested.
 * Levels are kept roughly equal across sounds so switching doesn't jump in volume.
 */
export function fillNoise(kind: NoiseKind, out: Float32Array, sampleRate: number, rand: () => number = Math.random): void {
  const n = out.length;
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  let brown = 0, lp = 0, hp = 0, prev = 0;
  const pink = (w: number) => {
    // Paul Kellet's refined pink-noise filter.
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    const v = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
    b6 = w * 0.115926;
    return v * 0.11;
  };
  const nextBrown = (w: number) => {
    brown = (brown + 0.02 * w) / 1.02;
    return brown * 3.5;
  };
  let drop = 0;
  for (let i = 0; i < n; i++) {
    const w = rand() * 2 - 1;
    let v: number;
    switch (kind) {
      case 'white':
        v = w * 0.35;
        break;
      case 'pink':
        v = pink(w);
        break;
      case 'brown':
        v = nextBrown(w);
        break;
      case 'fan': {
        lp += (nextBrown(w) - lp) * 0.12;
        v = lp * 1.6;
        break;
      }
      case 'rain': {
        // Bright hiss (high-passed pink) with a scattering of soft drops.
        const p = pink(w);
        hp = 0.92 * (hp + p - prev);
        prev = p;
        if (rand() < 18 / sampleRate) drop = 0.25 + rand() * 0.35;
        drop *= 0.996;
        v = hp * 0.9 + drop * (rand() * 2 - 1);
        break;
      }
      case 'waves': {
        // Brown noise swelling and falling twice per loop.
        const phase = (i / n) * Math.PI * 2;
        const swell = 0.25 + 0.75 * Math.pow(Math.sin(phase) * 0.5 + 0.5, 2);
        v = nextBrown(w) * swell;
        break;
      }
    }
    out[i] = Math.max(-1, Math.min(1, v));
  }
  // Fade the loop's ends into each other so it repeats without a click.
  const fade = Math.min(n >> 3, Math.round(sampleRate * 0.05));
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    out[i] = out[i] * t + out[n - fade + i] * (1 - t);
  }
}

interface AlarmPlay {
  sound: AlarmSound;
  volume: number;
  since: number;
}

/** Owns one AudioContext for the page: one ambient loop and, when needed, the alarm. */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private ambient: { kind: NoiseKind; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private alarmTimer: ReturnType<typeof setInterval> | null = null;
  private alarm: AlarmPlay | null = null;

  private context(): AudioContext {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  setAmbient(kind: AmbientSound, volume: number) {
    const cur = this.ambient;
    if (cur && cur.kind === kind) {
      cur.gain.gain.setTargetAtTime(volume * 0.6, this.context().currentTime, 0.2);
      return;
    }
    if (cur) this.fadeOut(cur);
    this.ambient = null;
    if (kind === 'off') return;
    const ctx = this.context();
    const buf = ctx.createBuffer(1, Math.round(ctx.sampleRate * LOOP_SECONDS[kind]), ctx.sampleRate);
    fillNoise(kind, buf.getChannelData(0), ctx.sampleRate);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(volume * 0.6, ctx.currentTime, 0.6);
    src.connect(gain).connect(ctx.destination);
    src.start();
    this.ambient = { kind, src, gain };
  }

  private fadeOut(a: { src: AudioBufferSourceNode; gain: GainNode }) {
    const ctx = this.context();
    a.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    a.src.stop(ctx.currentTime + 1.2);
  }

  /** Start, update or (with null) stop the alarm. */
  setAlarm(play: AlarmPlay | null) {
    this.alarm = play;
    if (!play) {
      if (this.alarmTimer) clearInterval(this.alarmTimer);
      this.alarmTimer = null;
      return;
    }
    if (this.alarmTimer) return;
    const ring = () => this.alarm && this.playAlarmPhrase(this.alarm);
    ring();
    this.alarmTimer = setInterval(ring, 2400);
  }

  /** One short phrase of the alarm; repeated every couple of seconds. */
  private playAlarmPhrase(a: AlarmPlay) {
    const ctx = this.context();
    // "Rise" starts quietly and reaches full volume after a minute.
    const ramp = a.sound === 'rise' ? Math.min(1, 0.15 + (Date.now() - a.since) / 60_000) : 1;
    const vol = a.volume * ramp * 0.5;
    const t0 = ctx.currentTime + 0.02;
    const notes: [number, number, number, OscillatorType][] =
      a.sound === 'beeps'
        ? [0, 0.25, 0.5, 0.75].map((t) => [t, 880, 0.14, 'square'] as [number, number, number, OscillatorType])
        : [
            [0, 784, 1.1, 'sine'],
            [0.35, 988, 1.1, 'sine'],
            [0.7, 1175, 1.4, 'sine'],
          ];
    for (const [at, freq, len, type] of notes) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const peak = type === 'square' ? vol * 0.25 : vol;
      g.gain.setValueAtTime(0, t0 + at);
      g.gain.linearRampToValueAtTime(peak, t0 + at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
      osc.connect(g).connect(ctx.destination);
      osc.start(t0 + at);
      osc.stop(t0 + at + len + 0.05);
    }
  }

  /** A short sample of an alarm sound (for the Alarm page). */
  preview(sound: AlarmSound, volume: number) {
    this.playAlarmPhrase({ sound, volume, since: Date.now() - 60_000 });
  }

  stopAll() {
    this.setAlarm(null);
    this.setAmbient('off', 0);
  }
}

export const engine = typeof window !== 'undefined' && 'AudioContext' in window ? new SoundEngine() : null;
