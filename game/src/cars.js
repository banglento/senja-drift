// Mobil: satu badan fisika arcade untuk pemain dan AI —
// gas, rem, belok yang melemah saat pelan, selip saat handbrake,
// dan jalan yang menghukum siapa pun yang keluar aspal.
import { AI, BOOST_PADS, ROAD_HALF } from './config.js';
import { cornerAhead, nearestIndex, pointAhead, trackAngle } from './track.js';

export const CAR_LENGTH = 34;
export const CAR_WIDTH = 18;

/** Selisih sudut terpendek dari `from` ke `to`, dalam [-PI, PI]. */
export function angleDiff(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createCar(driver, track, gridSlot, rng) {
  // Grid: dua kolom di belakang garis start, mengikuti lekuk jalan —
  // cari sampel yang jaraknya `back` di belakang garis, bukan sekadar
  // mundur sepanjang garis singgung (jalan menikung di sana).
  const spacing = track.total / track.count;
  const back = 46 + Math.floor(gridSlot / 2) * 52;
  const side = gridSlot % 2 === 0 ? -26 : 26;
  const target = track.total - back;
  let lo = 0;
  let hi = track.count;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.cum[mid] <= target) lo = mid;
    else hi = mid - 1;
  }
  const idx = lo % track.count;
  const p = track.samples[idx];
  const angle = trackAngle(track, idx);
  const x = p[0] - Math.sin(angle) * side;
  const y = p[1] + Math.cos(angle) * side;
  return {
    driver,
    x, y,
    angle,
    vx: 0, vy: 0,
    speed: 0,
    steer: 0,
    drifting: false,
    offRoad: false,
    boosting: 0,
    boostCooldown: 0,
    // Kemajuan dalam satuan sampel; negatif = di belakang garis start.
    indexFloat: idx - track.count,
    nearest: idx,
    lap: 1,
    finished: false,
    finishMs: 0,
    lapStartMs: 0,
    lastLapMs: 0,
    bestLapMs: 0,
    skids: [], // {x1,y1,x2,y2,life} bekas ban, digambar memudar
    smoke: [], // {x,y,life} asap drift/boost
    aiOffset: 0,
    aiOffsetTarget: 0,
    aiTimer: 0,
    // Kecepatan jelajah tiap lawan sedikit beda (±3%): rombongan tidak
    // berubah jadi kereta yang menempel bumper ke bumper.
    pace: driver.ai && rng ? 0.97 + rng.next() * 0.06 : 1,
  };
}

