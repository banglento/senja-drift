// Gambar: semua yang terlihat — jalan, mobil, HUD, dan layar menu —
// di atas satu kanvas, tanpa gambar luar. Kamera mengikuti pemain.
import { BOOST_PADS, LAPS, PALETTE, ROAD_HALF, WORLD } from './config.js';
import { CAR_LENGTH, CAR_WIDTH } from './cars.js';
import { formatTime, kmh, positionOf } from './race.js';
import { trackAngle } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_DONE = 'done';

const TAU = Math.PI * 2;

/** Hiasan pinggir jalan yang tetap: pohon, batu, dan gundukan pasir. */
function scatterDecorations(rng, track) {
  const items = [];
  for (let i = 0; i < 90; i += 1) {
    const x = rng.range(60, WORLD.width - 60);
    const y = rng.range(60, WORLD.height - 60);
    // Jauh dari aspal: cari sampel terdekat secara kasar.
    let far = true;
    for (let s = 0; s < track.count; s += 14) {
      const p = track.samples[s];
      if (Math.hypot(p[0] - x, p[1] - y) < 110) { far = false; break; }
    }
    if (!far) continue;
    const roll = rng.next();
    items.push({
      kind: roll < 0.62 ? 'tree' : roll < 0.85 ? 'rock' : 'sand',
      x, y,
      size: roll < 0.62 ? rng.range(14, 26) : rng.range(8, 18),
    });
  }
  return items;
}

