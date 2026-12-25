/** Captions Chahya approved on 24 December 2026 that are not in the site's database yet, by photo id.
 *  The database wins as soon as it has its own. */
const WAITING: Record<number, string> = {
  24: "Kabut, tebing hijau, dan deru air yang sudah terdengar sebelum kelihatan. Curug Gomblang menyambut dengan caranya sendiri.",
  26: "Dua jari, eh, dua tangan sekalian. Sungainya deras, senyumnya lebih deras.",
  27: "Akar menjuntai, batu besar, arus yang nggak berhenti bicara. Saya cukup berdiri dan mendengarkan.",
  28: "Sandal jepit, celana pendek, helm terpasang. Seragam resmi berburu air terjun bareng Vario.",
  29: "Aspal habis, petualangan mulai. Dari balik setang, jalan kecil ini terasa seperti undangan.",
  30: "Berhenti bukan karena capek, tapi karena pemandangannya kelewatan kalau cuma dilirik dari spion.",
  31: "Air terjun bertingkat, batu berlapis, dan satu orang yang susah disuruh pulang.",
  32: "Kadang foto terbaik justru waktu saya lupa ada kamera.",
  33: "Coba cari saya di foto ini. Di depan alam sebesar ini, manusia memang cuma titik kecil.",
  34: "Diam sebentar. Nggak ada notifikasi, nggak ada deadline, cuma suara air jatuh.",
  36: "Selfie wajib. Kalau nggak ada bukti, nanti dikira ambil dari Google.",
  37: "Dua air terjun berdampingan, dan saya sibuk menjaga keseimbangan di atas batu.",
  38: "Duduk di tengah arus, tangan terbuka lebar. Kalau bahagia punya foto profil, mungkin begini.",
  41: "I love Kota Tasik. Baru sebentar di sini, tapi tulisannya sudah mewakili.",
  42: "Gerobak kayu tua, kaca bertuliskan LOMA, panci besar di baliknya. Tanda-tanda mie baso yang serius.",
  45: "Bangku plastik, mangkuk hangat, motor lalu-lalang. Fine dining versi pinggir jalan Bandung.",
  46: "Lantai masih basah sisa hujan, huruf merah putihnya tetap menyala. Halo, Bandung!",
  49: "Dari jalan tanah ke lantai marmer. Jempol dulu, sebelum masuk ke ruang acara.",
  50: "Lorong menuju ruang konferensi. Beberapa hari ketemu aspal, sekarang ketemu sesama developer.",
  52: "Satu ruangan penuh orang yang sama-sama penasaran. Ternyata yang datang dari jauh nggak merasa sendirian.",
  56: "Makan siang sambil berdiri. Sudah terlatih, beberapa hari ini kebanyakan duduk di jok motor.",
  57: "Materi soal Digital Twin di layar besar. Ratusan kilometer dari Surabaya, dan rasanya sepadan.",
};
/** Approved rewrites: used only while the database still has the old text. */
const REWRITTEN: Record<number, { before: string; caption: string }> = {
  43: {
    before:
      "Ke Tasik nggak makan Mie Baso itu dosa besar. Akhirnya kesampaian juga mencoba Mie Baso Laksana yang melegenda itu. Tekstur mie-nya yang khas dipadu dengan kuah gurih dan bakso yang empuk... gila, ini sih game changer banget buat mood perjalanan hari ini!",
    caption:
      "Ke Tasik nggak makan Mie Baso itu dosa besar. Akhirnya kesampaian juga mencoba mie baso yang melegenda itu. Tekstur mie-nya yang khas dipadu dengan kuah gurih dan bakso yang empuk... gila, ini sih game changer banget buat mood perjalanan hari ini!",
  },
};

export function captionOf(id: number, stored: string): string {
  const now = stored.trim();
  if (!now) return WAITING[id] ?? "";
  const r = REWRITTEN[id];
  return r && r.before === now ? r.caption : now;
}
