import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
/* eslint-disable @next/next/no-img-element -- Local blob/data previews must stay in the browser without server image optimization. */
"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  QrCode,
  Globe,
  FileText,
  Wifi,
  UserRound,
  MessageCircle,
  Mail,
  Phone,
  Smartphone,
  Calendar,
  MapPin,
  Coins,
  Download,
  Copy,
  Check,
  Eye,
  EyeOff,
  LocateFixed,
  Palette,
  WandSparkles,
  ChevronDown,
  X,
} from "lucide-react";
import {
  wifiPayload,
  vCardPayload,
  emailPayload,
  phonePayload,
  smsPayload,
  whatsappPayload,
  eventPayload,
  geoPayload,
  cryptoPayload,
  dataUriToBlob,
  type VCardOptions,
  type EventOptions,
} from "@/features/qr-code-generator/lib/qr-code";
import { downloadBlob } from "@/lib/browser/download";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { DatePicker } from "@/components/ui/date-picker";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useSnackbar } from "@/hooks/use-snackbar";
import { Snackbar } from "@/components/ui/snackbar";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

type ContentType =
  | "url"
  | "text"
  | "wifi"
  | "vcard"
  | "whatsapp"
  | "email"
  | "phone"
  | "sms"
  | "event"
  | "geo"
  | "crypto";

interface QrResult {
  key: string;
  png: string;
  svg: string;
}

