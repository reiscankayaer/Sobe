import type { WeaponId } from '@lasertag/shared';
import { RELOAD_CUES } from '../weapon/reloadCues.ts';
import { RIGS, type Rig } from '../weapon/rigs.ts';

/** Doldurma ve kurma bu parçalardan kurulur. */
export type Part = 'out' | 'in' | 'back' | 'forward' | 'shell' | 'open' | 'close';

interface Shot {
  clip: string;
  /** Çalma hızı: düşük değer daha büyük çaplı duyulur. */
  rate: number;
  gain: number;
  /** Şarjör, sürgü ve fişek seslerinin takımı (`<takım>-<parça>`) ve çalma hızı. */
  kit: string;
  kitRate: number;
}

/** Her silahın gerçek kaydı. Kaydı olmayan silah en yakın akrabasının kaydını kullanır. */
export const SHOTS: Record<WeaponId, Shot> = {
  pistol: { clip: 'pistol', rate: 0.88, gain: 1, kit: 'handgun', kitRate: 0.92 },
  double: { clip: 'shotgun', rate: 0.9, gain: 1, kit: 'break', kitRate: 1 },
  smg: { clip: 'smg', rate: 1, gain: 0.75, kit: 'handgun', kitRate: 1.06 },
  pump: { clip: 'shotgun', rate: 1, gain: 1, kit: 'pump', kitRate: 1 },
  ak: { clip: 'ak', rate: 1, gain: 0.85, kit: 'ak', kitRate: 1 },
  rifle: { clip: 'rifle', rate: 1, gain: 0.8, kit: 'm4', kitRate: 1 },
  dp12: { clip: 'shotgun', rate: 1.07, gain: 1, kit: 'pump', kitRate: 1.08 },
  scar: { clip: 'rifle', rate: 0.86, gain: 0.9, kit: 'm4', kitRate: 0.9 },
  sniper: { clip: 'sniper', rate: 1, gain: 1, kit: 'bolt', kitRate: 1 },
  heavy: { clip: 'heavy', rate: 0.78, gain: 1.1, kit: 'bolt', kitRate: 0.82 },
};

// CSP, dosyaya gömülü (data:) sesi indirtmez; küçükler de ayrı dosya kalır.
const URLS = import.meta.glob<string>('../assets/sounds/*.m4a', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});
/** `ad` veya `ad-1`, `ad-2`… Aynı sesin birkaç kaydı, ardışık atışları birbirinden ayırır. */
export const clipUrls = (clip: string): string[] =>
  Object.entries(URLS)
    .filter(([path]) => path.replace(/^.*\/|(-\d+)?\.m4a$/g, '') === clip)
    .map(([, url]) => url);

/** `lead`: sıkıştırmanın başa eklediği sessizlik (saniye). */
interface Clip {
  buffer: AudioBuffer;
  lead: number;
}
const ready = new Map<string, Clip[]>();
const pending = new Set<string>();
let decoder: BaseAudioContext | null = null;

async function decode(url: string): Promise<Clip> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Ses indirilemedi: ${res.status}`);
  // Çözmek için kullanıcı dokunuşu gerekmez; sesler ilk atıştan önce hazır olur.
  decoder ??= new OfflineAudioContext(1, 1, 44_100);
  const buffer = await decoder.decodeAudioData(await res.arrayBuffer());
  const data = buffer.getChannelData(0);
  const first = data.findIndex((v) => Math.abs(v) > 0.02);
  return { buffer, lead: Math.max(0, first / buffer.sampleRate - 0.002) };
}

function load(clip: string): void {
  if (ready.has(clip) || pending.has(clip)) return;
  pending.add(clip);
  Promise.all(clipUrls(clip).map(decode))
    .then((clips) => clips.length && ready.set(clip, clips))
    .catch(console.error)
    // Kopan indirme bir sonraki istekte yeniden denenir.
    .finally(() => pending.delete(clip));
}

/** Verilen silahların seslerini indirir; hazır olana kadar sentez sesi çalar. */
export function preloadSounds(weapons: readonly WeaponId[]): void {
  for (const id of weapons) {
    load(SHOTS[id].clip);
    for (const part of partsOf(RIGS[id])) load(kitClip(id, part));
  }
}

const lastTake = new Map<string, number>();

/** Kaydı çalar; henüz inmediyse null döner. */
function start(ctx: AudioContext, out: AudioNode, clip: string, t: number, rate: number, level: number) {
  const takes = ready.get(clip);
  if (!takes) return null;
  // Aynı kayıt art arda çalmaz.
  let i = Math.floor(Math.random() * takes.length);
  if (takes.length > 1 && i === lastTake.get(clip)) i = (i + 1) % takes.length;
  lastTake.set(clip, i);
  const { buffer, lead } = takes[i]!;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate * (0.975 + Math.random() * 0.05);
  const gain = ctx.createGain();
  gain.gain.value = level;
  src.connect(gain).connect(out);
  src.start(t, lead);
  return gain;
}

let tail: GainNode | null = null;

export function shotSample(ctx: AudioContext, out: AudioNode, weapon: WeaponId): boolean {
  const { clip, rate, gain } = SHOTS[weapon];
  const voice = start(ctx, out, clip, ctx.currentTime, rate, gain);
  if (!voice) return false;
  // Seri atışta önceki merminin yankısı yenisinin altında kalır; ses çamurlaşmaz.
  tail?.gain.setTargetAtTime(0.3 * gain, ctx.currentTime, 0.025);
  tail = voice;
  return true;
}

/** Doldurmanın sesleri ve anları (saniye); animasyonla aynı tablodan okur. */
export function reloadParts(kind: Rig['reload'], durationMs: number): [Part, number][] {
  const at = (cue: number) => (cue * durationMs) / 1000;
  if (kind === 'mag') {
    const cue = RELOAD_CUES.mag;
    return [
      ['out', at(cue.out)],
      ['in', at(cue.in)],
      ['back', at(cue.back)],
      ['forward', at(cue.forward)],
    ];
  }
  if (kind === 'shells') {
    const { count, until, push, back, forward } = RELOAD_CUES.shells;
    return [
      ...Array.from({ length: count }, (_, i): [Part, number] => ['shell', at(((i + push) / count) * until)]),
      ['back', at(back)],
      ['forward', at(forward)],
    ];
  }
  const cue = RELOAD_CUES.break;
  return [
    ['open', at(cue.open)],
    ['shell', at(cue.in)],
    ['close', at(cue.close)],
  ];
}

/** Atıştan sonra elle kurmanın sesleri. */
export const cycleParts = ({ cycle }: Rig): [Part, number][] =>
  cycle
    ? [
        ['back', cycle.open],
        ['forward', cycle.close],
      ]
    : [];

/** Takımda fişek yoksa (kırma) pompalının fişeği kullanılır. */
export const kitClip = (id: WeaponId, part: Part): string => `${part === 'shell' ? 'pump' : SHOTS[id].kit}-${part}`;

const partsOf = (rig: Rig): Set<Part> =>
  new Set([...reloadParts(rig.reload, 0), ...cycleParts(rig)].map(([part]) => part));

export function partSamples(ctx: AudioContext, out: AudioNode, weapon: WeaponId, parts: [Part, number][]): boolean {
  if (!parts.every(([part]) => ready.has(kitClip(weapon, part)))) return false;
  for (const [part, at] of parts)
    start(ctx, out, kitClip(weapon, part), ctx.currentTime + at, SHOTS[weapon].kitRate, 0.6);
  return true;
}
