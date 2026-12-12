import { isDndActive } from './notificationSound';

let packAudioCtx = null;

function getPackAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!packAudioCtx || packAudioCtx.state === 'closed') {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      packAudioCtx = new AudioContextClass();
    }
  }
  if (packAudioCtx && packAudioCtx.state === 'suspended') {
    packAudioCtx.resume().catch(() => {});
  }
  return packAudioCtx;
}

export function playPackChargeSound() {
  if (isDndActive()) return;
  try {
    const ctx = getPackAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Rising energy shimmer
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.95);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.85);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.06);

    // Subtle heartbeat thumps
    [0.05, 0.38, 0.68].forEach((offset, idx) => {
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(85 + idx * 18, now + offset);
      sub.frequency.exponentialRampToValueAtTime(42, now + offset + 0.16);
      subGain.gain.setValueAtTime(0.16, now + offset);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(now + offset);
      sub.stop(now + offset + 0.2);
    });
  } catch {
    // Ignore audio errors
  }
}

export function playPackWalkoutDropSound() {
  if (isDndActive()) return;
  try {
    const ctx = getPackAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Impact bass drop
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(150, now);
    bass.frequency.exponentialRampToValueAtTime(42, now + 0.45);
    bassGain.gain.setValueAtTime(0.24, now);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    bass.connect(bassGain);
    bassGain.connect(ctx.destination);
    bass.start(now);
    bass.stop(now + 0.5);

    // Teaser pulse chimes
    [
      { freq: 392.0, start: 0.08, dur: 0.28 },
      { freq: 523.25, start: 0.65, dur: 0.34 },
    ].forEach(({ freq, start, dur }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);
      g.gain.setValueAtTime(0.0001, now + start);
      g.gain.exponentialRampToValueAtTime(0.12, now + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    });
  } catch {
    // Ignore audio errors
  }
}

export function playPackRevealFanfare() {
  if (isDndActive()) return;
  try {
    const ctx = getPackAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Triumphant celebratory chord arpeggio
    const notes = [
      { freq: 523.25, start: 0.0, dur: 0.35, gain: 0.14 },   // C5
      { freq: 659.25, start: 0.07, dur: 0.38, gain: 0.14 },  // E5
      { freq: 783.99, start: 0.14, dur: 0.45, gain: 0.15 },  // G5
      { freq: 1046.5, start: 0.22, dur: 0.72, gain: 0.17 },  // C6
      { freq: 1318.51, start: 0.31, dur: 0.85, gain: 0.12 }, // E6
    ];

    notes.forEach(({ freq, start, dur, gain }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + start);

      g.gain.setValueAtTime(0.0001, now + start);
      g.gain.exponentialRampToValueAtTime(gain, now + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    });
  } catch {
    // Ignore audio errors
  }
}
