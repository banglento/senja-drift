// Boot dan satu loop: input dibaca tiap frame, balapan maju dalam
// langkah tetap 1/60 detik, renderer menggambar apa yang ada.
// Layar: judul, hitung mundur, balapan, jeda, selesai.
//
// ?seed=N mematikan lintasan dan lawan. ?shot=start|cover|drift|finish
// (dengan &seed=N) membekukan adegan itu dan menaikkan window.__shotReady
// untuk tangkapan layar — bukan jalan pintas, balapannya benar-benar jalan.
import { BEST_KEY, DRIVERS, STEP } from './config.js';
import { createRandom } from './random.js';
import { buildTrack } from './track.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { PHASE_COUNTDOWN, PHASE_DONE, PHASE_RACE, createRace, startRace, stepRace } from './race.js';
import { SCREEN_COUNTDOWN, SCREEN_DONE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './scenes.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const track = buildTrack();
const renderer = createRenderer(canvas, track, createRandom(seed ^ 0x9e3779b9));
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Penyimpanan bisa mati (jendela privat): rekor hanya bertahan sekali kunjungan.
  }
}

let best = readBest();
let race = createRace(track, rng, DRIVERS);
let screen = SCREEN_TITLE;
let lastCount = 3;
let frameCount = 0;
let view = renderer.resize();
window.addEventListener('resize', () => {
  view = renderer.resize();
});

function announce(text) {
  status.textContent = text;
}

function runShot(name) {
  const scene = stageShot(name, track, createRandom(seed));
  race = scene.race;
  screen = scene.screen;
  renderer.snapTo(race.player.x, race.player.y);
  let painted = 0;
  function paint() {
    const btn = renderer.draw(race, screen, view, { x: -1, y: -1, clicked: false }, best);
    void btn;
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

// Kait debug untuk playtest otomatis: keadaan balapan yang bisa dibaca,
// tanpa mengubah apa pun di layar.
window.__raceDebugState = () => ({
  seed,
  frames: frameCount,
  phase: race.phase,
  screen,
  raceMs: Math.round(race.raceMs),
  cars: race.cars.map((c) => ({
    id: c.driver.id,
    x: Math.round(c.x),
    y: Math.round(c.y),
    lap: c.lap,
    speed: Math.round(c.speed),
    offRoad: c.offRoad,
    finished: c.finished,
  })),
  results: race.results.map((r) => r.driver.id),
});

if (shot) {
  runShot(shot);
} else {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();
  let prevPhase = race.phase;

  function frame(now) {
    frameCount += 1;
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    view = renderer.resize();

    // Menu: klik tombol atau Enter.
    const mouse = input.mouse();
    let button = null;

    if (input.wasPressed(ACTION_MUTE)) {
      const muted = audio.toggleMute();
      announce(muted ? 'Suara mati' : 'Suara hidup');
    }

    if (screen === SCREEN_TITLE) {
      if (input.wasPressed(ACTION_CONFIRM)) {
        audio.unlock();
        race = startRace(race, rng, DRIVERS);
        screen = SCREEN_COUNTDOWN;
        lastCount = 3;
        announce('Balapan dimulai: hitung mundur 3, 2, 1');
      }
    } else if (screen === SCREEN_COUNTDOWN) {
      if (input.wasPressed(ACTION_RESTART)) {
        race = startRace(race, rng, DRIVERS);
        lastCount = 3;
      }
    } else if (screen === SCREEN_PLAY) {
      if (input.wasPressed(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        announce('Jeda');
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.wasPressed(ACTION_PAUSE) || input.wasPressed(ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Lanjut balapan');
      } else if (input.wasPressed(ACTION_RESTART)) {
        race = startRace(race, rng, DRIVERS);
        screen = SCREEN_COUNTDOWN;
        lastCount = 3;
      }
    } else if (screen === SCREEN_DONE) {
      if (input.wasPressed(ACTION_RESTART) || input.wasPressed(ACTION_CONFIRM)) {
        race = createRace(track, rng, DRIVERS);
        screen = SCREEN_TITLE;
      }
    }

    // Maju balapan dalam langkah tetap.
    if (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const prevLap = race.player.lap;
        const wasBoosting = race.player.boosting > 0;
        const prevCount = Math.ceil(race.countdownMs / 1000);
        stepRace(race, STEP, input.drive(), rng);
        if (race.phase === PHASE_COUNTDOWN && prevCount !== Math.ceil(race.countdownMs / 1000)) {
          audio.count(Math.ceil(race.countdownMs / 1000) <= 0);
        }
        if (race.phase === PHASE_RACE && prevPhase === PHASE_COUNTDOWN) {
          audio.count(true);
          screen = SCREEN_PLAY;
          announce('Gas!');
        }
        if (race.player.lap !== prevLap && race.player.lap <= 3) audio.lap();
        if (race.player.boosting > 0 && !wasBoosting) audio.boost();
        if (race.phase === PHASE_DONE && prevPhase !== PHASE_DONE) {
          audio.finish();
          if (race.player.finishMs > 0 && (best === 0 || race.player.finishMs < best)) {
            best = race.player.finishMs;
            saveBest(best);
          }
          screen = SCREEN_DONE;
          announce(`Finis posisi ${race.results.findIndex((r) => r.driver.id === 'kancil') + 1}`);
        }
        prevPhase = race.phase;
      }
      // Mesin mengikuti kecepatan pemain.
      audio.engine(Math.min(1, race.player.speed / 560), race.player.drifting);
    }

    const btn = renderer.draw(race, screen, view, mouse, best);
    button = btn;
    if (mouse.clicked && button) {
      audio.unlock();
      if (screen === SCREEN_TITLE) {
        race = startRace(race, rng, DRIVERS);
        screen = SCREEN_COUNTDOWN;
        lastCount = 3;
        announce('Balapan dimulai: hitung mundur 3, 2, 1');
      } else if (screen === SCREEN_DONE) {
        race = createRace(track, rng, DRIVERS);
        screen = SCREEN_TITLE;
      }
    }
    void lastCount;
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
