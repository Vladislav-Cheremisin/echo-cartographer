import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isSoundEnabled, playSound, setSoundEnabled } from './audio';
import { feedback } from '../../features/feedback';

function mockAudio() {
  const osc = {
    type: 'sine',
    frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
  const gain = {
    gain: {
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(),
  };
  const ctx = {
    currentTime: 0,
    state: 'running',
    destination: {},
    resume: vi.fn(),
    createOscillator: vi.fn(() => osc),
    createGain: vi.fn(() => gain),
  };
  return { ctx };
}

function installAudio(ctx: unknown) {
  const Ctor = function FakeAudioContext() {
    return ctx;
  } as unknown as typeof AudioContext;
  (window as unknown as { AudioContext: typeof AudioContext }).AudioContext = Ctor;
  return Ctor;
}

describe('sound', () => {
  beforeEach(() => {
    localStorage.clear();
    setSoundEnabled(true);
    vi.restoreAllMocks();
  });

  it('toggles preference and persists it', () => {
    setSoundEnabled(false);
    expect(isSoundEnabled()).toBe(false);
    expect(localStorage.getItem('echo-sound')).toBe('off');
    setSoundEnabled(true);
    expect(localStorage.getItem('echo-sound')).toBe('on');
  });

  it('plays tones for echo and absorb when context exists', () => {
    const { ctx } = mockAudio();
    installAudio(ctx);
    playSound('echo');
    playSound('absorb');
    expect(ctx.createOscillator).toHaveBeenCalled();
    expect(ctx.createGain).toHaveBeenCalled();
  });

  it('does nothing when sound is disabled', () => {
    const { ctx } = mockAudio();
    installAudio(ctx);
    setSoundEnabled(false);
    playSound('echo');
    expect(vi.mocked(ctx.createOscillator)).not.toHaveBeenCalled();
  });

  it('vibrates via feedback module when navigator supports it', () => {
    const vibrateSpy = vi.fn();
    Object.defineProperty(navigator, 'vibrate', { value: vibrateSpy, configurable: true });
    const { ctx } = mockAudio();
    installAudio(ctx);
    feedback('echo');
    expect(vibrateSpy).toHaveBeenCalled();
  });
});
