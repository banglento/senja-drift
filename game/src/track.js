// Lintasan: garis tengah sirkuit dari titik kontrol (Catmull-Rom),
// lalu semua pertanyaan yang balapan ajukan ke jalan: di mana mobil,
// seberapa jauh dari garis, tikungan di depan setajam apa.
import { ROAD_HALF, TRACK_POINTS } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Ambil sampel garis tengah yang rapat dan merata, loop tertutup. */
export function buildTrack(points = TRACK_POINTS) {
  const samples = [];
  const n = points.length;
  const perSegment = 34;
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let s = 0; s < perSegment; s += 1) {
      samples.push(catmullRom(p0, p1, p2, p3, s / perSegment));
    }
  }
  // Panjang kumulatif, untuk jarak tempuh dan kelengkungan.
  const cum = [0];
  for (let i = 1; i <= samples.length; i += 1) {
    const a = samples[i - 1];
    const b = samples[i % samples.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[samples.length];
  return { samples, cum, total, count: samples.length };
}

/** Indeks sampel terdekat dari (x, y), mulai mencari dari `hint`. */
export function nearestIndex(track, x, y, hint = 0) {
  const { samples, count } = track;
  let best = hint;
  let bestDist = Infinity;
  // Cari di jendela sekitar tebakan terakhir: mobil tidak bisa
  // teleport, jadi jendela 60 sampel sudah lebih dari cukup dan murah.
  for (let d = -60; d <= 60; d += 1) {
    const i = (hint + d + count) % count;
    const dx = samples[i][0] - x;
    const dy = samples[i][1] - y;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestDist) };
}

/** Arah jalan (radian) di sampel `index`. */
export function trackAngle(track, index) {
  const { samples, count } = track;
  const a = samples[index];
  const b = samples[(index + 3) % count];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

/** Seberapa tajam tikungan `ahead` sampel ke depan: 0 lurus, 1 hairpin. */
export function cornerAhead(track, index, ahead = 60) {
  const { samples, count } = track;
  const a = samples[index];
  const b = samples[(index + ahead) % count];
  const c = samples[(index + ahead * 2) % count];
  const v1x = b[0] - a[0];
  const v1y = b[1] - a[1];
  const v2x = c[0] - b[0];
  const v2y = c[1] - b[1];
  const cross = v1x * v2y - v1y * v2x;
  const len = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (len === 0) return 0;
  return Math.min(1, Math.abs(cross) / len * 1.6);
}

/** Titik di garis tengah `ahead` sampel ke depan, untuk AI dan garis balap. */
export function pointAhead(track, index, ahead) {
  const { samples, count } = track;
  return samples[(index + ahead + count) % count];
}

/** Apakah (x, y) masih di aspal? Jarak ke garis tengah <= setengah lebar jalan. */
export function onRoad(track, x, y, hint) {
  return nearestIndex(track, x, y, hint).dist <= ROAD_HALF + 6;
}