interface TypeOption {
  id: ContentType;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const TYPE_ICONS: Record<ContentType, React.ReactNode> = {
  url: <Globe size={18} />,
  text: <FileText size={18} />,
  wifi: <Wifi size={18} />,
  vcard: <UserRound size={18} />,
  whatsapp: <MessageCircle size={18} />,
  email: <Mail size={18} />,
  phone: <Phone size={18} />,
  sms: <Smartphone size={18} />,
  event: <Calendar size={18} />,
  geo: <MapPin size={18} />,
  crypto: <Coins size={18} />,
};

const FG_SWATCH_COLORS = [
  BRAND_COLORS.ink,
  BRAND_COLORS.ink,
  BRAND_COLORS.lilac,
  BRAND_COLORS.error,
  BRAND_COLORS.lilac,
] as const;

const BG_SWATCH_COLORS = [
  BRAND_COLORS.surface,
  "#00000000",
  BRAND_COLORS.orange,
  BRAND_COLORS.lilac,
] as const;

const copyByLocale = {
  en: {
    toolTitle: "QR Code Generator",
    types: [
      { id: "url", label: "URL Link", description: "Open websites, portfolios, or app deeplinks" },
      { id: "text", label: "Plain Text", description: "Display notes, serial numbers, or raw messages" },
      { id: "wifi", label: "Wi-Fi Network", description: "Connect to Wi-Fi automatically without passwords" },
      { id: "vcard", label: "Contact vCard", description: "Digital business card saved straight to contacts" },
      { id: "whatsapp", label: "WhatsApp Chat", description: "Open chat with a pre-filled starting message" },
      { id: "email", label: "Email (mailto)", description: "Draft an email with pre-filled subject and body" },
      { id: "phone", label: "Phone Call", description: "Open dialer ready to place a voice phone call" },
      { id: "sms", label: "SMS Message", description: "Send pre-formatted SMS to a recipient number" },
      { id: "event", label: "Calendar Event", description: "Add meetings directly to Google or Apple Calendar" },
      { id: "geo", label: "Map Location", description: "Open Google Maps navigation to exact coordinates" },
      { id: "crypto", label: "Crypto Wallet", description: "Bitcoin, Ethereum, or Solana wallet addresses" },
    ] as const satisfies readonly Omit<TypeOption, "icon">[],
    fgLabels: ["Black", "Teal Forest", "Navy Blue", "Crimson", "Charcoal"] as const,
    bgLabels: ["White", "Transparent", "Cream", "Soft Gray"] as const,
    qrError:
      "Could not generate QR code. Content is too long for this capacity or error correction level.",
    snack: {
      downloadedPng: "QR code PNG downloaded successfully.",
      downloadedSvg: "QR code SVG downloaded successfully.",
      clipboardUnsupported:
        "Your browser does not support copying images to clipboard. Please download PNG instead.",
      copiedImage: "QR code image copied to clipboard!",
      clipboardDenied:
        "Clipboard access was denied. Please allow clipboard permission or download PNG.",
      copyImageFailed: "Failed to copy image to clipboard. Please download PNG instead.",
      copiedPayload: "Raw payload string copied to clipboard!",
      copyTextFailed: "Failed to copy text to clipboard.",
      geoUnsupported: "Geolocation is not supported by your browser.",
      geoSuccess: "Location coordinates detected successfully.",
      geoDenied: "Location access was denied or unavailable.",
      sampleUrl: "Sample website URL loaded.",
      sampleText: "Sample text loaded.",
      sampleWifi: "Sample Wi-Fi credentials loaded.",
      sampleVcard: "Sample vCard contact data loaded.",
      sampleWhatsapp: "Sample WhatsApp message loaded.",
      sampleEmail: "Sample email draft loaded.",
      samplePhone: "Sample phone number loaded.",
      sampleSms: "Sample SMS loaded.",
      sampleEvent: "Sample calendar event loaded.",
      sampleGeo: "Sample coordinates loaded (San Francisco, CA).",
      sampleCrypto: "Sample crypto wallet loaded.",
      switchedTo: (label: string) => `Switched to ${label}.`,
    },
    sampleValues: {
      text: "Ramupod Developer Tools: 100% private, on-device utilities for developers and designers.",
      vcardNote: "Feel free to reach out via WhatsApp or email.",
      waMessage: "Hello! I would like to inquire about your product pricing and availability.",
      emailSubject: "Inquiry regarding Developer Tools",
      emailBody:
        "Hi team,\n\nI love your privacy-first developer tools. Could you share more information about upcoming features?\n\nBest regards,",
      eventTitle: "Ramupod Developer Workshop",
      eventLocation: "Convention Center & Online",
      eventDescription: "In-depth modern web architecture and developer tools.",
    },
    formAria: "Content Form",
    generateSampleTitle: "Generate sample data",
    chooseTypeTitle: "Choose QR Code Content Type",
    urlLabel: "Website URL",
    urlPlaceholder: "https://example.com/portfolio",
    urlHint: "When scanned with a camera, the link opens automatically in the browser.",
    textLabel: "Text Content",
    textCount: (len: number) => `${len} / 2,500 characters`,
    textPlaceholder: "Enter confidential notes, serial numbers, or any message you want to encode...",
    textHint: "Text is decoded and displayed directly on the device screen without an internet connection.",
    wifiSsidLabel: "Network Name (SSID)",
    wifiSsidPlaceholder: "e.g. Office_Guest_5G",
    wifiSecurityLabel: "Security Type",
    wifiSecurityOptions: [
      { value: "WPA", label: "WPA / WPA2 / WPA3 (Standard)" },
      { value: "WEP", label: "WEP (Legacy)" },
      { value: "nopass", label: "Open (No Password)" },
    ],
    wifiPasswordLabel: "Wi-Fi Password",
    wifiPasswordPlaceholder: "Network Password",
    hidePassword: "Hide password",
    showPassword: "Show password",
    wifiHiddenLabel: "Hidden Network (Hidden SSID)",
    wifiHint: "Guests point their phone camera to instantly connect without typing passwords.",
    firstName: "First Name",
    lastName: "Last Name",
    organization: "Company / Organization",
    jobTitle: "Job Title",
    mobilePhone: "Mobile Phone",
    workEmail: "Work Email",
    websitePortfolio: "Website / Portfolio",
    cityState: "City & State",
    shortNote: "Short Note",
    shortNotePlaceholder: "e.g. Available for consultation via WhatsApp or email",
    vcardHint: 'iPhone and Android cameras will display an "Add to Contacts" prompt.',
    waNumberLabel: "WhatsApp Number (with Country Code)",
    waNumberPlaceholder: "e.g. 6281234567890 (digits only, no +, dashes or spaces)",
    waNumberHint:
      "International format without leading plus or symbols. Customers do not need to save your contact first.",
    waMessageLabel: "Pre-filled Message (Optional)",
    waMessagePlaceholder: "Hello, I would like to inquire about your services...",
    emailToLabel: "Recipient Email Address",
    emailSubjectLabel: "Email Subject (Optional)",
    emailSubjectPlaceholder: "Inquiry about services",
    emailBodyLabel: "Message Body Draft (Optional)",
    emailBodyPlaceholder: "Write an email draft template here...",
    phoneLabel: "Phone Number",
    phonePlaceholder: "e.g. +1 555 123 4567",
    phoneHint: "When scanned, smartphones launch the phone dialer ready to place a call.",
    smsPhoneLabel: "Recipient Phone Number",
    smsBodyLabel: "SMS Text Message",
    smsHint: "Universal barcode and QR format supported across all mobile platforms.",
    eventTitleLabel: "Event Title",
    eventTitlePlaceholder: "Ramupod Product Launch",
    eventLocationLabel: "Event Location",
    eventLocationPlaceholder: "Convention Center / Google Meet Link",
    startDate: "Start Date",
    endDate: "End Date",
    allDayEvent: "All-Day Event",
    eventDescriptionLabel: "Event Description",
    eventDescriptionPlaceholder: "Detailed event information...",
    eventHint: 'Triggers a direct "Add to Google / Apple Calendar" option on smartphones.',
    latitude: "Latitude",
    longitude: "Longitude",
    detecting: "Detecting…",
    useCurrentLocation: "Use My Current Location",
    geoHint: "Scanning opens Google Maps or Apple Maps with turn-by-turn navigation to these coordinates.",
    coinType: "Coin Type",
    amountOptional: "Amount (Optional)",
    walletAddress: "Public Wallet Address",
    walletPlaceholder: "e.g. 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
    cryptoHint: "Prevents errors when copying long hexadecimal wallet addresses.",
    appearanceAria: "Appearance Customization",
    appearanceHeading: "QR Colors & Visual Appearance",
    fgLabel: "Dot Color (Foreground)",
    fgCustomAria: "Custom Foreground Color",
    bgLabel: "Background Color",
    bgCustomAria: "Custom Background Color",
    resolutionLabel: "Resolution Size",
    resolutionOptions: [
      { value: "256", label: "256 × 256 px (Small)" },
      { value: "512", label: "512 × 512 px (Standard)" },
      { value: "1024", label: "1024 × 1024 px (HD)" },
      { value: "2048", label: "2048 × 2048 px (Print)" },
    ],
    errorCorrectionLabel: "Error Correction",
    errorCorrectionOptions: [
      { value: "L", label: "Low · 7%" },
      { value: "M", label: "Medium · 15% (Recommended)" },
      { value: "Q", label: "Quartile · 25%" },
      { value: "H", label: "High · 30% (Damage-Resistant)" },
    ],
    marginLabel: "Margin (Quiet Zone)",
    marginOptions: [
      { value: "0", label: "0 (No Margin)" },
      { value: "1", label: "1 Module" },
      { value: "2", label: "2 Modules" },
      { value: "4", label: "4 Modules (Standard)" },
      { value: "6", label: "6 Modules (Wide)" },
    ],
    previewAria: "QR Code Preview",
    preparingPreview: "Preparing preview…",
    emptyPreview: "Fill in content on the left to generate your QR code.",
    downloadPng: "Download PNG",
    downloadSvg: "Download SVG",
    copied: "Copied!",
    copyImage: "Copy Image",
    textCopied: "Text Copied!",
    copyText: "Copy Text",
    localNote: "100% processed locally in your browser. Never sent to any server.",
    modalTitle: "Choose QR Code Content Type",
    modalSubtitle: "Select what kind of information you want to encode into this QR code.",
    closeModalTitle: "Close modal",
    closeModalAria: "Close dialog",
  },
  id: {
    toolTitle: "Generator Kode QR",
    types: [
      { id: "url", label: "Tautan URL", description: "Buka situs web, portofolio, atau tautan aplikasi" },
      { id: "text", label: "Teks Biasa", description: "Tampilkan catatan, nomor seri, atau pesan singkat" },
      { id: "wifi", label: "Jaringan Wi-Fi", description: "Terhubung ke Wi-Fi otomatis tanpa ketik kata sandi" },
      { id: "vcard", label: "Kartu Kontak (vCard)", description: "Kartu nama digital yang langsung tersimpan ke kontak" },
      { id: "whatsapp", label: "Chat WhatsApp", description: "Buka chat dengan pesan pembuka yang sudah terisi" },
      { id: "email", label: "Email (mailto)", description: "Siapkan draf email lengkap dengan subjek dan isi" },
      { id: "phone", label: "Panggilan Telepon", description: "Buka layar panggilan untuk langsung menelepon" },
      { id: "sms", label: "Pesan SMS", description: "Kirim SMS terformat ke nomor tujuan" },
      { id: "event", label: "Acara Kalender", description: "Tambahkan jadwal langsung ke Google atau Apple Calendar" },
      { id: "geo", label: "Lokasi Peta", description: "Buka navigasi Google Maps ke titik koordinat persis" },
      { id: "crypto", label: "Dompet Kripto", description: "Alamat dompet Bitcoin, Ethereum, atau Solana" },
    ] as const satisfies readonly Omit<TypeOption, "icon">[],
    fgLabels: ["Hitam", "Hijau Tua", "Biru Dongker", "Merah Marun", "Abu Arang"] as const,
    bgLabels: ["Putih", "Transparan", "Krem", "Abu Lembut"] as const,
    qrError:
      "Gagal membuat kode QR. Konten terlalu panjang untuk kapasitas atau tingkat koreksi error saat ini.",
    snack: {
      downloadedPng: "Kode QR PNG berhasil diunduh.",
      downloadedSvg: "Kode QR SVG berhasil diunduh.",
      clipboardUnsupported:
        "Browser Anda belum mendukung salin gambar ke clipboard. Silakan unduh PNG saja.",
      copiedImage: "Gambar kode QR disalin ke clipboard!",
      clipboardDenied:
        "Akses clipboard ditolak. Izinkan akses clipboard atau unduh file PNG.",
      copyImageFailed: "Gagal menyalin gambar ke clipboard. Silakan unduh PNG saja.",
      copiedPayload: "Teks payload mentah disalin ke clipboard!",
      copyTextFailed: "Gagal menyalin teks ke clipboard.",
      geoUnsupported: "Geolokasi tidak didukung oleh browser Anda.",
      geoSuccess: "Koordinat lokasi berhasil dideteksi.",
      geoDenied: "Akses lokasi ditolak atau tidak tersedia.",
      sampleUrl: "Contoh URL situs web dimuat.",
      sampleText: "Contoh teks dimuat.",
      sampleWifi: "Contoh kredensial Wi-Fi dimuat.",
      sampleVcard: "Contoh data kontak vCard dimuat.",
      sampleWhatsapp: "Contoh pesan WhatsApp dimuat.",
      sampleEmail: "Contoh draf email dimuat.",
      samplePhone: "Contoh nomor telepon dimuat.",
      sampleSms: "Contoh SMS dimuat.",
      sampleEvent: "Contoh acara kalender dimuat.",
      sampleGeo: "Contoh koordinat dimuat (San Francisco, CA).",
      sampleCrypto: "Contoh dompet kripto dimuat.",
      switchedTo: (label: string) => `Beralih ke ${label}.`,
    },
    sampleValues: {
      text: "Ramupod Developer Tools: utilitas 100% privat yang berjalan langsung di perangkat untuk developer dan desainer.",
      vcardNote: "Silakan hubungi saya lewat WhatsApp atau email.",
      waMessage: "Halo! Saya ingin menanyakan harga dan ketersediaan layanan Anda.",
      emailSubject: "Pertanyaan terkait Developer Tools",
      emailBody:
        "Halo tim,\n\nSaya suka dengan koleksi tool yang menjaga privasi ini. Boleh minta info fitur berikutnya?\n\nSalam,",
      eventTitle: "Lokakarya Developer Ramupod",
      eventLocation: "Balai Sidang & Daring",
      eventDescription: "Pendalaman arsitektur web modern dan perkakas developer.",
    },
    formAria: "Formulir Konten",
    generateSampleTitle: "Isi contoh data",
    chooseTypeTitle: "Pilih Jenis Konten Kode QR",
    urlLabel: "URL Situs Web",
    urlPlaceholder: "https://contoh.com/portofolio",
    urlHint: "Saat dipindai kamera, tautan akan otomatis terbuka di browser.",
    textLabel: "Isi Teks",
    textCount: (len: number) => `${len} / 2.500 karakter`,
    textPlaceholder: "Masukkan catatan rahasia, nomor seri, atau pesan apa pun yang ingin dikodekan...",
    textHint: "Teks didekode dan ditampilkan langsung di layar perangkat tanpa koneksi internet.",
    wifiSsidLabel: "Nama Jaringan (SSID)",
    wifiSsidPlaceholder: "mis. Tamu_Kantor_5G",
    wifiSecurityLabel: "Jenis Keamanan",
    wifiSecurityOptions: [
      { value: "WPA", label: "WPA / WPA2 / WPA3 (Standar)" },
      { value: "WEP", label: "WEP (Lama)" },
      { value: "nopass", label: "Terbuka (Tanpa Kata Sandi)" },
    ],
    wifiPasswordLabel: "Kata Sandi Wi-Fi",
    wifiPasswordPlaceholder: "Kata Sandi Jaringan",
    hidePassword: "Sembunyikan kata sandi",
    showPassword: "Tampilkan kata sandi",
    wifiHiddenLabel: "Jaringan Tersembunyi (Hidden SSID)",
    wifiHint: "Tamu cukup mengarahkan kamera ponsel untuk langsung terhubung tanpa mengetik kata sandi.",
    firstName: "Nama Depan",
    lastName: "Nama Belakang",
    organization: "Perusahaan / Organisasi",
    jobTitle: "Jabatan",
    mobilePhone: "Nomor Ponsel",
    workEmail: "Email Kantor",
    websitePortfolio: "Situs Web / Portofolio",
    cityState: "Kota & Provinsi",
    shortNote: "Catatan Singkat",
    shortNotePlaceholder: "mis. Tersedia untuk konsultasi via WhatsApp atau email",
    vcardHint: 'Kamera iPhone dan Android akan menampilkan pilihan "Tambah ke Kontak".',
    waNumberLabel: "Nomor WhatsApp (dengan Kode Negara)",
    waNumberPlaceholder: "mis. 6281234567890 (hanya angka, tanpa +, tanda hubung, atau spasi)",
    waNumberHint:
      "Format internasional tanpa tanda plus atau simbol. Pelanggan tidak perlu menyimpan nomor Anda terlebih dahulu.",
    waMessageLabel: "Pesan Pembuka Otomatis (Opsional)",
    waMessagePlaceholder: "Halo, saya ingin bertanya tentang layanan Anda...",
    emailToLabel: "Alamat Email Tujuan",
    emailSubjectLabel: "Subjek Email (Opsional)",
    emailSubjectPlaceholder: "Pertanyaan tentang layanan",
    emailBodyLabel: "Draf Isi Pesan (Opsional)",
    emailBodyPlaceholder: "Tulis templat draf email di sini...",
    phoneLabel: "Nomor Telepon",
    phonePlaceholder: "mis. +62 812 3456 7890",
    phoneHint: "Saat dipindai, ponsel langsung membuka layar panggilan untuk menelepon.",
    smsPhoneLabel: "Nomor Telepon Tujuan",
    smsBodyLabel: "Isi Pesan SMS",
    smsHint: "Format QR universal yang didukung di seluruh platform ponsel.",
    eventTitleLabel: "Judul Acara",
    eventTitlePlaceholder: "Peluncuran Produk Ramupod",
    eventLocationLabel: "Lokasi Acara",
    eventLocationPlaceholder: "Gedung Pertemuan / Tautan Google Meet",
    startDate: "Tanggal Mulai",
    endDate: "Tanggal Selesai",
    allDayEvent: "Acara Seharian",
    eventDescriptionLabel: "Deskripsi Acara",
    eventDescriptionPlaceholder: "Informasi detail acara...",
    eventHint: 'Memunculkan opsi langsung "Tambahkan ke Google / Apple Calendar" di ponsel.',
    latitude: "Lintang (Latitude)",
    longitude: "Bujur (Longitude)",
    detecting: "Mendeteksi…",
    useCurrentLocation: "Gunakan Lokasi Saya Saat Ini",
    geoHint: "Pemindaian akan membuka Google Maps atau Apple Maps dengan petunjuk arah ke koordinat ini.",
    coinType: "Jenis Koin",
    amountOptional: "Jumlah (Opsional)",
    walletAddress: "Alamat Dompet Publik",
    walletPlaceholder: "mis. 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
    cryptoHint: "Mencegah kesalahan ketik saat menyalin alamat dompet heksadesimal yang panjang.",
    appearanceAria: "Kustomisasi Tampilan",
    appearanceHeading: "Warna & Tampilan Visual QR",
    fgLabel: "Warna Titik (Depan)",
    fgCustomAria: "Warna Depan Kustom",
    bgLabel: "Warna Latar Belakang",
    bgCustomAria: "Warna Latar Kustom",
    resolutionLabel: "Ukuran Resolusi",
    resolutionOptions: [
      { value: "256", label: "256 × 256 px (Kecil)" },
      { value: "512", label: "512 × 512 px (Standar)" },
      { value: "1024", label: "1024 × 1024 px (HD)" },
      { value: "2048", label: "2048 × 2048 px (Cetak)" },
    ],
    errorCorrectionLabel: "Koreksi Error",
    errorCorrectionOptions: [
      { value: "L", label: "Rendah · 7%" },
      { value: "M", label: "Sedang · 15% (Disarankan)" },
      { value: "Q", label: "Kuartil · 25%" },
      { value: "H", label: "Tinggi · 30% (Tahan Kerusakan)" },
    ],
    marginLabel: "Margin (Zona Tenang)",
    marginOptions: [
      { value: "0", label: "0 (Tanpa Margin)" },
      { value: "1", label: "1 Modul" },
      { value: "2", label: "2 Modul" },
      { value: "4", label: "4 Modul (Standar)" },
      { value: "6", label: "6 Modul (Lebar)" },
    ],
    previewAria: "Pratinjau Kode QR",
    preparingPreview: "Menyiapkan pratinjau…",
    emptyPreview: "Isi konten di sebelah kiri untuk membuat kode QR Anda.",
    downloadPng: "Unduh PNG",
    downloadSvg: "Unduh SVG",
    copied: "Tersalin!",
    copyImage: "Salin Gambar",
    textCopied: "Teks Tersalin!",
    copyText: "Salin Teks",
    localNote: "100% diproses secara lokal di browser Anda. Tidak pernah dikirim ke server.",
    modalTitle: "Pilih Jenis Konten Kode QR",
    modalSubtitle: "Pilih jenis informasi yang ingin Anda sematkan ke dalam kode QR ini.",
    closeModalTitle: "Tutup modal",
    closeModalAria: "Tutup dialog",
  },
} as const;

export function QrCodeWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  // Active Type & Modal
  const [mode, setMode] = useState<ContentType>("url");
  const [isTypeModalOpen, setIsTypeModalOpen] = useState(false);

