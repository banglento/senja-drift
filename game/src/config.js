// Senja Drift — angka penyeimbang, sirkuit, dan para pembalap.
// Semua jarak dalam piksel dunia, semua kecepatan dalam piksel/detik
// (HUD mengubahnya ke km/jam). Satu-satunya tempat angka "ajaib" tinggal.

export const STEP = 1 / 60;
export const LAPS = 3;
export const WORLD = { width: 2600, height: 1800 };
export const ROAD_HALF = 52; // setengah lebar aspal
export const BEST_KEY = 'senja-drift-best-ms';

// Titik kontrol sirkuit Tanjung Senja: start lurus panjang di selatan,
// lalu S kecil, hairpin di barat, tanjakan tikungan menyapu di utara,
// dan tikungan terakhir yang mengantar kembali ke lurus utama.
export const TRACK_POINTS = [
  [300, 1450], [700, 1500], [1150, 1480], [1600, 1420], [2050, 1480],
  [2320, 1300], [2380, 1050], [2250, 830], [2050, 900], [1850, 720],
  [1650, 480], [1350, 380], [1000, 420], [700, 560], [420, 700],
  [260, 950], [300, 1200],
];

// Zona boost: dua strip oranye di lurus utama dan di lurus utara.
// {x, y, angle} — kotak 150x110 di tengah jalan, searah jalannya mobil.
export const BOOST_PADS = [
  { x: 1150, y: 1480, angle: 0.02, cooldown: 6 },
  { x: 1350, y: 382, angle: Math.PI, cooldown: 6 },
];

// Empat mobil, empat karakter. Pemain selalu Kancil (oranye, seimbang).
// Lawan beda-beda: Elang kencang tapi licin, Komodo lambat tapi nempel,
// Ombak paling stabil di tikungan.
export const DRIVERS = [
  { id: 'kancil', name: 'Kancil', color: '#ff7a1a', dark: '#c24e00', top: 560, accel: 430, grip: 3.4, brake: 760, ai: false },
  { id: 'elang', name: 'Elang', color: '#2f7bff', dark: '#1748a8', top: 585, accel: 400, grip: 3.0, brake: 700, ai: true },
  { id: 'komodo', name: 'Komodo', color: '#37b24d', dark: '#1f7a30', top: 545, accel: 470, grip: 3.8, brake: 800, ai: true },
  { id: 'ombak', name: 'Ombak', color: '#e64980', dark: '#a61e4d', top: 555, accel: 440, grip: 3.6, brake: 780, ai: true },
];

// Jarak pandang AI ke depan (dalam sampel lintasan) dan seberapa jauh
// ia memotong tikungan. Nilai kecil = pembalap hati-hati.
export const AI = {
  lookAhead: 26,
  cornerLook: 60,
  lateralJitter: 26,
  rubberBand: 0.05,
};

// Warna senja: langit di luar aspal, pasir di tepi, laut di sudut timur.
export const PALETTE = {
  grass: '#3d6b35',
  grassDark: '#33592d',
  sand: '#c9a86a',
  sea: '#1d4e6b',
  seaLight: '#2a6a8a',
  asphalt: '#3a3f4a',
  asphaltEdge: '#565d6d',
  line: '#f2e9c9',
  boost: '#ff9f1c',
  boostDark: '#c96a00',
  hud: '#fff7e6',
  hudDim: '#d8c9a3',
};
