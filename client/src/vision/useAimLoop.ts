import type { Hsv } from '@lasertag/shared';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { clothInSight, clothUnderAim } from './clothing.ts';
import { drawDebug } from './drawDebug.ts';
import { buildHitbox, findAim, onChest, type Hitbox, type Landmark, type Zone } from './hitbox.ts';
import type { PoseEngine } from './pose.ts';

/** Tek karelik kayıplarda kilit titremesin diye kısa süre korunur. */
const LOCK_HOLD_MS = 120;
const STATS_INTERVAL_MS = 500;
/**
 * Her algılamadan sonra süresinin bu oranı kadar ara verilir. Arka planda bu, telefonu serin tutar;
 * çizimle aynı iş parçacığında ise düğmeler ve silah animasyonu için zorunludur.
 */
const REST_RATIO = { background: 0.2, foreground: 0.5 };
/**
 * Model, karede küçük kalan kişiyi bulamaz. Tam bakışta kimse çıkmazsa sonraki kare,
 * ortası bu oranda yakınlaştırılarak taranır; nişan zaten ortada olduğundan kayıp olmaz.
 */
const FAR_LOOK = 2;
/** Kenarda biri görünürken ortadaki uzak kişiyi de aramak için bakış bu kadar karede bir değişir. */
const LOOK_FRAMES = 8;
/**
 * Model yalnızca kolu görünen kişiyi bulamaz. Biri görüldükten sonra bu süre boyunca,
 * duvardan çıkan kol kıyafetinin renginden tanınır. Süre, ortadaki benzer eşyaların sayılmasını sınırlar.
 */
const CLOTH_MS = 5_000;

const NOBODY: readonly Hsv[] = [];

/** Kilitli hedef: bölge ve kıyafet rengini okumak için kutusu. */
export interface Lock {
  zone: Zone;
  /** Kişi yalnızca kıyafetinden tanındıysa null. */
  box: Hitbox | null;
  /** Nişan noktasında görülen tanıtılmış kıyafet rengi (yalnızca kol veya yarı örtülü gövde). */
  cloth?: Hsv;
}

export interface AimStats {
  /** Saniyede işlenen kamera karesi. */
  fps: number;
  /** Bir karenin ortalama algılama süresi. */
  inferenceMs: number;
  people: number;
}

/**
 * Kamera karelerini işler ve ekran merkezindeki hedefi bulur.
 * Kare başına React çizimi yapmaz; yalnızca kilit değişince ve debug istatistiğinde günceller.
 */
