import { playSound, type SoundKind } from '../../shared/sound/audio';
import { vibrate } from '../../shared/feedback/haptics';

const HAPTICS: Record<SoundKind, number | number[]> = {
  echo: 18,
  absorb: [12, 40, 12],
  step: 8,
  bump: [10, 30],
  win: [20, 40, 20],
  lose: 60,
};

export function feedback(kind: SoundKind): void {
  playSound(kind);
  vibrate(HAPTICS[kind]);
}
