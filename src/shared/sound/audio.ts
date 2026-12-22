export type SoundKind = 'echo' | 'absorb' | 'step' | 'bump' | 'win' | 'lose';

let ctx: AudioContext | null = null;
let enabled = loadEnabled();

function loadEnabled(): boolean {
  try {
    return localStorage.getItem('echo-sound') !== 'off';
  } catch {
    return true;
  }
}

function getCtx(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

function tone(
  context: AudioContext,
  freq: number,
  duration: number,
  opts: { type?: OscillatorType; gain?: number; slideTo?: number; delay?: number } = {},
) {
  const start = context.currentTime + (opts.delay ?? 0);
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, start);
  if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, start + duration);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(opts.gain ?? 0.12, start + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(amp);
  amp.connect(context.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function isSoundEnabled(): boolean {
  return enabled;
}

export function setSoundEnabled(value: boolean): void {
  enabled = value;
  try {
    localStorage.setItem('echo-sound', value ? 'on' : 'off');
  } catch {
    // storage unavailable
  }
}

export function playSound(kind: SoundKind): void {
  const context = getCtx();
  if (!context) return;
  switch (kind) {
    case 'echo':
      tone(context, 220, 0.55, { slideTo: 880, gain: 0.14 });
      tone(context, 440, 0.4, { delay: 0.08, gain: 0.06, type: 'triangle' });
      break;
    case 'absorb':
      tone(context, 320, 0.35, { slideTo: 90, gain: 0.12, type: 'triangle' });
      break;
    case 'step':
      tone(context, 520, 0.06, { gain: 0.05 });
      break;
    case 'bump':
      tone(context, 110, 0.12, { gain: 0.1, type: 'square' });
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) =>
        tone(context, f, 0.22, { delay: i * 0.09, gain: 0.1 }),
      );
      break;
    case 'lose':
      [330, 247, 165].forEach((f, i) =>
        tone(context, f, 0.3, { delay: i * 0.14, gain: 0.1, type: 'triangle' }),
      );
      break;
  }
}