export function useAimLoop(
  video: RefObject<HTMLVideoElement | null>,
  canvas: RefObject<HTMLCanvasElement | null>,
  pose: PoseEngine | null,
  debug: boolean,
  /** Aynı anda aranan kişi sayısı. 1 olunca kişi algılayıcı her karede çalışmaz; süre yarıdan aza iner. */
  maxPeople: number,
  /** Dürbün: karenin ortası kırpılıp tam çözünürlükte işlenir, uzaktaki kişi de bulunur. */
  zoom: number,
  /** Tanıtılmış oyuncuların kıyafet renkleri. */
  known: readonly Hsv[] = NOBODY,
): { zone: Zone | null; lock: RefObject<Lock | null>; stats: AimStats | null } {
  const [zone, setZone] = useState<Zone | null>(null);
  const [stats, setStats] = useState<AimStats | null>(null);
  /** Tetik anında okunan güncel hedef; React çizimini beklemez. */
  const lockRef = useRef<Lock | null>(null);
  const debugRef = useRef(debug);
  const zoomRef = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);
  const knownRef = useRef(known);
  useEffect(() => {
    knownRef.current = known;
  }, [known]);

  useEffect(() => {
    debugRef.current = debug;
    if (debug) return;
    setStats(null);
    const c = canvas.current;
    c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
  }, [debug, canvas]);

  useEffect(() => {
    if (!pose) return;
    let raf = 0;
    let lastFrame = -1;
    let lockedAt = 0;
    let personAt = -Infinity;
    let restUntil = 0;
    let far = false;
    let idleFrames = 0;
    let busy = false;
    let active = true;
    const rest = pose.background ? REST_RATIO.background : REST_RATIO.foreground;
    let sample = { from: performance.now(), frames: 0, busy: 0 };

    const step = () => {
      raf = requestAnimationFrame(step);
      const v = video.current;
      if (busy) return;
      // Kamera ekrandan yavaştır; aynı kare iki kez işlenmez.
      if (!v || v.readyState < v.HAVE_CURRENT_DATA || !v.videoWidth || v.currentTime === lastFrame) return;
      const now = performance.now();
      if (now < restUntil) return;
      lastFrame = v.currentTime;
      busy = true;
      look(v, now)
        .catch((err: unknown) => console.error(err))
        .finally(() => (busy = false));
    };

    const look = async (v: HTMLVideoElement, now: number) => {
      const [w, h] = [v.videoWidth, v.videoHeight];
      const z = zoomRef.current * (far ? FAR_LOOK : 1);
      const [cw, ch] = [Math.round(w / z), Math.round(h / z)];
      const found = await pose.detect(
        v,
        { x: Math.round((w - cw) / 2), y: Math.round((h - ch) / 2), width: cw, height: ch },
        now,
      );
      // Beklerken maç bitmiş, dürbün açılmış veya kapanmış olabilir.
      if (!active || zoomRef.current * (far ? FAR_LOOK : 1) !== z) return;
      // Kırpılmış karedeki konumlar tam kareye geri taşınır; sonrası iki durumda da aynıdır.
      const back = (n: number) => 0.5 + (n - 0.5) / z;
      const landmarks: Landmark[][] = found.map((person) => person.map((l) => ({ ...l, x: back(l.x), y: back(l.y) })));
      const boxes = landmarks.map((l) => buildHitbox(l, w, h, z));
      // Video object-cover ile ortalandığından ekran merkezi her zaman kare merkezidir.
      const center = { x: w / 2, y: h / 2 };
      const aim = findAim(boxes, center);
      let box = aim && boxes[aim.person];
      // Model, duvarın arkasındaki gövdeyi de tahmin eder. Yarı örtülü kişide nişan noktasında gerçekten
      // kıyafet görünmelidir; renk tanıtılmadıysa yalnızca göğüs vurulabilir.
      let bodyCloth: Hsv | null = null;
      if (aim?.zone === 'body' && box?.covered) {
        if (knownRef.current.length) bodyCloth = clothUnderAim(v, knownRef.current, box.size);
        if (knownRef.current.length ? !bodyCloth : !onChest(box.body!, center)) box = null;
      }
      if (landmarks.length) personAt = now;
      const cloth = !box && now - personAt < CLOTH_MS ? clothInSight(v, knownRef.current, zoomRef.current) : null;
      if ((aim && box) || cloth) {
        lockRef.current =
          aim && box
            ? { zone: aim.zone, box, cloth: bodyCloth ?? undefined }
            : { zone: 'limb', box: null, cloth: cloth! };
        lockedAt = now;
        // Kişi görünüyor ama nişan üstünde değilse kilit beklemeden kalkar; yoksa duvara kayan atış da sayılır.
      } else if (landmarks.length || now - lockedAt > LOCK_HOLD_MS) lockRef.current = null;
      idleFrames = aim ? 0 : idleFrames + 1;
      if (!landmarks.length || idleFrames >= LOOK_FRAMES) {
        far = !far;
        idleFrames = 0;
      }
      setZone(lockRef.current?.zone ?? null);

      sample.frames++;
      const took = performance.now() - now;
      restUntil = now + took * (1 + rest);
      sample.busy += took;
      if (debugRef.current) {
        const c = canvas.current;
        const ctx = c?.getContext('2d');
        if (c && ctx) {
          // Telefon dönünce kare boyutu değişir.
          if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h];
          drawDebug(ctx, landmarks, boxes, aim);
        }
      }
      const elapsed = now - sample.from;
      if (elapsed >= STATS_INTERVAL_MS) {
        if (debugRef.current) {
          setStats({
            fps: Math.round((sample.frames * 1000) / elapsed),
            inferenceMs: Math.round(sample.busy / sample.frames),
            people: landmarks.length,
          });
        }
        sample = { from: now, frames: 0, busy: 0 };
      }
    };
    pose
      .setPeople(maxPeople)
      .catch((err: unknown) => console.error(err))
      .finally(() => {
        if (active) raf = requestAnimationFrame(step);
      });
    return () => {
      active = false;
      cancelAnimationFrame(raf);
      lockRef.current = null;
      setZone(null);
    };
  }, [pose, video, canvas, maxPeople]);

  return { zone, lock: lockRef, stats };
}
