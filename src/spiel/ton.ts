// Alle Geräusche werden im Browser erzeugt (WebAudio), keine fremden Dateien.
// Ton erst nach einem Tipp (iPhone-Regel). Alles Wichtige ist auch sichtbar.

import { lies, schreib } from './speicher';

let ctx: AudioContext | null = null;
let haupt: GainNode | null = null;
let zischen: { src: AudioBufferSourceNode; g: GainNode; f: BiquadFilterNode } | null = null;
let an = lies('zb-ton') !== 'aus';

export const tonAn = () => an;
export function setzeTon(x: boolean) {
  an = x;
  schreib('zb-ton', x ? 'an' : 'aus');
  if (haupt && ctx) haupt.gain.setTargetAtTime(x ? 0.9 : 0, ctx.currentTime, 0.02);
}

/** Muss in einem Tipp-Handler laufen. */
export function entsperren() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    haupt = ctx.createGain();
    haupt.gain.value = an ? 0.9 : 0;
    const comp = ctx.createDynamicsCompressor();
    haupt.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

let rauschPuffer: AudioBuffer | null = null;
function rauschen(): AudioBuffer {
  if (rauschPuffer) return rauschPuffer;
  const b = ctx!.createBuffer(1, ctx!.sampleRate * 2, ctx!.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return (rauschPuffer = b);
}

function bereit() { return ctx && haupt && ctx.state === 'running'; }

function huell(g: GainNode, t: number, a: number, peak: number, d: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function ton(freq: number, typ: OscillatorType, dauer: number, laut: number, bis?: number, verz = 0) {
  if (!bereit()) return;
  const t = ctx!.currentTime + verz;
  const o = ctx!.createOscillator(), g = ctx!.createGain();
  o.type = typ; o.frequency.setValueAtTime(freq, t);
  if (bis) o.frequency.exponentialRampToValueAtTime(bis, t + dauer);
  huell(g, t, 0.005, laut, dauer);
  o.connect(g).connect(haupt!);
  o.start(t); o.stop(t + dauer + 0.05);
}

function geraeusch(dauer: number, laut: number, filter: BiquadFilterType, f1: number, f2?: number, q = 1, verz = 0, a = 0.004) {
  if (!bereit()) return;
  const t = ctx!.currentTime + verz;
  const s = ctx!.createBufferSource(); s.buffer = rauschen();
  const f = ctx!.createBiquadFilter(); f.type = filter; f.Q.value = q;
  f.frequency.setValueAtTime(f1, t);
  if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dauer);
  const g = ctx!.createGain(); huell(g, t, a, laut, dauer);
  s.connect(f).connect(g).connect(haupt!);
  s.start(t, Math.random()); s.stop(t + dauer + a + 0.05);
}

export const TON = {
  tick(nerv: number) { geraeusch(0.03, 0.18 + nerv * 0.05, 'bandpass', 2400 + nerv * 300, undefined, 6); },
  kick() { ton(140, 'sine', 0.16, 0.9, 45); geraeusch(0.05, 0.35, 'lowpass', 1800); },
  flug(steil: boolean) { geraeusch(steil ? 0.5 : 0.32, 0.22, 'bandpass', steil ? 500 : 700, steil ? 2600 : 1600, 2); },
  annahme() { ton(110, 'sine', 0.1, 0.5, 70); geraeusch(0.04, 0.2, 'lowpass', 900); },
  richtig() { ton(660, 'triangle', 0.12, 0.25); ton(990, 'triangle', 0.16, 0.22, undefined, 0.07); },
  steil() { ton(500, 'sine', 0.38, 0.22, 1500); ton(1500, 'triangle', 0.14, 0.18, undefined, 0.36); },
  pfiff() {
    // Schiri-Pfeife: hoher Ton mit schnellem Triller
    if (!bereit()) return;
    const t = ctx!.currentTime;
    const o = ctx!.createOscillator(), lfo = ctx!.createOscillator(), lg = ctx!.createGain(), g = ctx!.createGain();
    o.type = 'sine'; o.frequency.value = 2650; lfo.frequency.value = 32; lg.gain.value = 140;
    lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
    g.gain.setValueAtTime(0.22, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    g.gain.setValueAtTime(0.0001, t + 0.24); g.gain.exponentialRampToValueAtTime(0.2, t + 0.26); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    o.connect(g).connect(haupt!); o.start(t); lfo.start(t); o.stop(t + 0.4); lfo.stop(t + 0.4);
  },
  doppelt() { ton(220, 'square', 0.09, 0.12, 180); ton(180, 'square', 0.14, 0.12, 140, 0.11); },
  dran() { ton(880, 'sine', 0.08, 0.2); ton(1320, 'sine', 0.12, 0.18, undefined, 0.08); },
  knall() {
    if (!bereit()) return;
    geraeusch(1.6, 1.0, 'lowpass', 2400, 120, 0.7, 0, 0.002);
    geraeusch(0.25, 0.7, 'highpass', 1200, undefined, 0.5);
    ton(90, 'sine', 1.1, 1.0, 28);
    ton(55, 'triangle', 1.3, 0.6, 25, 0.02);
  },
  herz() { ton(900, 'sine', 0.12, 0.3, 220); geraeusch(0.06, 0.2, 'highpass', 3000); },
  jubel() {
    // Zuschauer: anschwellendes Rauschen mit ein paar Pfiffen
    geraeusch(1.8, 0.35, 'bandpass', 900, 1400, 0.6, 0, 0.4);
    for (let i = 0; i < 4; i++) ton(1800 + Math.random() * 900, 'sine', 0.18, 0.08, 2600, 0.2 + i * 0.28);
  },
  ende() { [523, 659, 784, 1046].forEach((f, i) => ton(f, 'triangle', 0.22, 0.2, undefined, i * 0.12)); },
  /** Dauerzischen der Lunte, lauter je nervöser. 0 = aus. */
  zischen(staerke: number) {
    if (!bereit()) return;
    if (!zischen) {
      const src = ctx!.createBufferSource(); src.buffer = rauschen(); src.loop = true;
      const f = ctx!.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 4200;
      const g = ctx!.createGain(); g.gain.value = 0;
      src.connect(f).connect(g).connect(haupt!); src.start();
      zischen = { src, g, f };
    }
    zischen.g.gain.setTargetAtTime(staerke * 0.05, ctx!.currentTime, 0.15);
    zischen.f.frequency.setTargetAtTime(4200 - staerke * 900, ctx!.currentTime, 0.2);
  },
};
