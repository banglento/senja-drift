// Adegan untuk tangkapan layar: jalankan balapan sungguhan dari awal
// dengan autopilot di kemudi pemain, lalu bekukan di momen yang pas.
// Seed yang sama -> frame yang sama persis, jadi cover bisa diulang.
import { DRIVERS, STEP } from './config.js';
import { driveAI } from './cars.js';
import { cornerAhead } from './track.js';
import { PHASE_COUNTDOWN, PHASE_DONE, PHASE_RACE, createRace, startRace, stepRace } from './race.js';
import { SCREEN_COUNTDOWN, SCREEN_DONE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Autopilot pemain: otak AI yang sama, tapi sedikit lebih berani di tikungan. */
function autopilot(car, track, rng, dt, playerProgress, others = []) {
  return driveAI(car, track, rng, dt, playerProgress, playerProgress, others);
}

/** Maju `seconds` detik dengan autopilot; lewati hitung mundur bila perlu. */
function forward(race, seconds, rng) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (race.phase === PHASE_COUNTDOWN) {
      stepRace(race, STEP, { throttle: false, brake: false, steer: 0, drift: false }, rng);
      continue;
    }
    if (race.phase !== PHASE_RACE) break;
    const input = autopilot(race.player, race.track, rng, STEP, race.player.indexFloat, race.cars);
    stepRace(race, STEP, input, rng);
  }
  return race;
}

/**
 * Siapkan adegan bernama: start | cover | drift | finish.
 * Mengembalikan layar yang harus digambar. Nama lain -> start.
 */
export function stageShot(name, track, rng) {
  let race = createRace(track, rng, DRIVERS);
  if (name === 'start') {
    race = startRace(race, rng, DRIVERS);
    race.countdownMs = 2950; // angka "3" masih besar di layar
    return { race, screen: SCREEN_COUNTDOWN };
  }
  race = startRace(race, rng, DRIVERS);
  if (name === 'drift') {
    // Hairpin barat (sampel ~380-480): maju sampai pemain masuk ke sana,
    // lalu drift mengikuti garis balap melewati tikungan — jejak ban
    // tertinggal di aspal, mobil tetap di jalan.
    for (let i = 0; i < 60 * 120; i += 1) {
      if (race.phase === PHASE_COUNTDOWN) {
        stepRace(race, STEP, { throttle: false, brake: false, steer: 0, drift: false }, rng);
        continue;
      }
      if (race.phase !== PHASE_RACE) break;
      const near = race.player.nearest;
      if (near > 380 && near < 480 && cornerAhead(race.track, near, 60) > 0.45) {
        for (let j = 0; j < 150; j += 1) {
          if (race.phase !== PHASE_RACE) break;
          const dInput = autopilot(race.player, race.track, rng, STEP, race.player.indexFloat, race.cars);
          dInput.drift = true;
          stepRace(race, STEP, dInput, rng);
        }
        break;
      }
      const input = autopilot(race.player, race.track, rng, STEP, race.player.indexFloat, race.cars);
      stepRace(race, STEP, input, rng);
    }
    return { race, screen: SCREEN_PLAY };
  }
  if (name === 'finish') {
    // Balapan penuh dengan autopilot di semua mobil; bekukan di layar hasil.
    forward(race, 400, rng);
    for (let i = 0; i < 40 && race.phase !== PHASE_DONE; i += 1) {
      forward(race, 10, rng);
    }
    return { race, screen: SCREEN_DONE };
  }
  // cover: tengah balapan, putaran 2, rombongan masih rapat.
  forward(race, 38, rng);
  race.message = 'PUTARAN 2 / 3';
  race.messageMs = 999999;
  return { race, screen: SCREEN_PLAY };
}

export { PHASE_COUNTDOWN, PHASE_DONE, PHASE_RACE, SCREEN_COUNTDOWN, SCREEN_DONE, SCREEN_PLAY, SCREEN_TITLE };
