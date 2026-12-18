import { creator } from "@/config/creator";
import { privacyPolicy, termsOfUse } from "./policies";
import type { LegalDocument } from "./policies";

export const privacyPolicyId: LegalDocument = {
  ...privacyPolicy,
  title: "Kebijakan Privasi",
  description:
    "Cara Ramupod memproses data, menyimpan catatan di browser, dan menangani permintaan privasi.",
  summary:
    "Sebagian besar alat bekerja langsung di browser. Pelajari data apa yang tetap di perangkat, kapan pemeriksa IP mengakses jaringan, dan pengaturan apa yang bisa kamu kendalikan.",
  sections: [
    {
      id: "operator",
      title: "Pengelola Ramupod",
      paragraphs: [
        `Ramupod dikelola oleh ${creator.fullName}. Untuk pertanyaan atau permintaan terkait privasi, hubungi ${creator.email}. Kebijakan ini berlaku untuk fitur yang saat ini tersedia di situs.`,
      ],
    },
    {
      id: "inputs",
      title: "Pemrosesan di perangkat",
      paragraphs: [
        "Alat yang berjalan secara lokal memproses teks yang ditempel, file yang dipilih, token, dan data contoh langsung di browser. Alat tersebut tidak mengirim masukan ke API Ramupod atau menyimpannya di basis data server. Saat memilih file, browser membacanya dari perangkat. Hasil baru disalin atau diunduh saat kamu memilih tindakan tersebut. Pemeriksa IP memakai layanan jaringan yang dijelaskan di bawah.",
        "Sebagian besar data yang dimasukkan ke alat hanya ada selama halaman terbuka, dengan pengecualian Catatan yang dijelaskan di bawah. Riwayat browser, ekstensi, pengelola papan klip, unduhan, dan cadangan perangkat bisa menyimpan data secara terpisah. Hindari memasukkan kata sandi, kunci privat, kredensial API, atau informasi sensitif lainnya.",
      ],
    },
    {
      id: "ip-inspection",
      title: "Pemeriksaan IP dan perangkat",
      paragraphs: [
        "Pemeriksa IP dan Perangkat mengambil alamat IP serta informasi koneksi yang tersedia dari endpoint Cloudflare kami. Jika mencari IP publik lain, alamat yang dimasukkan dikirim melalui endpoint tersebut ke ipapi.co. Endpoint tidak menyimpan hasil pemeriksaan di basis data aplikasi dan menggunakan header cache no-store. Penyedia hosting dan layanan dapat memproses log permintaan sesuai kebijakannya masing-masing.",
        "Informasi perangkat dan browser diperiksa secara lokal tanpa diunggah. Pemeriksaan WebRTC bersifat opsional dan menghubungi layanan STUN publik Google, yang dapat melihat alamat IP jaringan. Pemeriksaan ini tidak meminta akses kamera atau mikrofon. Hasil tersimpan di memori halaman sampai kamu keluar atau memilih untuk menyalinnya.",
      ],
    },
    {
      id: "tab-recording",
      title: "Rekaman tab dan kamera",
      paragraphs: [
        "Ekstensi Ramupod untuk Chrome merekam video dan suara yang tersedia dari tab terpilih saat kamu memulai rekaman. Jika narasi mikrofon atau tampilan kamera diaktifkan, ekstensi menggunakan perangkat tersebut dengan izin browser. Rekaman dapat memuat apa pun yang terlihat di tab, termasuk anotasi, kamera, dan informasi pribadi yang tampil di halaman.",
        "Ekstensi mengodekan video di perangkat dan memindahkan rekaman yang sudah selesai secara lokal ke Rekam Layar Ramupod untuk diputar atau diunduh. Video tidak dikirim ke server Ramupod. Pilih Buang untuk menghapus rekaman dari ekstensi, atau tutup halaman pemutar untuk melepas pratinjau dari memori. Video yang diunduh tetap berada di lokasi penyimpanan yang kamu pilih.",
      ],
    },
    {
      id: "qa-capture",
      title: "Perekaman bug dan bukti lokal",
      paragraphs: [
        "Penampil Laporan Bug membaca JSON hasil perekaman, file HAR, draf laporan, dan tangkapan layar secara lokal di memori halaman. Penampil ini tidak mengunggah bukti, membuka URL di dalamnya, mengirimkannya ke AI, atau menjalankan ulang request. Menghapus sesi atau menutup halaman akan menghapus data dari memori. File ekspor dan bukti yang disalin tetap berada dalam kendalimu.",
        "Ekstensi Ramupod QA untuk Chrome bersifat opsional dan hanya merekam bukti request HTTP setelah kamu memulai sesi. Mode cepat memakai izin debugging Chrome, akses tab aktif, dan skrip untuk kontrol mengambang serta tangkapan layar. Chrome meminta izin debugging saat pemasangan atau pembaruan. Perekaman hanya terhubung ke tab yang dipilih saat menekan Mulai dan berakhir saat dihentikan, diselesaikan, koneksi debugging terputus, atau batas tercapai. Panel alternatif membutuhkan DevTools tetap terbuka. Ekstensi menyamarkan data secara otomatis sebelum menulis cadangan pemulihan berukuran terbatas ke chrome.storage.local dan sebelum ekspor. Hapus sesi atau cadangan lewat kontrol ekstensi. Cadangan profil browser dapat menyimpan data secara terpisah, dan panel lain yang masih aktif dapat membuat cadangan baru sampai dihentikan atau dibersihkan. Ekstensi tidak memakai sinkronisasi cloud atau backend aplikasi.",
        "Bukti request bisa memuat kredensial dan informasi pribadi. Periksa teks dan setiap tangkapan layar sebelum dibagikan karena penyamaran otomatis bisa melewatkan data dan penyamaran teks tidak mengubah piksel gambar. DevTools dapat menyimpan data jaringan mentah secara terpisah. Saat memilih Selesai, ekstensi membuka penampil Ramupod yang dikonfigurasi dan memindahkan paket yang sudah disamarkan secara lokal. Pemindahan terikat ke tab penerima dan token pemindahan berumur pendek. Origin penampil yang didukung adalah ramupod.com, dotools.com, dan localhost:43187. Token tidak memuat data bukti, dan bukti tidak diunggah ke server aplikasi, pelacak isu, atau layanan AI.",
      ],
    },
    {
      id: "storage",
      title: "Catatan dan pengaturan browser",
      paragraphs: [
        "Catatan memakai localStorage di browser yang sedang digunakan untuk menyimpan judul, isi, format, waktu, ID, dan status sematan. Catatan tidak dienkripsi oleh alat, dicadangkan oleh Ramupod, atau disinkronkan antarperangkat. Catatan tersimpan sampai dihapus atau data situs dibersihkan. Pengaturan browser atau mode privat dapat menghapusnya lebih awal.",
        "Aplikasi juga menyimpan pilihan tema terang atau gelap di localStorage. Data ini bisa dihapus lewat pengaturan data situs di browser. Ekspor Catatan sebelum menghapus data situs jika ingin menyimpan cadangan. Impor JSON dibaca di perangkat, dan hasil ekspor disimpan di lokasi pilihanmu.",
      ],
    },
    {
      id: "hosting",
      title: "Hosting dan data teknis",
      paragraphs: [
        "Situs dihosting melalui Cloudflare. Kunjungan mengirim informasi permintaan web seperti alamat IP, URL, informasi browser, dan waktu permintaan kepada penyedia hosting. Cloudflare dapat memproses data teknis untuk penyajian situs, keandalan, dan keamanan sesuai kebijakan privasi serta konfigurasi layanannya. Pemrosesan tersebut terpisah dari pemrosesan teks yang dimasukkan ke alat.",
        "Lama penyimpanan dan lokasi pemrosesan data teknis bergantung pada layanan dan kebijakan Cloudflare. Ramupod tidak menjanjikan jangka penyimpanan tetap atau satu negara pemrosesan. Ramupod tidak menjual data yang dimasukkan ke alat.",
      ],
    },
    {
      id: "analytics",
      title: "Analitik situs",
      paragraphs: [
        "Jika tersedia di situs produksi, Google Analytics hanya dimuat setelah kamu memilih Izinkan analitik. Layanan ini mengukur kunjungan dan penggunaan alat serta dapat memakai cookie untuk membedakan kunjungan berulang. Google menerima jalur halaman, informasi rujukan, serta informasi umum browser dan perangkat. Ramupod mengirim penanda alat saat alat digunakan. Peristiwa analitik tidak menyertakan isi alat, termasuk teks yang ditempel, nama dan isi file, catatan, hasil, atau bukti QA. URL yang dikirim tidak menyertakan parameter kueri atau fragmen.",
        "Pilihan tersimpan di browser ini dan bisa diubah di bagian Analitik opsional pada Pengaturan. Menolak atau mencabut izin menghentikan pengumpulan analitik. Semua alat tetap bisa digunakan.",
      ],
    },
    {
      id: "external",
      title: "Konten eksternal dan kontak",
      paragraphs: [
        "Pratinjau Markdown dapat memuat gambar dari URL yang ada di dokumen. Permintaan dikirim ke penyedia gambar, yang dapat menerima informasi seperti alamat IP. Tautan eksternal membuka layanan dengan kebijakan privasinya sendiri. Font dan aset bawaan aplikasi disajikan bersama situs.",
        "Jika menghubungi pengelola lewat email atau membuka isu di GitHub, informasi yang kamu kirim ditangani oleh layanan tersebut dan dipakai untuk menjawab atau menyelesaikan masalah. Jangan sertakan rahasia atau masukan alat yang bersifat pribadi. Percakapan dukungan disimpan selama diperlukan untuk menangani permintaan dan memenuhi kewajiban yang berlaku. Kamu dapat meminta penghapusannya.",
      ],
    },
    {
      id: "webhooks",
      title: "Pratinjau pemeriksa webhook",
      paragraphs: [
        "Pemeriksa Webhook saat ini hanya menampilkan contoh bawaan. Fitur ini belum membuat endpoint penerima, menerima request webhook sungguhan, menyimpan riwayat, atau menjalankan ulang request. Jika versi dengan backend diluncurkan, cara pemrosesan dan masa penyimpanan data akan dijelaskan sebelum fitur mulai menerima request. Penanda pemrosesan di browser berlaku untuk alat lokal yang sudah tersedia.",
      ],
    },
    {
      id: "choices",
      title: "Pilihan dan permintaan privasi",
      paragraphs: [
        "Kamu dapat berhenti menggunakan alat, menghapus Catatan, mengekspor cadangan, dan membersihkan data situs kapan saja. Ramupod tidak dapat mengambil atau menghapus Catatan dari jarak jauh karena catatan tersimpan di browser.",
        `Bergantung pada hukum yang berlaku bagimu, kamu mungkin berhak mengakses, memperbaiki, menghapus, membatasi, atau mengajukan keberatan atas pemrosesan informasi pribadi, serta mengadu kepada otoritas perlindungan data setempat. Hubungi ${creator.email} untuk mengajukan permintaan terkait informasi yang dipegang pengelola. Pengelola mungkin memerlukan informasi yang cukup untuk memverifikasi dan menanggapi permintaan.`,
      ],
    },
    {
      id: "changes",
      title: "Perubahan kebijakan",
      paragraphs: [
        "Halaman dan tanggal revisi akan diperbarui jika praktik kami berubah. Perubahan penting pada cara fitur menangani informasi pribadi akan dijelaskan sebelum pemrosesan baru dimulai. Persetujuan akan diminta jika diwajibkan.",
      ],
    },
  ],
};