/** Satu langkah fisika 1/60 detik. `input`: {throttle, brake, steer, drift}. */
export function stepCar(car, track, input, dt, rng) {
  const d = car.driver;
  // Kecepatan sepanjang moncong, sebelum belok.
  let forwardSpeed = car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);

  // Kemudi: makin kencang makin susah belok tajam; makin pelan makin leluasa.
  // Handbrake (drift) memutar mobil lebih cepat — itu gunanya drift di tikungan.
  const steerBase = 3.0 / (1 + Math.abs(forwardSpeed) * 0.0012);
  const steerAuthority = input.drift ? steerBase * 1.5 : steerBase;
  const targetSteer = input.steer * steerAuthority;
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 10);
  const grip = input.drift ? d.grip * 0.35 : d.grip;
  car.angle += car.steer * Math.min(1, Math.abs(forwardSpeed) / 90) * dt * (forwardSpeed >= 0 ? 1 : -1);

  // Ukur ulang kecepatan terhadap moncong yang baru berputar: badan yang
  // belum sempat mengikuti moncong melahirkan kecepatan menyamping (selip).
  // Tanpa langkah ini mobil selalu menempel sempurna ke arah moncongnya
  // dan drift tidak pernah terjadi.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let lateralSpeed = car.vx * -fy + car.vy * fx;
  forwardSpeed = car.vx * fx + car.vy * fy;
  car.drifting = input.drift && Math.abs(forwardSpeed) > 160 && Math.abs(lateralSpeed) > 12;

  // Gas / rem / mundur.
  let accel = 0;
  if (input.throttle) accel += d.accel;
  if (input.brake) accel -= forwardSpeed > 30 ? d.brake : d.accel * 0.55;
  if (car.boosting > 0) accel += 620;
  car.boosting = Math.max(0, car.boosting - dt);

  // Gesekan jalan: aspal ringan, rumput berat. Top speed ikut turun di luar jalan.
  const near = nearestIndex(track, car.x, car.y, car.nearest);
  car.nearest = near.index;
  car.offRoad = near.dist > ROAD_HALF + 6;
  const drag = car.offRoad ? 0.55 : 0.12;
  const top = (car.offRoad ? d.top * 0.45 : d.top) + (car.boosting > 0 ? 190 : 0);

  let newForward = forwardSpeed + accel * dt;
  newForward -= newForward * drag * dt;
  if (newForward > top) newForward = top;
  if (newForward < -140) newForward = -140;

  // Cengkeraman lateral menarik mobil kembali searah moncongnya;
  // saat drift, cengkeraman itu longgar dan mobil meluncur menyamping.
  lateralSpeed -= lateralSpeed * Math.min(1, grip * dt * 6);
  car.vx = fx * newForward + -fy * lateralSpeed;
  car.vy = fy * newForward + fx * lateralSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  // Dunia berakhir di tepi peta: tahan mobil di dalam, jangan biarkan kabur.
  if (car.x < 20) { car.x = 20; car.vx = Math.max(0, car.vx); }
  if (car.x > 2580) { car.x = 2580; car.vx = Math.min(0, car.vx); }
  if (car.y < 20) { car.y = 20; car.vy = Math.max(0, car.vy); }
  if (car.y > 1780) { car.y = 1780; car.vy = Math.min(0, car.vy); }
  car.speed = Math.hypot(car.vx, car.vy);

  // Jejak ban saat drift, asap saat boost.
  if (car.drifting) {
    const bx = car.x - fx * 12;
    const by = car.y - fy * 12;
    car.skids.push({ x1: bx - fy * 7, y1: by + fx * 7, x2: bx - fy * 7 - car.vx * dt, y2: by + fx * 7 - car.vy * dt, life: 1 });
    car.skids.push({ x1: bx + fy * 7, y1: by - fx * 7, x2: bx + fy * 7 - car.vx * dt, y2: by - fx * 7 - car.vy * dt, life: 1 });
    if (car.skids.length > 260) car.skids.splice(0, car.skids.length - 260);
  }
  for (const s of car.skids) s.life -= dt * 0.14;
  car.skids = car.skids.filter((s) => s.life > 0);
  if (car.boosting > 0 && rng.next() < 0.6) {
    car.smoke.push({ x: car.x - fx * 18 + (rng.next() - 0.5) * 10, y: car.y - fy * 18 + (rng.next() - 0.5) * 10, life: 1 });
  }
  for (const p of car.smoke) p.life -= dt * 1.8;
  car.smoke = car.smoke.filter((p) => p.life > 0);

  // Zona boost: sekali per beberapa detik, dorongan 1,4 detik.
  car.boostCooldown = Math.max(0, car.boostCooldown - dt);
  if (car.boostCooldown <= 0 && !car.offRoad) {
    for (const pad of BOOST_PADS) {
      const dx = car.x - pad.x;
      const dy = car.y - pad.y;
      const along = dx * Math.cos(pad.angle) + dy * Math.sin(pad.angle);
      const across = -dx * Math.sin(pad.angle) + dy * Math.cos(pad.angle);
      if (Math.abs(along) < 75 && Math.abs(across) < 55) {
        car.boosting = 1.4;
        car.boostCooldown = pad.cooldown;
        break;
      }
    }
  }

  // Kemajuan di lintasan: selisih indeks terbungkus, diakumulasi.
  let delta = car.nearest - (Math.round(car.indexFloat) % track.count);
  if (delta > track.count / 2) delta -= track.count;
  if (delta < -track.count / 2) delta += track.count;
  car.indexFloat += delta;
  return car;
}

/** Otak AI: ikuti garis balap, rem sebelum tikungan, gas di lurusan. */
export function driveAI(car, track, rng, dt, playerProgress, myProgress, others = []) {
  car.aiTimer -= dt;
  if (car.aiTimer <= 0) {
    car.aiTimer = 0.8 + rng.next() * 1.2;
    car.aiOffsetTarget = (rng.next() - 0.5) * 2 * AI.lateralJitter;
  }
  car.aiOffset += (car.aiOffsetTarget - car.aiOffset) * Math.min(1, dt * 2);

  // Rubber-band tipis: yang tertinggal dapat napas, yang jauh di depan
  // sedikit ditahan — rombongan tetap rapat sampai lap terakhir.
  const gap = playerProgress - myProgress;
  const rubber = Math.max(-1, Math.min(1, gap / 900)) * AI.rubberBand;

  const look = pointAhead(track, car.nearest, AI.lookAhead);
  const angle = trackAngle(track, car.nearest);

  // Menyalip: kalau ada mobil tepat di depan dalam satu garis, geser ke
  // sisi yang kosong daripada menempel di bumpernya.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let overtake = 0;
  for (const other of others) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const along = dx * fx + dy * fy;
    const across = -dx * fy + dy * fx;
    if (along > 0 && along < 110 && Math.abs(across) < 34) {
      overtake = across >= 0 ? -34 : 34;
      break;
    }
  }
  // Total geser lateral dijaga di dalam aspal (setengah lebar jalan 52).
  const lateral = Math.max(-30, Math.min(30, car.aiOffset + overtake));
  const tx = look[0] - Math.sin(angle) * lateral;
  const ty = look[1] + Math.cos(angle) * lateral;

  const want = Math.atan2(ty - car.y, tx - car.x);
  const steer = Math.max(-1, Math.min(1, angleDiff(car.angle, want) * 2.2));

  const sharp = cornerAhead(track, car.nearest, AI.cornerLook);
  const cornerSpeed = 620 - sharp * 340;
  const top = car.driver.top * (car.pace ?? 1) * (1 + rubber);
  const brake = car.speed > Math.min(cornerSpeed, top) * 0.94;
  return { throttle: !brake, brake, steer, drift: false };
}

/** Dorong dua mobil yang bertumpuk agar tidak saling menembus. */
export function separateCars(cars) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = 36;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
