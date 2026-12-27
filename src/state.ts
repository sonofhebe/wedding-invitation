/**
 * Jembatan antara halaman dan taman 3D. Diubah tiap frame, jadi sengaja bukan
 * state React. Jangan impor three di sini: berkas ini ikut bundel awal.
 */
export const journey = {
  target: 0, // posisi scroll dalam satuan perhentian
  p: 0, // posisi yang sudah dihaluskan
  /** Perjalanan otomatis dari navbar: kamera melaju terus tanpa mengerem di bagian yang dilewati. */
  travel: null as { from: number; to: number } | null,
  // amplop pembuka, dianimasikan GSAP
  seal: 0,
  flap: 0,
  letter: 0,
  away: 0,
  bloom: 0,
  enter: 0,
  lanternLaunch: -1, // waktu peluncuran lentera tamu, -1 = belum ada
}
