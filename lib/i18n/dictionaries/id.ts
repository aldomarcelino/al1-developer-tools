import type { Dictionary } from "./types";

export const id: Dictionary = {
  common: {
    back: "Kembali",
    cancel: "Batal",
    closeDialog: "Tutup dialog",
    on: "Aktif",
    off: "Mati",
    clear: "Hapus",
    confirm: "Konfirmasi",
  },
  settings: {
    title: "Pengaturan",
    subtitle:
      "Semua yang ada di sini hanya disimpan di browser ini. Tidak ada yang disinkronkan atau dikirim ke mana pun.",
    languageLabel: "Bahasa",
    languageDescription:
      "Pilih bahasa antarmuka. Secara default mengikuti lokasi Anda saat pertama kali berkunjung, dengan fallback Bahasa Indonesia.",
    languageAutoNote: "Terdeteksi otomatis dari lokasi/browser Anda.",
    themeLabel: "Tema",
    themeDescription:
      "Terang adalah default. Gelap mempertahankan garis tepi dan warna yang tegas. Sistem mengikuti perangkat Anda.",
    themeLight: "Terang",
    themeDark: "Gelap",
    themeSystem: "Sistem",
    recentFilesLabel: "File Terbaru",
    recentFilesDescription:
      "Ingat nama, ukuran, dan thumbnail kecil dari file yang Anda buka agar muncul di dasbor dan menu Terbaru.",
    keepCopiesLabel: "Simpan Salinan File Terbaru",
    keepCopiesDescription:
      "Simpan salinan setiap file terbaru (hingga 25 MB) agar dapat dibuka ulang dalam satu klik. Mati secara default.",
    recentToolsLabel: "Tool yang Baru Digunakan",
    recentToolsDescription:
      "Daftar tool yang pernah Anda buka, digunakan untuk mengurutkan hasil pencarian dan dasbor.",
    clearToolHistory: "Hapus riwayat tool",
    localDataLabel: "Data Lokal",
    localDataDescriptionPrefix:
      "tersimpan oleh aplikasi ini di browser ini. Mencakup catatan tersimpan, riwayat kalkulator, dan preferensi.",
    localDataPrivacyLink: "Cara data Anda ditangani →",
    eraseAllData: "Hapus semua data lokal",
    supportLabel: "Dukung",
    supportDescription:
      "gratis dan tanpa akun. Jika membantu menghemat waktu Anda, Anda bisa mentraktir kopi.",
    buyCoffee: "Traktir kopi",
    notices: {
      recentFilesCleared: "File terbaru berhasil dihapus.",
      toolHistoryCleared: "Riwayat tool berhasil dihapus.",
      allDataErased: "Semua data browser lokal berhasil dihapus.",
      languageUpdated: "Bahasa diperbarui ke Bahasa Indonesia.",
    },
    confirmDialogs: {
      clearToolsEyebrow: "Riwayat tool",
      clearToolsTitle: "Hapus riwayat tool?",
      clearToolsBody:
        "Daftar tool yang baru digunakan untuk mengurutkan pencarian dan dasbor akan dihapus. File tersimpan dan preferensi Anda tidak akan terpengaruh.",
      clearToolsConfirm: "Hapus riwayat tool",
      eraseAllEyebrow: "Data lokal",
      eraseAllTitle: "Hapus semua data lokal?",
      eraseAllBody:
        "Ini akan menghapus secara permanen catatan tersimpan, riwayat kalkulator, tool yang baru digunakan, dan preferensi dari browser ini. Tindakan ini tidak dapat dibatalkan.",
      eraseAllConfirm: "Hapus semua data",
    },
  },
};
