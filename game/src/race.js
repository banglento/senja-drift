// Balapan: hitung mundur, putaran, posisi, waktu —
// dan apa yang terjadi saat seseorang melewati garis finis.
import { LAPS } from './config.js';
import { createCar, driveAI, separateCars, stepCar } from './cars.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_DONE = 'done';

export function createRace(track, rng, drivers) {
  const cars = drivers.map((d, i) => createCar(d, track, i, rng));
  return {
    track,
    cars,
    phase: PHASE_TITLE,
    countdownMs: 0,
    raceMs: 0,
    player: cars[0],
    results: [], // {driver, totalMs, bestLapMs} urutan finis
    message: '',
    messageMs: 0,
  };
}

/** Susun ulang grid dan mulai hitung mundur 3 detik. */
export function startRace(race, rng, drivers) {
  const fresh = createRace(race.track, rng, drivers);
  fresh.phase = PHASE_COUNTDOWN;
  fresh.countdownMs = 3000;
  return fresh;
}

function lapOf(car, track) {
  // indexFloat negatif (masih di belakang garis) tetap putaran 1.
  return Math.floor(Math.max(0, car.indexFloat) / track.count) + 1;
}

/** Kemajuan total untuk urutan posisi: lap yang sudah jalan + jarak di lap ini. */
export function progressOf(car, track) {
  return car.indexFloat;
}

/** Posisi 1..4 saat ini, dihitung dari kemajuan total. */
export function positions(race) {
  return [...race.cars]
    .sort((a, b) => progressOf(b, race.track) - progressOf(a, race.track))
    .map((c) => c.driver.id);
}

export function positionOf(race, car) {
  return positions(race).indexOf(car.driver.id) + 1;
}

/** Satu langkah balapan. `playerInput` hanya dibaca saat fase balapan. */
export function stepRace(race, dt, playerInput, rng) {
  const ms = dt * 1000;
  if (race.phase === PHASE_COUNTDOWN) {
    race.countdownMs -= ms;
    // Mobil diam di grid selama hitung mundur, mesin boleh meraung.
    if (race.countdownMs <= 0) {
      race.phase = PHASE_RACE;
      race.raceMs = 0;
      for (const car of race.cars) car.lapStartMs = 0;
    }
    return race;
  }
  if (race.phase !== PHASE_RACE) return race;

  race.raceMs += ms;
  const playerProgress = progressOf(race.player, race.track);
  for (const car of race.cars) {
    const input = car.driver.ai
      ? driveAI(car, race.track, rng, dt, playerProgress, progressOf(car, race.track), race.cars)
      : playerInput;
    const prevLap = car.lap;
    stepCar(car, race.track, input, dt, rng);
    // Putaran tidak pernah berkurang (mundur melewati garis tidak
    // membatalkan putaran yang sudah selesai).
    car.lap = Math.max(car.lap, lapOf(car, race.track));
    if (car.lap !== prevLap) {
      const lapMs = race.raceMs - car.lapStartMs;
      car.lastLapMs = lapMs;
      if (car.bestLapMs === 0 || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
      car.lapStartMs = race.raceMs;
      if (car === race.player) {
        race.message = car.lap > LAPS ? 'FINIS!' : `PUTARAN ${Math.min(car.lap, LAPS)} / ${LAPS}`;
        race.messageMs = 1800;
      }
    }
    if (!car.finished && car.lap > LAPS) {
      car.finished = true;
      car.finishMs = race.raceMs;
      race.results.push({ driver: car.driver, totalMs: race.raceMs, bestLapMs: car.bestLapMs });
    }
  }
  separateCars(race.cars);

  // AI yang belum finis tetap jalan sampai garis; pemain yang finis
  // menunggu sampai semua sampai, paling lama 25 detik setelahnya.
  if (race.player.finished) {
    const allIn = race.cars.every((c) => c.finished);
    const waited = race.raceMs - race.player.finishMs;
    if (allIn || waited > 25000) {
      for (const car of race.cars) {
        if (!car.finished) {
          car.finished = true;
          car.finishMs = race.raceMs;
          race.results.push({ driver: car.driver, totalMs: race.raceMs, bestLapMs: car.bestLapMs });
        }
      }
      race.phase = PHASE_DONE;
    }
  }
  if (race.messageMs > 0) race.messageMs -= ms;
  return race;
}

/** "1:23.456" dari milidetik. */
export function formatTime(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const total = Math.floor(ms);
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

/** Kecepatan HUD: piksel/detik -> km/jam (skala arcade 0,55). */
export function kmh(speed) {
  return Math.round(speed * 0.55);
}
