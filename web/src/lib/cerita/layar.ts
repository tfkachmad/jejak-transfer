// Ukuran layar yang dipakai bersama oleh semua bab cerita.

/** Di bawah lebar ini (piksel) grafik tidak menempel dan langkah cerita dipilih lewat tombol. */
export const SEMPIT = 900;

/** Layar setinggi ini atau lebih pendek (misalnya ponsel mendatar) juga memakai tombol. */
export const PENDEK = 540;

/** Kueri media mode tombol; ambang yang sama ditulis tangan di CSS `@media` tiap bab. */
export const KUERI_TOMBOL = `(max-width: ${SEMPIT - 1}px), (max-height: ${PENDEK}px)`;

/** Porsi tinggi layar untuk grafik di layar sempit; sisanya untuk tombol dan teks langkah. */
export const PORSI_SEMPIT = 0.5;

/** Tinggi grafik paling kecil di layar sempit, agar grafik tetap terbaca di ponsel pendek. */
export const TINGGI_MIN_SEMPIT = 240;

/** Benar bila cerita memakai tombol, sehingga grafik diberi ukuran layar sempit. */
export const sempit = () => matchMedia(KUERI_TOMBOL).matches;