  // URL state
  const [url, setUrl] = useState("https://ramupod.com");

  // Plain Text state
  const [text, setText] = useState("");

  // Wi-Fi state
  const [ssid, setSsid] = useState("");
  const [wifiPassword, setWifiPassword] = useState("");
  const [security, setSecurity] = useState<"WPA" | "WEP" | "nopass">("WPA");
  const [hidden, setHidden] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // vCard state
  const [vcard, setVcard] = useState<VCardOptions>({
    firstName: "",
    lastName: "",
    organization: "",
    title: "",
    phoneCell: "",
    phoneWork: "",
    email: "",
    url: "",
    street: "",
    city: "",
    state: "",
    postalCode: "",
    country: "",
    note: "",
  });

  // WhatsApp state
  const [waPhone, setWaPhone] = useState("");
  const [waMessage, setWaMessage] = useState("");

  // Email state
  const [emailTo, setEmailTo] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");

  // Phone state
  const [phoneNumber, setPhoneNumber] = useState("");

  // SMS state
  const [smsPhone, setSmsPhone] = useState("");
  const [smsBody, setSmsBody] = useState("");

  // Event state
  const [eventData, setEventData] = useState<EventOptions>({
    title: "",
    location: "",
    description: "",
    start: "",
    end: "",
    allDay: false,
  });