export const termsOfUseId: LegalDocument = {
  ...termsOfUse,
  title: "Ketentuan Penggunaan",
  description:
    "Ketentuan memakai Ramupod, termasuk penggunaan yang bertanggung jawab, hasil alat, Catatan di browser, dan ketersediaan layanan.",
  summary:
    "Ramupod menyediakan alat gratis untuk kebutuhan sehari-hari. Ketentuan ini menjelaskan cara penggunaan yang bertanggung jawab, hak atas konten, dan batas layanan.",
  sections: [
    {
      id: "service",
      title: "Menggunakan layanan",
      paragraphs: [
        `Ramupod dikelola oleh ${creator.fullName}. Ketentuan ini berlaku saat kamu memakai situs dan alat yang tersedia. Gunakan layanan hanya jika kamu dapat menyetujui ketentuan ini menurut hukum yang berlaku bagimu. Jika tidak setuju, hentikan penggunaan layanan.`,
        "Alat yang tersedia bisa dipakai gratis tanpa akun. Fitur yang direncanakan atau masih berupa pratinjau tidak menjamin peluncuran ataupun beroperasinya layanan. Pemeriksa Webhook saat ini memakai data contoh dan belum dapat menerima atau menjalankan ulang request sungguhan.",
      ],
    },
    {
      id: "content",
      title: "Konten dan hasil",
      paragraphs: [
        "Hak atas konten yang kamu masukkan dan hasil yang berasal darinya tetap menjadi milikmu. Masukkan hanya konten yang berhak kamu gunakan. Ketentuan ini tidak memindahkan kepemilikan catatan, kode, atau data masukan lainnya kepada Ramupod.",
        "Periksa hasil sebelum memakainya. Tipe yang dihasilkan menggambarkan data contoh dan tidak memvalidasi data berikutnya. Membaca isi JWT tidak memverifikasi tanda tangannya. Pemformatan dan konversi juga dipengaruhi data dan batas lingkungan pemrosesan. Untuk keputusan berisiko tinggi, alat ini tidak menggantikan nasihat profesional atau pemeriksaan independen.",
      ],
    },
    {
      id: "responsible-use",
      title: "Penggunaan yang bertanggung jawab",
      paragraphs: [
        "Jangan gunakan situs untuk melanggar hukum atau hak orang lain, menyebarkan konten berbahaya, mengganggu layanan, menghindari kontrol keamanan, atau mengakses sistem tanpa izin. Jangan cantumkan kredensial atau informasi sensitif dalam permintaan dukungan publik.",
        "Layanan penerimaan atau pengiriman ulang webhook di masa mendatang akan memerlukan izin atas sistem terkait dan bisa memiliki batas serta ketentuan tambahan. Pratinjau saat ini belum menyediakan layanan backend tersebut.",
      ],
    },
    {
      id: "notes",
      title: "Simpan cadangan sendiri",
      paragraphs: [
        "Catatan tersimpan di browser tanpa cadangan cloud atau sinkronisasi akun. Penyimpanan browser bisa gagal, penuh, atau terhapus. Kamu bertanggung jawab mengekspor salinan informasi yang ingin disimpan dan memastikan penyimpanan berhasil. Kami tidak dapat memulihkan catatan yang hanya ada di perangkatmu.",
      ],
    },
    {
      id: "availability",
      title: "Ketersediaan dan perubahan",
      paragraphs: [
        "Kami berupaya menjaga kegunaan alat, tetapi tidak menjamin akses tanpa gangguan, hasil bebas kesalahan, kompatibilitas dengan setiap perangkat, atau kelangsungan setiap fitur. Layanan diberikan sebagaimana tersedia dan, sejauh diizinkan hukum, tanpa jaminan keakuratan atau kesesuaian untuk tujuan tertentu.",
        "Fitur bisa berubah atau dihentikan. Jika memungkinkan, perubahan penting yang berdampak pada data tersimpan akan dijelaskan sebelumnya. Simpan cadangan secara terpisah dari situs ini.",
      ],
    },
    {
      id: "liability",
      title: "Batas tanggung jawab dan hak hukum",
      paragraphs: [
        "Sejauh diizinkan oleh hukum yang berlaku, pengelola tidak bertanggung jawab atas kerugian akibat mengandalkan hasil yang belum diperiksa, kehilangan data di browser, gangguan layanan, atau layanan pihak ketiga. Ketentuan ini tidak mengecualikan tanggung jawab atau membatasi hak konsumen maupun hak lain yang menurut hukum tidak dapat dikecualikan atau dibatasi.",
      ],
    },
    {
      id: "privacy",
      title: "Privasi dan layanan lain",
      paragraphs: [
        "Kebijakan Privasi menjelaskan pemrosesan lokal, penyimpanan browser, hosting, dan kontak dukungan. Situs dan layanan eksternal tunduk pada ketentuan serta kebijakan privasi masing-masing. Menautkan layanan tersebut tidak berarti kami mengendalikan atau menjaminnya.",
      ],
    },
    {
      id: "updates",
      title: "Pembaruan dan kontak",
      paragraphs: [
        `Ketentuan terbaru akan dimuat di halaman ini dengan tanggal revisi baru. Perubahan penting akan disorot di situs jika memungkinkan. Untuk pertanyaan mengenai ketentuan ini, hubungi ${creator.email}.`,
      ],
    },
  ],
};
