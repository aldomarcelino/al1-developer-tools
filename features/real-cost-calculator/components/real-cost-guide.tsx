"use client";

import React from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    ariaLabel: "Real Cost Guide and FAQ",
    title: "Understanding Real Ownership Cost & FAQ",
    q1Title: "What is the real cost of a purchase?",
    q1Body:
      "The real cost goes beyond the sticker price to include accessories, maintenance, energy, consumables, subscriptions, and financing fees, minus any estimated resale recovery at the end of ownership.",
    q2Title: "How to calculate cost per use",
    q2Body:
      "Divide your Net Ownership Cost by the total number of times you expect to use the item. A higher-priced item that lasts longer or gets used daily can have a lower cost per use than a cheaper alternative.",
    q3Title: "How to compare cash vs installment payments",
    q3Prefix:
      "Always compare total cash outlay against the sum of down payment, all monthly installments, and admin or insurance fees. Even a 0% interest plan can cost more if upfront admin fees apply. For quick discount checks, try our ",
    q3Link: "Percentage Calculator",
    q3Suffix: ".",
    q4Title: "How to calculate a break-even point",
    q4Body:
      "For linear choices (such as a coffee machine vs coffee shop), divide the difference in upfront cost by the per-use savings. Use the Break-Even Calculator above to see the exact crossover point.",
    q5Title: "Why a cheaper price does not always mean lower lifetime cost",
    q5Prefix:
      "Frequent replacements, higher electricity or ink consumption, or lower resale value can make a budget item cost more per month over 3 to 5 years. Convert energy or distance units easily with our ",
    q5Link: "Unit Converter",
    q5Suffix: ".",
    q6Title: "How are my financial inputs stored?",
    q6Prefix:
      "All calculations run locally in your browser. Your scenarios are saved to local storage, while personal income inputs are excluded from saving unless you explicitly opt in. Keep purchase notes in ",
    q6NotesLink: "Notes",
    q6Middle: " or create formal quotes in ",
    q6InvoiceLink: "Invoice Generator",
    q6Suffix: ".",
  },
  id: {
    ariaLabel: "Panduan Biaya Nyata dan FAQ",
    title: "Memahami Biaya Kepemilikan Nyata & FAQ",
    q1Title: "Apa itu biaya nyata dari sebuah pembelian?",
    q1Body:
      "Biaya nyata bukan sekadar harga di label, melainkan mencakup aksesori, perawatan, energi, bahan habis pakai, langganan, dan biaya pembiayaan, dikurangi perkiraan nilai jual kembali di akhir masa pakai.",
    q2Title: "Bagaimana cara menghitung biaya per pemakaian?",
    q2Body:
      "Bagi Biaya Kepemilikan Bersih dengan total perkiraan jumlah pemakaian barang tersebut. Barang yang lebih mahal tetapi lebih awet atau dipakai setiap hari bisa memiliki biaya per pemakaian yang lebih rendah dibanding alternatif yang lebih murah.",
    q3Title: "Bagaimana cara membandingkan pembayaran tunai vs cicilan?",
    q3Prefix:
      "Selalu bandingkan total pengeluaran tunai dengan jumlah uang muka, seluruh cicilan bulanan, serta biaya admin atau asuransi. Cicilan bunga 0% pun bisa terasa lebih mahal jika ada biaya admin di awal. Untuk mengecek diskon dengan cepat, coba ",
    q3Link: "Kalkulator Persentase",
    q3Suffix: " kami.",
    q4Title: "Bagaimana cara menghitung titik impas (break-even)?",
    q4Body:
      "Untuk pilihan linear (seperti mesin kopi vs beli di kedai kopi), bagi selisih biaya awal dengan penghematan per pemakaian. Gunakan Kalkulator Titik Impas di atas untuk melihat titik temu pastinya.",
    q5Title: "Mengapa harga lebih murah tidak selalu berarti biaya jangka panjang lebih rendah?",
    q5Prefix:
      "Penggantian yang lebih sering, konsumsi listrik atau tinta yang lebih boros, atau nilai jual kembali yang rendah dapat membuat barang murah justru lebih mahal per bulannya dalam 3 hingga 5 tahun. Konversi satuan energi atau jarak dengan mudah menggunakan ",
    q5Link: "Konverter Satuan",
    q5Suffix: " kami.",
    q6Title: "Bagaimana data keuangan saya disimpan?",
    q6Prefix:
      "Semua perhitungan dijalankan secara lokal di browser Anda. Skenario Anda disimpan di penyimpanan lokal, sementara data penghasilan pribadi tidak disimpan kecuali Anda mengizinkannya. Simpan catatan pembelian di ",
    q6NotesLink: "Catatan",
    q6Middle: " atau buat penawaran resmi di ",
    q6InvoiceLink: "Pembuat Faktur",
    q6Suffix: ".",
  },
} as const;

export function RealCostGuide() {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];

  return (
    <section className={styles.panel} aria-label={copy.ariaLabel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geoSquare} aria-hidden="true" />
          {copy.title}
        </h2>
      </div>

      <div className={styles.faqGrid}>
        <article className={styles.faqCard}>
          <h3>{copy.q1Title}</h3>
          <p>{copy.q1Body}</p>
        </article>

        <article className={styles.faqCard}>
          <h3>{copy.q2Title}</h3>
          <p>{copy.q2Body}</p>
        </article>

        <article className={styles.faqCard}>
          <h3>{copy.q3Title}</h3>
          <p>
            {copy.q3Prefix}
            <Link href="/tools/percentage-calculator">{copy.q3Link}</Link>
            {copy.q3Suffix}
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{copy.q4Title}</h3>
          <p>{copy.q4Body}</p>
        </article>

        <article className={styles.faqCard}>
          <h3>{copy.q5Title}</h3>
          <p>
            {copy.q5Prefix}
            <Link href="/tools/unit-converter">{copy.q5Link}</Link>
            {copy.q5Suffix}
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{copy.q6Title}</h3>
          <p>
            {copy.q6Prefix}
            <Link href="/tools/notes">{copy.q6NotesLink}</Link>
            {copy.q6Middle}
            <Link href="/tools/invoice-generator">{copy.q6InvoiceLink}</Link>
            {copy.q6Suffix}
          </p>
        </article>
      </div>
    </section>
  );
}
