# 🌇 Senja Drift

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/banglento/senja-drift/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/banglento/senja-drift/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Sore di Tanjung Senja, empat mobil, tiga putaran, satu matahari yang sebentar lagi tenggelam. **Senja Drift** itu game balap sirkuit 2D yang jalan langsung di browser — tanpa build step, tanpa library, tanpa internet. Buka `game/index.html`, tunggu hitungan mundur, terus gas.

## Cara main

Kamu Kancil, si oranye yang seimbang. Lawanmu tiga: Elang yang kencang tapi licin di tikungan, Komodo yang lambat tapi nempel terus, dan Ombak yang paling tenang beloknya. Tiga putaran di sirkuit yang bentuknya gampang diingat — lurus panjang di selatan, S kecil, hairpin di barat, lalu tikungan menyapu di utara sebelum balik ke garis start.

- **↑ / W** — gas, **↓ / S** — rem (tahan buat mundur)
- **← → / A D** — belok
- **Spasi** — handbrake, drift (tinggalkan jejak ban di aspal)
- **P / Esc** — jeda, **R** — ulang, **M** — suara mati/hidup
- **Klik / Enter** — tombol menu

## Yang bikin balapannya hidup

Tikungan di sini bukan hiasan. Masuk hairpin telat ngerem dan kamu bakal nyium rumput — di luar aspal mobil langsung pelan, jadi motong jalan lewat padang rumput itu rugi sendiri. Dua strip oranye di lurusan ngasih boost, tapi cuma sekali tiap beberapa detik, jadi timing-nya yang menentukan. Lawanmu juga bukan patung: mereka ngerem sebelum tikungan, nyari garis dalam, dan kalau kamu ketinggalan jauh mereka sedikit melambat — rombongan tetap rapat sampai lap terakhir, jadi posisi 1 itu harus direbut tiap putaran, bukan sekali di awal.

Di layar selalu ada yang kamu butuhkan: putaran ke berapa, posisi berapa dari 4, kecepatan dalam km/jam, waktu balapan, putaran terbaikmu, dan peta kecil yang nunjukin keempat mobil lagi di mana. Finis, dan tabel hasil nunjukin siapa yang menang plus waktu terbaik masing-masing.

## Struktur kode

```
game/
  index.html        halaman + kanvas
  src/
    config.js       angka penyeimbang, titik sirkuit, 4 pembalap
    random.js       RNG seed (mulberry32) — balapan bisa diulang
    track.js        garis tengah sirkuit + pertanyaan soal jalan
    cars.js         fisika mobil + otak AI lawan
    race.js         hitung mundur, putaran, posisi, waktu
    input.js        keyboard & mouse
    audio.js        suara mesin, ban, dan bip dari WebAudio
    render.js       semua gambar: jalan, mobil, HUD, layar menu
    scenes.js       adegan buat tangkapan layar (autopilot)
    main.js         loop game & penyambung semuanya
```

Dibangun untuk [make.fun's "Make the best racing game" bounty](https://make.fun/bounty/best-racing-game-20261202-2000) ($100 USDC). Lisensi MIT.
