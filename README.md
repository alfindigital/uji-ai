# Uji AI

Tiga alat untuk orang yang memakai AI dalam pekerjaannya. Semuanya jalan di satu perangkat, tanpa server, tanpa akun, dan tanpa memanggil layanan AI apa pun.

**Coba langsung:** https://uji-ai.toolsbisnis.tech

- **Biaya per karya.** Berapa biaya AI untuk satu gambar, video, atau teks yang diterima, atau untuk satu transaksi otomasi yang selesai.
- **Uji jawaban toko.** Apakah jawaban chatbot toko sesuai dengan aturan tokomu, dan mana yang harus dikoreksi.
- **Banding dua alat.** Dari tugas yang sama, seberapa sering alat A dan alat B menjawab benar, serta biaya dan lamanya.

Aplikasi ini tidak menilai jawaban dan tidak menyarankan penilaian. Ia hanya menunjukkan angka dan kata yang tertulis, lalu keputusan benar atau salah kamu yang menekan. Harga AI juga tidak disimpan di aplikasi: kamu mengetiknya sendiri, jadi cek halaman harga resminya.

Klik "Lihat data contoh" di halaman awal untuk melihat isinya lebih dulu. Data contoh disimpan terpisah dari datamu.

## Menjalankan di komputer sendiri

```
node tools/serve.js
```

Lalu buka `http://localhost:8181`. Port lain: isi variabel `PORT`. Tidak ada `npm install` dan tidak ada langkah build.

## Data dan cadangan

- Data disimpan di browser (IndexedDB) pada perangkat ini saja. Menghapus data situs berarti menghapus datamu.
- Unduh cadangan secara berkala di menu Data. Berkas cadangan **tidak dikunci kata sandi**: siapa pun yang memegangnya bisa membaca isinya.
- Memulihkan cadangan mengganti seluruh data. Kalau gagal di tengah, data lama tetap utuh.
- Catatan cadangan yang rusak dipisah dan disebut; yang lain tetap dipulihkan. Berkas yang terpotong ditolak seluruhnya.
- Nomor telepon dan email pertanyaan pelanggan disamarkan saat diimpor (bisa dimatikan). Nama orang, alamat, dan nomor pesanan **tidak** dikenali. Hapus sendiri sebelum mengimpor. Angka berawalan 628 selalu disamarkan, termasuk bila itu sebenarnya nomor pesanan, kecuali tepat sesudah kata "resi" atau "awb".

## Batas

| Isi | Paling banyak |
|---|---|
| Pekerjaan / sumber biaya / karya | 200 / 200 / 20.000 |
| Catatan biaya | 20.000 |
| Aturan toko / pertanyaan uji / putaran | 300 / 500 / 100 |
| Pertanyaan pelanggan | 5.000 |
| Uji banding / tugas per uji / hasil beku | 30 / 500 / 60 |
| Satu jawaban | 20.000 huruf |
| Seluruh teks panjang (jawaban, tugas, pertanyaan pelanggan, salinan beku) | 60 juta huruf |

Aplikasi memberi peringatan mulai 90 persen. Teks yang terlalu panjang ditolak dengan pesan, tidak dipotong.

## Cara hitung yang perlu diketahui

- Uang dihitung sebagai bilangan bulat sepersejuta rupiah, dibulatkan sekali per catatan. Rp100 ke atas ditampilkan bulat, di bawahnya sampai dua angka koma.
- Harga dan kurs disimpan di tiap catatan. Mengubah harga sumber tidak mengubah catatan lama.
- Waktu kerjamu dan biaya lain (listrik, internet) tidak ikut dihitung.
- Otomasi dengan langganan: totalnya nominal yang kamu bebankan ke periode itu, dan biaya jalan ulang tidak dihitung terpisah.
- Banding dua alat memakai uji tanda dua sisi pada tugas yang hasilnya berbeda. Kalau peluang kebetulannya di bawah 0,05 barulah disebut selisihnya kecil kemungkinannya kebetulan. Selain itu "belum cukup bukti". Tidak pernah ada pemenang umum dan tidak ada skor gabungan.
- Kesimpulan ditahan selama masih ada jawaban yang belum dinilai, supaya tidak bisa berhenti menilai saat hasilnya sedang bagus.
- Tugas yang teksnya sama persis tidak dianggap bukti tambahan.
- Penilaian yang dibuat atau diubah sesudah hasil dibuka ditandai tidak buta.

## Keputusan yang diambil

- Fakta aturan diketik satu per baris (misalnya `7 hari`, `Rp25.000`, `jam 09.00-17.00`, `wajib: garansi`, `larang: gratis`).
- Aplikasi tidak menyarankan benar atau salah. Percobaan memakai daftar kata dibuang karena sering keliru pada kalimat yang angkanya sama tetapi maksudnya lain ("min 7 hari", diskon member dan non member tertukar).
- Yang ditunjukkan per fakta: sebutan yang tertulis di jawaban (disorot), dan apakah nilainya sama dengan aturan. Angka tanpa Rp ("25.000", "25rb") ditandai "tanpa tulisan rupiah" dan tidak disebut sama, karena bisa berarti poin atau mAh. Yang tidak dikenali ditulis "tidak terbaca", bukan "tidak ada". Angka yang sama belum berarti jawabannya betul.
- Kalau bacaannya ragu (rentang seperti "3 s.d. 7 hari", majemuk seperti "25 ribu 500", "setengah", "H+7"), yang tampil potongan teks aslinya dan tidak pernah disebut sama. Minggu dihitung 7 hari, "7x24 jam" 7 hari; jam biasa, hari kerja, dan bulan tidak disamakan dengan hari.
- Saringan "Angka berbeda atau tidak terbaca" hanya membantu urutan membaca.
- Banding dua alat hanya memakai rupiah untuk biaya.
- Tempel jawaban banding memakai penanda `[T1]`, jawaban toko memakai `[P1]`. Penanda hanya dibaca di awal baris.
- Nomor pertanyaan tidak bisa diganti sesudah masuk putaran, dan tidak dipakai ulang.
- "Tidak menjawab" boleh dipilih untuk jawaban kosong dan tidak masuk daftar koreksi.
- Cadangan berupa JSON dengan satu catatan per baris, supaya cadangan besar bisa dibaca bertahap.

## Kelemahan yang diketahui

- Pencari angka dan kata tidak paham makna. Ia bisa melewatkan angka yang ditulis tidak lazim, misalnya angka tanpa satuan ("diskon 10 aja") atau salah ketik. "Tidak ditemukan" bukan berarti tidak ada. Baca jawabannya.
- Penilaian buta hanya sekuat ingatanmu: kalau kamu sendiri yang mengetik jawabannya, kamu mungkin mengenali alatnya. Nama alat yang muncul di dalam jawaban diperingatkan, gaya bahasanya tidak.
- Menjawab banyak pertanyaan dalam satu obrolan bisa berbeda dari menanyakannya satu per satu.
- Uji tanda dengan sedikit tugas hampir selalu berakhir "belum cukup bukti". Perbedaan kecil butuh banyak tugas.
- Saran kelompok pertanyaan pelanggan hanya berdasarkan kata yang sama.
- Tidak ada sinkron antar perangkat. Pindah perangkat lewat cadangan.

## Tes

```
npm test
```

Menjalankan semua tes dua kali, di zona waktu Asia/Jakarta dan America/New_York. Butuh Node.js 20 atau lebih baru.

## Lisensi

MIT. Lihat `LICENSE`.