export function createRenderer(canvas, track, rng) {
  const ctx = canvas.getContext('2d');
  const decorations = scatterDecorations(rng, track);
  let camX = track.samples[0][0];
  let camY = track.samples[0][1];
  let zoom = 1;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function drawBackground(view) {
    // Rumput senja: gradien dari hijau gelap (barat) ke hangat (timur).
    const g = ctx.createLinearGradient(0, 0, view.w, view.h);
    g.addColorStop(0, PALETTE.grassDark);
    g.addColorStop(1, PALETTE.grass);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);
    // Laut di sudut timur: tempat matahari terbenam.
    ctx.save();
    ctx.translate(-camX * zoom + view.w / 2, -camY * zoom + view.h / 2);
    ctx.scale(zoom, zoom);
    ctx.fillStyle = PALETTE.sea;
    ctx.beginPath();
    ctx.moveTo(2380, 0);
    ctx.lineTo(WORLD.width, 0);
    ctx.lineTo(WORLD.width, 620);
    ctx.quadraticCurveTo(2450, 420, 2380, 0);
    ctx.fill();
    ctx.fillStyle = PALETTE.seaLight;
    ctx.beginPath();
    ctx.moveTo(2440, 120);
    ctx.lineTo(WORLD.width, 60);
    ctx.lineTo(WORLD.width, 300);
    ctx.quadraticCurveTo(2480, 220, 2440, 120);
    ctx.fill();
    // Hiasan.
    for (const d of decorations) {
      if (d.kind === 'tree') {
        ctx.fillStyle = '#2c4d26';
        ctx.beginPath(); ctx.arc(d.x, d.y, d.size, 0, TAU); ctx.fill();
        ctx.fillStyle = '#4a7a35';
        ctx.beginPath(); ctx.arc(d.x - 4, d.y - 5, d.size * 0.7, 0, TAU); ctx.fill();
      } else if (d.kind === 'rock') {
        ctx.fillStyle = '#8d8d7a';
        ctx.beginPath(); ctx.arc(d.x, d.y, d.size * 0.6, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = PALETTE.sand;
        ctx.beginPath(); ctx.ellipse(d.x, d.y, d.size * 1.6, d.size, 0.4, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }

  function strokeTrackPath(width, style) {
    ctx.beginPath();
    const s = track.samples;
    ctx.moveTo(s[0][0], s[0][1]);
    for (let i = 1; i < s.length; i += 1) ctx.lineTo(s[i][0], s[i][1]);
    ctx.closePath();
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  function drawTrack() {
    // Bahu jalan, aspal, lalu garis tengah putus-putus.
    strokeTrackPath(ROAD_HALF * 2 + 16, PALETTE.sand);
    strokeTrackPath(ROAD_HALF * 2 + 6, PALETTE.asphaltEdge);
    strokeTrackPath(ROAD_HALF * 2, PALETTE.asphalt);
    ctx.save();
    ctx.setLineDash([26, 30]);
    strokeTrackPath(3, PALETTE.line);
    ctx.restore();
    // Garis start/finis: papan catur di atas garis start.
    const p = track.samples[0];
    const a = trackAngle(track, 0);
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(a);
    const cell = 13;
    for (let r = -4; r < 4; r += 1) {
      for (let c = -1; c < 1; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
        ctx.fillRect(c * cell, r * cell, cell, cell);
      }
    }
    ctx.restore();
    // Zona boost: strip oranye berpanah.
    for (const pad of BOOST_PADS) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      ctx.fillStyle = PALETTE.boostDark;
      ctx.fillRect(-75, -52, 150, 104);
      ctx.fillStyle = PALETTE.boost;
      ctx.fillRect(-70, -47, 140, 94);
      ctx.fillStyle = '#fff';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 44 + 18, -22);
        ctx.lineTo(i * 44 + 38, 0);
        ctx.lineTo(i * 44 + 18, 22);
        ctx.lineTo(i * 44 + 30, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawSkids(cars) {
    ctx.save();
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const car of cars) {
      for (const s of car.skids) {
        ctx.strokeStyle = `rgba(20,20,20,${0.65 * s.life})`;
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawCar(car) {
    const d = car.driver;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Bayangan.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 3, CAR_LENGTH / 2 + 2, CAR_WIDTH / 2 + 2, 0, 0, TAU);
    ctx.fill();
    // Roda.
    ctx.fillStyle = '#141414';
    for (const [wx, wy] of [[-11, -9], [11, -9], [-11, 9], [11, 9]]) {
      ctx.fillRect(wx - 4, wy - 3, 9, 6);
    }
    // Bodi — tiap mobil beda siluet: Kancil pendek, Elang moncong panjang,
    // Komodo bak terbuka, Ombak atap membulat.
    ctx.fillStyle = d.color;
    ctx.beginPath();
    if (d.id === 'elang') {
      ctx.moveTo(-14, -8); ctx.lineTo(10, -9); ctx.lineTo(18, -5); ctx.lineTo(18, 5); ctx.lineTo(10, 9); ctx.lineTo(-14, 8); ctx.closePath();
    } else if (d.id === 'komodo') {
      ctx.moveTo(-17, -8); ctx.lineTo(16, -8); ctx.lineTo(17, 8); ctx.lineTo(-17, 8); ctx.closePath();
    } else {
      ctx.roundRect(-16, -9, 33, 18, 7);
    }
    ctx.fill();
    ctx.fillStyle = d.dark;
    ctx.fillRect(-16, -9, 4, 18); // bumper belakang
    // Kaca depan + atap.
    ctx.fillStyle = '#1b2a3a';
    ctx.beginPath();
    if (d.id === 'komodo') ctx.rect(-2, -7, 10, 14);
    else if (d.id === 'ombak') ctx.ellipse(0, 0, 9, 7, 0, 0, TAU);
    else ctx.rect(2, -7, 9, 14);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(3, -7, 3, 14);
    if (d.id === 'komodo') {
      ctx.fillStyle = '#222';
      ctx.fillRect(-15, -7, 8, 14); // bak
    }
    // Lampu depan menyala saat boost.
    if (car.boosting > 0) {
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(18, -5, 3, 0, TAU); ctx.arc(18, 5, 3, 0, TAU); ctx.fill();
    }
    ctx.restore();
    // Asap drift/boost.
    for (const p of car.smoke) {
      ctx.fillStyle = `rgba(240,240,240,${0.5 * p.life})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 6 + (1 - p.life) * 10, 0, TAU); ctx.fill();
    }
    // Nama kecil di atas mobil lawan.
    if (d.ai) {
      ctx.save();
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillText(d.name, car.x, car.y - 24);
      ctx.restore();
    }
  }

  function drawMinimap(view, race) {
    const mw = 190;
    const mh = 124;
    const x0 = view.w - mw - 16;
    const y0 = view.h - mh - 16;
    ctx.save();
    ctx.fillStyle = 'rgba(10,14,20,0.72)';
    ctx.beginPath();
    ctx.roundRect(x0 - 8, y0 - 8, mw + 16, mh + 16, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const sx = mw / WORLD.width;
    const sy = mh / WORLD.height;
    ctx.beginPath();
    const s = race.track.samples;
    ctx.moveTo(x0 + s[0][0] * sx, y0 + s[0][1] * sy);
    for (let i = 1; i < s.length; i += 1) ctx.lineTo(x0 + s[i][0] * sx, y0 + s[i][1] * sy);
    ctx.closePath();
    ctx.strokeStyle = '#cfd6e4';
    ctx.lineWidth = 5;
    ctx.stroke();
    for (const car of race.cars) {
      ctx.fillStyle = car.driver.color;
      ctx.beginPath();
      ctx.arc(x0 + car.x * sx, y0 + car.y * sy, car === race.player ? 6 : 4.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  function pill(x, y, text, size, strong) {
    ctx.save();
    ctx.font = `${strong ? '800' : '600'} ${size}px system-ui, sans-serif`;
    const w = ctx.measureText(text).width + 22;
    ctx.fillStyle = 'rgba(10,14,20,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, size + 14, 9);
    ctx.fill();
    ctx.fillStyle = PALETTE.hud;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 11, y + (size + 14) / 2 + 1);
    ctx.restore();
    return w;
  }

  function drawHud(view, race) {
    const player = race.player;
    const pos = positionOf(race, player);
    // Kiri atas: putaran + posisi.
    pill(16, 16, `PUTARAN ${Math.min(player.lap, LAPS)} / ${LAPS}`, 20, true);
    pill(16, 56, `POSISI ${pos} / 4`, 20, true);
    // Tengah atas: waktu + pesan.
    ctx.save();
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hud;
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 6;
    ctx.fillText(formatTime(race.raceMs), view.w / 2, 34);
    if (race.messageMs > 0 && race.message) {
      ctx.font = '800 26px system-ui, sans-serif';
      ctx.fillStyle = '#ffd166';
      ctx.fillText(race.message, view.w / 2, 88);
    }
    ctx.restore();
    // Kanan atas: kecepatan + putaran terbaik.
    const speedText = `${kmh(player.speed)} km/j`;
    ctx.save();
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hud;
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 6;
    ctx.fillText(speedText, view.w - 16, 44);
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText(`terbaik ${formatTime(player.bestLapMs)}`, view.w - 16, 68);
    ctx.restore();
    // Bar boost di bawah kecepatan.
    if (player.boosting > 0 || player.boostCooldown > 0) {
      const bw = 130;
      const bx = view.w - 16 - bw;
      const by = 82;
      ctx.save();
      ctx.fillStyle = 'rgba(10,14,20,0.72)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, 10, 5); ctx.fill();
      const frac = player.boosting > 0 ? 1 : 1 - player.boostCooldown / 6;
      ctx.fillStyle = player.boosting > 0 ? PALETTE.boost : '#7a6a45';
      ctx.beginPath(); ctx.roundRect(bx, by, bw * Math.max(0, Math.min(1, frac)), 10, 5); ctx.fill();
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillStyle = PALETTE.hudDim;
      ctx.textAlign = 'left';
      ctx.fillText(player.boosting > 0 ? 'BOOST!' : 'boost isi ulang…', bx, by + 24);
      ctx.restore();
    }
    // Kiri bawah: petunjuk singkat + lawan di luar aspal.
    ctx.save();
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,247,230,0.85)';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 4;
    ctx.fillText('↑ gas · ↓ rem · ← → belok · Spasi drift · P jeda · M suara', 16, view.h - 16);
    if (player.offRoad) {
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.fillStyle = '#ffb703';
      ctx.fillText('KELUAR JALAN — pelan!', 16, view.h - 42);
    }
    ctx.restore();
    drawMinimap(view, race);
  }

  function drawCountdown(view, race) {
    const left = Math.ceil(race.countdownMs / 1000);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 120px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 24;
    ctx.fillText(left > 0 ? String(left) : 'GAS!', view.w / 2, view.h / 2 - 40);
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hud;
    ctx.fillText('Siap-siap… gas saat lampu hijau', view.w / 2, view.h / 2 + 60);
    ctx.restore();
  }

  function button(view, label, y, hover) {
    const w = 300;
    const h = 54;
    const x = view.w / 2 - w / 2;
    ctx.save();
    ctx.fillStyle = hover ? '#ff8c2e' : '#ff7a1a';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#1a1206';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, view.w / 2, y + h / 2 + 1);
    ctx.restore();
    return { x, y, w, h };
  }

  function drawTitle(view, mouse, bestMs) {
    ctx.save();
    ctx.fillStyle = 'rgba(12,10,24,0.55)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 64px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 18;
    ctx.fillText('SENJA DRIFT', view.w / 2, view.h / 2 - 150);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText('Sirkuit Tanjung Senja · 4 mobil · 3 putaran · matahari terbenam', view.w / 2, view.h / 2 - 108);
    ctx.font = '500 17px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText('Rem lebih awal sebelum hairpin, potong tikungan lewat garis dalam,', view.w / 2, view.h / 2 - 66);
    ctx.fillText('dan injak strip oranye untuk boost. Rumput bikin mobilmu pelan.', view.w / 2, view.h / 2 - 40);
    const btn = button(view, 'MULAI BALAPAN  ▶', view.h / 2 + 6, mouse.x >= view.w / 2 - 150 && mouse.x <= view.w / 2 + 150 && mouse.y >= view.h / 2 + 6 && mouse.y <= view.h / 2 + 60);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText('↑ gas · ↓ rem · ← → belok · Spasi drift · P jeda · R ulang · M suara', view.w / 2, view.h / 2 + 96);
    if (bestMs > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`Waktu terbaikmu: ${formatTime(bestMs)}`, view.w / 2, view.h / 2 + 124);
    }
    ctx.restore();
    return btn;
  }

  function drawPaused(view) {
    ctx.save();
    ctx.fillStyle = 'rgba(12,10,24,0.6)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hud;
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText('JEDA', view.w / 2, view.h / 2 - 20);
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText('P / Esc lanjut · R mulai dari awal', view.w / 2, view.h / 2 + 22);
    ctx.restore();
  }

  function drawDone(view, race, mouse) {
    ctx.save();
    ctx.fillStyle = 'rgba(12,10,24,0.62)';
    ctx.fillRect(0, 0, view.w, view.h);
    const playerPos = race.results.findIndex((r) => r.driver.id === race.player.driver.id) + 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.fillText(playerPos === 1 ? 'MENANG! 🏆' : `FINIS POSISI ${playerPos}`, view.w / 2, 110);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(`Sirkuit Tanjung Senja · ${LAPS} putaran`, view.w / 2, 148);
    // Tabel hasil.
    const rowH = 44;
    const tableW = 520;
    const x0 = view.w / 2 - tableW / 2;
    let y = 190;
    ctx.font = '700 18px system-ui, sans-serif';
    for (let i = 0; i < race.results.length; i += 1) {
      const r = race.results[i];
      const isPlayer = r.driver.id === race.player.driver.id;
      ctx.fillStyle = isPlayer ? 'rgba(255,122,26,0.25)' : 'rgba(255,255,255,0.06)';
      ctx.beginPath(); ctx.roundRect(x0, y, tableW, rowH - 6, 8); ctx.fill();
      ctx.fillStyle = r.driver.color;
      ctx.beginPath(); ctx.arc(x0 + 26, y + (rowH - 6) / 2, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = PALETTE.hud;
      ctx.textAlign = 'left';
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText(`${i + 1}. ${r.driver.name}${isPlayer ? '  (kamu)' : ''}`, x0 + 46, y + (rowH - 6) / 2 + 6);
      ctx.textAlign = 'right';
      ctx.font = '600 17px system-ui, sans-serif';
      ctx.fillText(formatTime(r.totalMs), x0 + tableW - 150, y + (rowH - 6) / 2 + 6);
      ctx.fillStyle = PALETTE.hudDim;
      ctx.font = '500 14px system-ui, sans-serif';
      ctx.fillText(`terbaik ${formatTime(r.bestLapMs)}`, x0 + tableW - 14, y + (rowH - 6) / 2 + 5);
      y += rowH;
    }
    const btn = button(view, 'BALAPAN LAGI  ↻', y + 26, mouse.x >= view.w / 2 - 150 && mouse.x <= view.w / 2 + 150 && mouse.y >= y + 26 && mouse.y <= y + 80);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.textAlign = 'center';
    ctx.fillText('R / Enter untuk ulang · waktu terbaik tersimpan di browser ini', view.w / 2, y + 112);
    ctx.restore();
    return btn;
  }

  /** Jepret kamera ke (x, y) seketika — untuk adegan tangkapan layar. */
  function snapTo(x, y) {
    camX = x;
    camY = y;
  }

  /** Gambar satu frame penuh. Mengembalikan tombol menu yang aktif (bila ada). */
  function draw(race, screen, view, mouse, bestMs) {
    // Kamera: ikuti pemain, zoom mengecil sedikit saat ngebut.
    const player = race.player;
    const targetZoom = 1.05 - Math.min(0.22, player.speed * 0.00035);
    zoom += (targetZoom - zoom) * 0.08;
    camX += (player.x - camX) * 0.12;
    camY += (player.y - camY) * 0.12;
    const vw = view.w / zoom;
    const vh = view.h / zoom;
    camX = Math.max(vw / 2 - 120, Math.min(WORLD.width - vw / 2 + 120, camX));
    camY = Math.max(vh / 2 - 120, Math.min(WORLD.height - vh / 2 + 120, camY));

    drawBackground(view);
    ctx.save();
    ctx.translate(view.w / 2, view.h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-camX, -camY);
    drawTrack();
    drawSkids(race.cars);
    // Mobil diurutkan: yang di belakang digambar dulu.
    const sorted = [...race.cars].sort((a, b) => (a.y - b.y));
    for (const car of sorted) drawCar(car);
    ctx.restore();

    let btn = null;
    if (screen === SCREEN_TITLE) btn = drawTitle(view, mouse, bestMs);
    else if (screen === SCREEN_COUNTDOWN) drawCountdown(view, race);
    else if (screen === SCREEN_PAUSED) drawPaused(view);
    else if (screen === SCREEN_DONE) btn = drawDone(view, race, mouse);
    if (screen === SCREEN_PLAY || screen === SCREEN_COUNTDOWN) drawHud(view, race);
    return btn;
  }

  return { draw, resize, snapTo };
}
