export type SoundEffectType =
  | 'add'
  | 'save'
  | 'reconcile'
  | 'undo'
  | 'redo'
  | 'error';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay policy rejections
    });
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType = 'sine'
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Generates short, soft, non-intrusive interactive sounds using Web Audio API
 * with zero external audio downloads.
 */
export function playInteractiveSound(type: SoundEffectType, enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (type) {
      case 'add':
        playTone(ctx, 523.25, 0, 0.11, 0.055, 'triangle'); // C5
        playTone(ctx, 659.25, 0.075, 0.14, 0.055, 'triangle'); // E5
        break;
      case 'save':
        playTone(ctx, 493.88, 0, 0.09, 0.045, 'sine'); // B4
        playTone(ctx, 659.25, 0.065, 0.13, 0.05, 'sine'); // E5
        break;
      case 'reconcile':
        playTone(ctx, 523.25, 0, 0.14, 0.04, 'sine'); // C5
        playTone(ctx, 659.25, 0.06, 0.16, 0.04, 'sine'); // E5
        playTone(ctx, 783.99, 0.12, 0.2, 0.045, 'sine'); // G5
        break;
      case 'undo':
        playTone(ctx, 587.33, 0, 0.09, 0.045, 'sine'); // D5
        playTone(ctx, 440.0, 0.065, 0.12, 0.045, 'sine'); // A4
        break;
      case 'redo':
        playTone(ctx, 440.0, 0, 0.09, 0.045, 'sine'); // A4
        playTone(ctx, 587.33, 0.065, 0.12, 0.045, 'sine'); // D5
        break;
      case 'error':
        playTone(ctx, 240, 0, 0.09, 0.04, 'triangle');
        playTone(ctx, 195, 0.07, 0.11, 0.035, 'triangle');
        break;
    }
  } catch {
    // Ignore transient Web Audio errors
  }
}