  // Geo state
  const [geoLat, setGeoLat] = useState("");
  const [geoLng, setGeoLng] = useState("");
  const [geoLocating, setGeoLocating] = useState(false);

  // Crypto state
  const [cryptoCoin, setCryptoCoin] = useState<"BTC" | "ETH" | "SOL">("BTC");
  const [cryptoAddress, setCryptoAddress] = useState("");
  const [cryptoAmount, setCryptoAmount] = useState("");

  // Customization styling
  const [fgColor, setFgColor] = useState(BRAND_COLORS.ink);
  const [bgColor, setBgColor] = useState(BRAND_COLORS.surface);
  const [margin, setMargin] = useState(4);
  const [size, setSize] = useState(512);
  const [level, setLevel] = useState<"L" | "M" | "Q" | "H">("M");

  // Output states
  const [result, setResult] = useState<QrResult | null>(null);
  const [error, setError] = useState("");
  const [copiedImage, setCopiedImage] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);

  // Close modal on Escape key and prevent background scroll
  useEffect(() => {
    if (!isTypeModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsTypeModalOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isTypeModalOpen]);

  // Compute Raw Payload
  const payload = useMemo(() => {
    switch (mode) {
      case "url": {
        const trimmed = url.trim();
        if (!trimmed) return "";
        return trimmed.match(/^[a-zA-Z]+:\/\//) ? trimmed : `https://${trimmed}`;
      }
      case "text":
        return text;
      case "wifi":
        return ssid ? wifiPayload(ssid, wifiPassword, security, hidden) : "";
      case "vcard": {
        const hasAny =
          vcard.firstName ||
          vcard.lastName ||
          vcard.organization ||
          vcard.phoneCell ||
          vcard.email;
        return hasAny ? vCardPayload(vcard) : "";
      }
      case "whatsapp":
        return waPhone ? whatsappPayload(waPhone, waMessage) : "";
      case "email":
        return emailTo ? emailPayload(emailTo, emailSubject, emailBody) : "";
      case "phone":
        return phoneNumber ? phonePayload(phoneNumber) : "";
      case "sms":
        return smsPhone ? smsPayload(smsPhone, smsBody) : "";
      case "event":
        return eventData.title ? eventPayload(eventData) : "";
      case "geo":
        return geoLat && geoLng ? geoPayload(geoLat, geoLng) : "";
      case "crypto":
        return cryptoAddress ? cryptoPayload(cryptoCoin, cryptoAddress, cryptoAmount) : "";
      default:
        return "";
    }
  }, [
    mode,
    url,
    text,
    ssid,
    wifiPassword,
    security,
    hidden,
    vcard,
    waPhone,
    waMessage,
    emailTo,
    emailSubject,
    emailBody,
    phoneNumber,
    smsPhone,
    smsBody,
    eventData,
    geoLat,
    geoLng,
    cryptoCoin,
    cryptoAddress,
    cryptoAmount,
  ]);

  const cacheKey = JSON.stringify([payload, size, level, fgColor, bgColor, margin]);
  const initialKey = useRef(cacheKey);
  const current = result?.key === cacheKey ? result : null;

  // Generate QR Code with debounce
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (!payload) {
        setResult(null);
        setError("");
        return;
      }
      try {
        const qr = await import("qrcode");
        const options = {
          width: size,
          margin,
          errorCorrectionLevel: level,
          color: {
            dark: fgColor,
            light: bgColor,
          },
        };
        const [png, svg] = await Promise.all([
          qr.toDataURL(payload, options),
          qr.toString(payload, { ...options, type: "svg" }),
        ]);
        if (active) {
          setResult({ key: cacheKey, png, svg });
          setError("");
          if (cacheKey !== initialKey.current) trackToolUsed("qr-code-generator");
        }
      } catch {
        if (active) {
          setResult(null);
          setError(c.qrError);
        }
      }
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [payload, size, level, fgColor, bgColor, margin, cacheKey, c.qrError]);

  // Actions
  const handleDownloadPng = () => {
    if (!current) return;
    const a = document.createElement("a");
    a.href = current.png;
    a.download = `qrcode-${mode}.png`;
    a.click();
    trackToolUsed("qr-code-generator");
    showSnackbar(c.snack.downloadedPng);
  };

  const handleDownloadSvg = () => {
    if (!current) return;
    downloadBlob(
      new Blob([current.svg], { type: "image/svg+xml" }),
      `qrcode-${mode}.svg`
    );
    trackToolUsed("qr-code-generator");
    showSnackbar(c.snack.downloadedSvg);
  };

  const handleCopyImage = async () => {
    if (!current) return;

    if (
      typeof window === "undefined" ||
      !navigator.clipboard ||
      typeof ClipboardItem === "undefined"
    ) {
      showSnackbar(c.snack.clipboardUnsupported, "error");
      return;
    }

    try {
      const blob = dataUriToBlob(current.png);
      await navigator.clipboard.write([
        new ClipboardItem({
          "image/png": blob,
        }),
      ]);
      trackToolUsed("qr-code-generator");
      setCopiedImage(true);
      showSnackbar(c.snack.copiedImage);
      setTimeout(() => setCopiedImage(false), 2200);
    } catch (err) {
      console.error("Clipboard copy failed:", err);
      if (err instanceof Error && err.name === "NotAllowedError") {
        showSnackbar(c.snack.clipboardDenied, "error");
      } else {
        showSnackbar(c.snack.copyImageFailed, "error");
      }
    }
  };

  const handleCopyPayload = async () => {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      trackToolUsed("qr-code-generator");
      setCopiedPayload(true);
      showSnackbar(c.snack.copiedPayload);
      setTimeout(() => setCopiedPayload(false), 2200);
    } catch {
      showSnackbar(c.snack.copyTextFailed, "error");
    }
  };

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      showSnackbar(c.snack.geoUnsupported, "error");
      return;
    }
    setGeoLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLat(pos.coords.latitude.toFixed(6));
        setGeoLng(pos.coords.longitude.toFixed(6));
        setGeoLocating(false);
        showSnackbar(c.snack.geoSuccess);
      },
      () => {
        setGeoLocating(false);
        showSnackbar(c.snack.geoDenied, "error");
      },
      { timeout: 8000 }
    );
  };

  // Generate sample data for the currently active type via WandSparkles
  const handleGenerateSample = () => {
    switch (mode) {
      case "url":
        setUrl(
          url === "https://ramupod.com"
            ? "https://github.com/developer"
            : "https://ramupod.com"
        );
        showSnackbar(c.snack.sampleUrl);
        break;
      case "text":
        setText(c.sampleValues.text);
        showSnackbar(c.snack.sampleText);
        break;
      case "wifi":
        setSsid("Guest_Network_5G");
        setWifiPassword("WelcomeToRamupod2026!");
        setSecurity("WPA");
        setHidden(false);
        showSnackbar(c.snack.sampleWifi);
        break;
      case "vcard":
        setVcard({
          firstName: "John",
          lastName: "Doe",
          organization: "Ramupod Tech",
          title: "Senior Software Engineer",
          phoneCell: "+1 555 123 4567",
          phoneWork: "+1 555 987 6543",
          email: "john.doe@example.com",
          url: "ramupod.com",
          street: "123 Market Street",
          city: "San Francisco",
          state: "CA",
          postalCode: "94105",
          country: "United States",
          note: c.sampleValues.vcardNote,
        });
        showSnackbar(c.snack.sampleVcard);
        break;
      case "whatsapp":
        setWaPhone("15551234567");
        setWaMessage(c.sampleValues.waMessage);
        showSnackbar(c.snack.sampleWhatsapp);
        break;
      case "email":
        setEmailTo("hello@ramupod.com");
        setEmailSubject(c.sampleValues.emailSubject);
        setEmailBody(c.sampleValues.emailBody);
        showSnackbar(c.snack.sampleEmail);
        break;
      case "phone":
        setPhoneNumber("+1 555 123 4567");
        showSnackbar(c.snack.samplePhone);
        break;
      case "sms":
        setSmsPhone("+1 555 123 4567");
        setSmsBody("JOIN RAMUPOD 2026");
        showSnackbar(c.snack.sampleSms);
        break;
      case "event": {
        const today = new Date();
        const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
        const startStr = nextWeek.toISOString().slice(0, 10);
        const nextTwoWeeks = new Date(today.getTime() + 8 * 24 * 60 * 60 * 1000);
        const endStr = nextTwoWeeks.toISOString().slice(0, 10);
        setEventData({
          title: c.sampleValues.eventTitle,
          location: c.sampleValues.eventLocation,
          description: c.sampleValues.eventDescription,
          start: startStr,
          end: endStr,
          allDay: true,
        });
        showSnackbar(c.snack.sampleEvent);
        break;
      }
      case "geo":
        setGeoLat("37.774929");
        setGeoLng("-122.419416");
        showSnackbar(c.snack.sampleGeo);
        break;
      case "crypto":
        setCryptoCoin("BTC");
        setCryptoAddress("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa");
        setCryptoAmount("0.05");
        showSnackbar(c.snack.sampleCrypto);
        break;
    }
  };

  const activeTypeItem =
    c.types.find((t) => t.id === mode) || c.types[0];

  return (
    <div className={`workspace-page page-width utility-tool ${styles.workspace}`}>
      <ToolHeader toolSlug="qr-code-generator" title={c.toolTitle} icon={<QrCode size={24} />} />

      <div className={styles.layoutGrid}>
        {/* Left Column: Form & Settings */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Form Content per Type */}
          <section className={styles.formCard} aria-label={c.formAria}>
            {/* Form Header with title on left, and actions (WandSparkles + Type Trigger) on right */}
            <div className={styles.formHeader}>
              <div className={styles.formHeaderTitle}>
                {TYPE_ICONS[activeTypeItem.id]}
                <h3>{activeTypeItem.label}</h3>
              </div>

              <div className={styles.formHeaderActions}>
                {/* Generate Sample button (WandSparkles) */}
                <button
                  type="button"
                  className={styles.sampleBtn}
                  onClick={handleGenerateSample}
                  title={c.generateSampleTitle}
                  aria-label={c.generateSampleTitle}
                >
                  <WandSparkles size={16} />
                </button>

                {/* Content Type Trigger Button */}
                <button
                  type="button"
                  className={styles.typeTriggerBtn}
                  onClick={() => setIsTypeModalOpen(true)}
                  aria-haspopup="dialog"
                  title={c.chooseTypeTitle}
                >
                  <span className={styles.typeTriggerBadge}>
                    {TYPE_ICONS[activeTypeItem.id]}
                    <span>{activeTypeItem.label}</span>
                  </span>
                  <ChevronDown size={14} className={styles.typeTriggerChevron} />
                </button>
              </div>
            </div>

            {/* 1. URL */}
            {mode === "url" && (
              <label className="utility-field">
                {c.urlLabel}
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder={c.urlPlaceholder}
                  spellCheck={false}
                  maxLength={2048}
                />
                <span className="utility-hint">{c.urlHint}</span>
              </label>
            )}

            {/* 2. Text */}
            {mode === "text" && (
              <label className="utility-field">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>{c.textLabel}</span>
                  <span className={styles.badgeMuted}>
                    {c.textCount(text.length)}
                  </span>
                </div>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={c.textPlaceholder}
                  maxLength={3000}
                  rows={5}
                />
                <span className="utility-hint">{c.textHint}</span>
              </label>
            )}

            {/* 3. Wi-Fi */}
            {mode === "wifi" && (
              <>
                <label className="utility-field">
                  {c.wifiSsidLabel}
                  <input
                    type="text"
                    value={ssid}
                    onChange={(e) => setSsid(e.target.value)}
                    placeholder={c.wifiSsidPlaceholder}
                    maxLength={100}
                    autoComplete="off"
                  />
                </label>
                <div className="utility-columns">
                  <CustomSelect
                    layout="stacked"
                    label={c.wifiSecurityLabel}
                    value={security}
                    onChange={(val) => setSecurity(val as typeof security)}
                    options={[...c.wifiSecurityOptions]}
                  />
                  {security !== "nopass" && (
                    <label className="utility-field">
                      {c.wifiPasswordLabel}
                      <div className={styles.inputGroup}>
                        <input
                          type={showPassword ? "text" : "password"}
                          value={wifiPassword}
                          onChange={(e) => setWifiPassword(e.target.value)}
                          placeholder={c.wifiPasswordPlaceholder}
                          maxLength={128}
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          className={styles.inputAction}
                          onClick={() => setShowPassword(!showPassword)}
                          title={showPassword ? c.hidePassword : c.showPassword}
                        >
                          {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </label>
                  )}
                </div>
                <label className="utility-check">
                  <Checkbox
                    checked={hidden}
                    onChange={(e) => setHidden(e.target.checked)}
                  />
                  {c.wifiHiddenLabel}
                </label>
                <p className="utility-hint">{c.wifiHint}</p>
              </>
            )}

            {/* 4. vCard (Contacts) */}
            {mode === "vcard" && (
              <>
                <div className="utility-columns">
                  <label className="utility-field">
                    {c.firstName}
                    <input
                      type="text"
                      value={vcard.firstName || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, firstName: e.target.value })
                      }
                      placeholder="John"
                    />
                  </label>
                  <label className="utility-field">
                    {c.lastName}
                    <input
                      type="text"
                      value={vcard.lastName || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, lastName: e.target.value })
                      }
                      placeholder="Doe"
                    />
                  </label>
                </div>
                <div className="utility-columns">
                  <label className="utility-field">
                    {c.organization}
                    <input
                      type="text"
                      value={vcard.organization || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, organization: e.target.value })
                      }
                      placeholder="Ramupod Tech"
                    />
                  </label>
                  <label className="utility-field">
                    {c.jobTitle}
                    <input
                      type="text"
                      value={vcard.title || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, title: e.target.value })
                      }
                      placeholder="Senior Software Engineer"
                    />
                  </label>
                </div>
                <div className="utility-columns">
                  <label className="utility-field">
                    {c.mobilePhone}
                    <input
                      type="tel"
                      value={vcard.phoneCell || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, phoneCell: e.target.value })
                      }
                      placeholder="+1 555 123 4567"
                    />
                  </label>
                  <label className="utility-field">
                    {c.workEmail}
                    <input
                      type="email"
                      value={vcard.email || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, email: e.target.value })
                      }
                      placeholder="john.doe@example.com"
                    />
                  </label>
                </div>
                <div className="utility-columns">
                  <label className="utility-field">
                    {c.websitePortfolio}
                    <input
                      type="text"
                      value={vcard.url || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, url: e.target.value })
                      }
                      placeholder="https://ramupod.com"
                    />
                  </label>
                  <label className="utility-field">
                    {c.cityState}
                    <input
                      type="text"
                      value={vcard.city || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, city: e.target.value })
                      }
                      placeholder="San Francisco, CA"
                    />
                  </label>
                </div>
                <label className="utility-field">
                  {c.shortNote}
                  <input
                    type="text"
                    value={vcard.note || ""}
                    onChange={(e) =>
                      setVcard({ ...vcard, note: e.target.value })
                    }
                    placeholder={c.shortNotePlaceholder}
                  />
                  <span className="utility-hint">{c.vcardHint}</span>
                </label>
              </>
            )}

            {/* 5. WhatsApp */}
            {mode === "whatsapp" && (
              <>
                <label className="utility-field">
                  {c.waNumberLabel}
                  <input
                    type="tel"
                    value={waPhone}
                    onChange={(e) => setWaPhone(e.target.value)}
                    placeholder={c.waNumberPlaceholder}
                  />
                  <span className="utility-hint">{c.waNumberHint}</span>
                </label>
                <label className="utility-field">
                  {c.waMessageLabel}
                  <textarea
                    value={waMessage}
                    onChange={(e) => setWaMessage(e.target.value)}
                    placeholder={c.waMessagePlaceholder}
                    rows={3}
                  />
                </label>
              </>
            )}

            {/* 6. Email */}
            {mode === "email" && (
              <>
                <label className="utility-field">
                  {c.emailToLabel}
                  <input
                    type="email"
                    value={emailTo}
                    onChange={(e) => setEmailTo(e.target.value)}
                    placeholder="support@ramupod.com"
                  />
                </label>
                <label className="utility-field">
                  {c.emailSubjectLabel}
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder={c.emailSubjectPlaceholder}
                  />
                </label>
                <label className="utility-field">
                  {c.emailBodyLabel}
                  <textarea
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    placeholder={c.emailBodyPlaceholder}
                    rows={3}
                  />
                </label>
              </>
            )}

            {/* 7. Phone */}
            {mode === "phone" && (
              <label className="utility-field">
                {c.phoneLabel}
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder={c.phonePlaceholder}
                />
                <span className="utility-hint">{c.phoneHint}</span>
              </label>
            )}

            {/* 8. SMS */}
            {mode === "sms" && (
              <>
                <label className="utility-field">
                  {c.smsPhoneLabel}
                  <input
                    type="tel"
                    value={smsPhone}
                    onChange={(e) => setSmsPhone(e.target.value)}
                    placeholder="+15551234567"
                  />
                </label>
                <label className="utility-field">
                  {c.smsBodyLabel}
                  <textarea
                    value={smsBody}
                    onChange={(e) => setSmsBody(e.target.value)}
                    placeholder="JOIN PROMO 2026"
                    rows={3}
                  />
                  <span className="utility-hint">{c.smsHint}</span>
                </label>
              </>
            )}

            {/* 9. Event / Calendar */}
            {mode === "event" && (
              <>
                <label className="utility-field">
                  {c.eventTitleLabel}
                  <input
                    type="text"
                    value={eventData.title}
                    onChange={(e) =>
                      setEventData({ ...eventData, title: e.target.value })
                    }
                    placeholder={c.eventTitlePlaceholder}
                  />
                </label>
                <label className="utility-field">
                  {c.eventLocationLabel}
                  <input
                    type="text"
                    value={eventData.location || ""}
                    onChange={(e) =>
                      setEventData({ ...eventData, location: e.target.value })
                    }
                    placeholder={c.eventLocationPlaceholder}
                  />
                </label>
                <div className="utility-columns">
                  <DatePicker
                    label={c.startDate}
                    value={eventData.start || ""}
                    onChange={(val) =>
                      setEventData({ ...eventData, start: val })
                    }
                  />
                  <DatePicker
                    label={c.endDate}
                    value={eventData.end || ""}
                    onChange={(val) =>
                      setEventData({ ...eventData, end: val })
                    }
                  />
                </div>
                <label className="utility-check">
                  <Checkbox
                    checked={eventData.allDay || false}
                    onChange={(e) =>
                      setEventData({ ...eventData, allDay: e.target.checked })
                    }
                  />
                  {c.allDayEvent}
                </label>
                <label className="utility-field">
                  {c.eventDescriptionLabel}
                  <textarea
                    value={eventData.description || ""}
                    onChange={(e) =>
                      setEventData({ ...eventData, description: e.target.value })
                    }
                    placeholder={c.eventDescriptionPlaceholder}
                    rows={2}
                  />
                  <span className="utility-hint">{c.eventHint}</span>
                </label>
              </>
            )}

            {/* 10. Geo (Location) */}
            {mode === "geo" && (
              <>
                <div className="utility-columns">
                  <label className="utility-field">
                    {c.latitude}
                    <input
                      type="text"
                      value={geoLat}
                      onChange={(e) => setGeoLat(e.target.value)}
                      placeholder="37.7749"
                    />
                  </label>
                  <label className="utility-field">
                    {c.longitude}
                    <input
                      type="text"
                      value={geoLng}
                      onChange={(e) => setGeoLng(e.target.value)}
                      placeholder="-122.4194"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  className={styles.geoDetectBtn}
                  onClick={handleGetLocation}
                  disabled={geoLocating}
                >
                  <LocateFixed size={13} />
                  {geoLocating ? c.detecting : c.useCurrentLocation}
                </button>
                <p className="utility-hint">{c.geoHint}</p>
              </>
            )}

            {/* 11. Crypto */}
            {mode === "crypto" && (
              <>
                <div className="utility-columns">
                  <CustomSelect
                    layout="stacked"
                    label={c.coinType}
                    value={cryptoCoin}
                    onChange={(val) => setCryptoCoin(val as typeof cryptoCoin)}
                    options={[
                      { value: "BTC", label: "Bitcoin (BTC)" },
                      { value: "ETH", label: "Ethereum (ETH)" },
                      { value: "SOL", label: "Solana (SOL)" },
                    ]}
                  />
                  <label className="utility-field">
                    {c.amountOptional}
                    <NumberInput
                      value={cryptoAmount}
                      onChange={(e) => setCryptoAmount(e.target.value)}
                      placeholder="0.05"
                      step="any"
                    />
                  </label>
                </div>
                <label className="utility-field">
                  {c.walletAddress}
                  <input
                    type="text"
                    value={cryptoAddress}
                    onChange={(e) => setCryptoAddress(e.target.value)}
                    placeholder={c.walletPlaceholder}
                    spellCheck={false}
                  />
                  <span className="utility-hint">{c.cryptoHint}</span>
                </label>
              </>
            )}
          </section>

          {/* QR Code Styling & Export Customization */}
          <section className={styles.stylingCard} aria-label={c.appearanceAria}>
            <div className={styles.stylingHeader}>
              <h4>
                <Palette size={16} />
                {c.appearanceHeading}
              </h4>
            </div>

            <div className="utility-columns">
              {/* Foreground Color */}
              <div className="utility-field">
                <span>{c.fgLabel}</span>
                <div className={styles.swatchRow}>
                  {FG_SWATCH_COLORS.map((color, idx) => (
                    <button
                      key={color}
                      type="button"
                      title={c.fgLabels[idx]}
                      className={`${styles.swatchBtn} ${
                        fgColor.toLowerCase() === color.toLowerCase()
                          ? styles.swatchActive
                          : ""
                      }`}
                      style={{ backgroundColor: color }}
                      onClick={() => setFgColor(color)}
                    />
                  ))}
                  <div className={styles.colorPickerWrap}>
                    <input
                      type="color"
                      aria-label={c.fgCustomAria}
                      className={styles.colorInput}
                      value={fgColor.length === 7 ? fgColor : BRAND_COLORS.ink}
                      onChange={(e) => setFgColor(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Background Color */}
              <div className="utility-field">
                <span>{c.bgLabel}</span>
                <div className={styles.swatchRow}>
                  {BG_SWATCH_COLORS.map((color, idx) => {
                    const isTransparent = color === "#00000000";
                    return (
                      <button
                        key={color}
                        type="button"
                        title={c.bgLabels[idx]}
                        className={`${styles.swatchBtn} ${
                          bgColor === color ? styles.swatchActive : ""
                        }`}
                        style={{
                          backgroundColor: isTransparent ? BRAND_COLORS.surface : color,
                          backgroundImage: isTransparent
                            ? "linear-gradient(45deg, #bcbcbc 25%, transparent 25%), linear-gradient(-45deg, #bcbcbc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #bcbcbc 75%), linear-gradient(-45deg, transparent 75%, #bcbcbc 75%)"
                            : "none",
                          backgroundSize: "8px 8px",
                        }}
                        onClick={() => setBgColor(color)}
                      />
                    );
                  })}
                  <div className={styles.colorPickerWrap}>
                    <input
                      type="color"
                      aria-label={c.bgCustomAria}
                      className={styles.colorInput}
                      value={bgColor.length === 7 ? bgColor : BRAND_COLORS.surface}
                      onChange={(e) => setBgColor(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="utility-columns">
              <CustomSelect
                layout="stacked"
                label={c.resolutionLabel}
                value={String(size)}
                onChange={(val) => setSize(Number(val))}
                options={[...c.resolutionOptions]}
              />

              <CustomSelect
                layout="stacked"
                label={c.errorCorrectionLabel}
                value={level}
                onChange={(val) => setLevel(val as typeof level)}
                options={[...c.errorCorrectionOptions]}
              />
            </div>

            <CustomSelect
              layout="stacked"
              label={c.marginLabel}
              value={String(margin)}
              onChange={(val) => setMargin(Number(val))}
              options={[...c.marginOptions]}
            />
          </section>
        </div>

        {/* Right Column: Sticky Preview & Actions */}
        <div className={styles.previewCol}>
          <section className={styles.previewCard} aria-label={c.previewAria}>
            <div
              className={`${styles.qrContainer} ${
                bgColor === "#00000000" ? styles.transparentBg : ""
              }`}
            >
              {current ? (
                <img
                  src={current.png}
                  alt={c.previewAria}
                  className={styles.qrImage}
                />
              ) : (
                <div className={styles.emptyState}>
                  <QrCode size={48} strokeWidth={1.2} />
                  <p>
                    {payload
                      ? error || c.preparingPreview
                      : c.emptyPreview}
                  </p>
                </div>
              )}
            </div>

            {/* Main Action Buttons */}
            <div className={styles.previewActions}>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}
                disabled={!current}
                onClick={handleDownloadPng}
              >
                <Download size={14} />
                {c.downloadPng}
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.actionBtnSecondary}`}
                disabled={!current}
                onClick={handleDownloadSvg}
              >
                <Download size={14} />
                {c.downloadSvg}
              </button>
            </div>

            {/* Sub Action Buttons */}
            <div className={styles.previewSubActions}>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.actionBtnSecondary}`}
                disabled={!current}
                onClick={handleCopyImage}
              >
                {copiedImage ? <Check size={14} /> : <Copy size={14} />}
                {copiedImage ? c.copied : c.copyImage}
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.actionBtnSecondary}`}
                disabled={!payload}
                onClick={handleCopyPayload}
              >
                {copiedPayload ? <Check size={14} /> : <Copy size={14} />}
                {copiedPayload ? c.textCopied : c.copyText}
              </button>
            </div>

            <p className="utility-hint">{c.localNote}</p>
          </section>
        </div>
      </div>

      {/* Content Type Modal Dialog */}
      {isTypeModalOpen && (
        <div
          className={styles.modalBackdrop}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsTypeModalOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="type-modal-title"
        >
          <div className={styles.modalContainer}>
            <div className={styles.modalHeader}>
              <div className={styles.modalHeaderTitle}>
                <h3 id="type-modal-title">{c.modalTitle}</h3>
                <p>{c.modalSubtitle}</p>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => setIsTypeModalOpen(false)}
                title={c.closeModalTitle}
                aria-label={c.closeModalAria}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody}>
              {c.types.map((item) => {
                const isSelected = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`${styles.modalTypeCard} ${
                      isSelected ? styles.modalTypeCardActive : ""
                    }`}
                    onClick={() => {
                      setMode(item.id);
                      setIsTypeModalOpen(false);
                      showSnackbar(c.snack.switchedTo(item.label));
                    }}
                  >
                    <div className={styles.modalTypeIcon}>{TYPE_ICONS[item.id]}</div>
                    <div className={styles.modalTypeInfo}>
                      <h4 className={styles.modalTypeLabel}>{item.label}</h4>
                      <p className={styles.modalTypeDesc}>{item.description}</p>
                    </div>
                    {isSelected && (
                      <Check size={18} className={styles.modalTypeCheck} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
