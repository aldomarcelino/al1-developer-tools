import type { Holiday, HolidayYear } from "../types.ts";

type Rows = ReadonlyArray<readonly [name: string, dates: string]>;
type Decree = { url: string; publicDays: Rows; collectiveLeave: Rows };

const decrees: Record<number, Decree> = {
  2025: {
    url: "https://www.kemenkopmk.go.id/pemerintah-tetapkan-cuti-bersama-18-agustus-2025-untuk-peringatan-hut-ke-80-ri",
    publicDays: [
      ["Tahun Baru Masehi", "01-01"],
      ["Isra Mikraj", "01-27"],
      ["Tahun Baru Imlek", "01-29"],
      ["Hari Suci Nyepi", "03-29"],
      ["Idulfitri", "03-31 04-01"],
      ["Jumat Agung", "04-18"],
      ["Paskah", "04-20"],
      ["Hari Buruh", "05-01"],
      ["Waisak", "05-12"],
      ["Kenaikan Yesus Kristus", "05-29"],
      ["Hari Lahir Pancasila", "06-01"],
      ["Iduladha", "06-06"],
      ["Tahun Baru Islam", "06-27"],
      ["Hari Kemerdekaan", "08-17"],
      ["Maulid Nabi", "09-05"],
      ["Natal", "12-25"],
    ],
    collectiveLeave: [
      ["Tahun Baru Imlek", "01-28"],
      ["Hari Suci Nyepi", "03-28"],
      ["Idulfitri", "04-02 04-03 04-04 04-07"],
      ["Waisak", "05-13"],
      ["Kenaikan Yesus Kristus", "05-30"],
      ["Iduladha", "06-09"],
      ["Hari Kemerdekaan", "08-18"],
      ["Natal", "12-26"],
    ],
  },
  2026: {
    url: "https://jdih.menpan.go.id/dokumen-hukum/keputusan-bersama-menteri-agama-menteri-ketenagakerjaan-dan-menteri-pendayagunaan-aparatur-negara-2045",
    publicDays: [
      ["Tahun Baru Masehi", "01-01"],
      ["Isra Mikraj", "01-16"],
      ["Tahun Baru Imlek", "02-17"],
      ["Hari Suci Nyepi", "03-19"],
      ["Idulfitri", "03-21 03-22"],
      ["Jumat Agung", "04-03"],
      ["Paskah", "04-05"],
      ["Hari Buruh", "05-01"],
      ["Kenaikan Yesus Kristus", "05-14"],
      ["Iduladha", "05-27"],
      ["Waisak", "05-31"],
      ["Hari Lahir Pancasila", "06-01"],
      ["Tahun Baru Islam", "06-16"],
      ["Hari Kemerdekaan", "08-17"],
      ["Maulid Nabi", "08-25"],
      ["Natal", "12-25"],
    ],
    collectiveLeave: [
      ["Tahun Baru Imlek", "02-16"],
      ["Hari Suci Nyepi", "03-18"],
      ["Idulfitri", "03-20 03-23 03-24"],
      ["Kenaikan Yesus Kristus", "05-15"],
      ["Iduladha", "05-28"],
      ["Natal", "12-24"],
    ],
  },
  2027: {
    url: "https://data-jdih.menpan.go.id/dokumen/2026skb002.pdf",
    publicDays: [
      ["Tahun Baru Masehi", "01-01"],
      ["Isra Mikraj", "01-05 12-26"],
      ["Tahun Baru Imlek", "02-06"],
      ["Hari Suci Nyepi", "03-08"],
      ["Idulfitri", "03-10 03-11"],
      ["Jumat Agung", "03-26"],
      ["Paskah", "03-28"],
      ["Hari Buruh", "05-01"],
      ["Kenaikan Yesus Kristus", "05-06"],
      ["Iduladha", "05-17"],
      ["Waisak", "05-20"],
      ["Hari Lahir Pancasila", "06-01"],
      ["Tahun Baru Islam", "06-06"],
      ["Maulid Nabi", "08-15"],
      ["Hari Kemerdekaan", "08-17"],
      ["Natal", "12-25"],
    ],
    collectiveLeave: [
      ["Tahun Baru Imlek", "02-05"],
      ["Idulfitri", "03-09 03-12 03-15"],
      ["Jumat Agung", "03-25"],
      ["Iduladha", "05-18"],
      ["Waisak", "05-19"],
      ["Natal", "12-24"],
    ],
  },
};

export const indonesiaYears = Object.keys(decrees).map(Number);

export function indonesiaHolidays(year: number): HolidayYear | undefined {
  const decree = decrees[year];
  if (!decree) return;
  const normalize = (rows: Rows, type: "public" | "collective-leave"): Holiday[] =>
    rows.flatMap(([name, dates]) =>
      dates.split(" ").map((monthDay) => {
        const date = `${year}-${monthDay}`;
        return {
          id: `ID:${type}:${date}:${name}`,
          date,
          name,
          type,
          countryCode: "ID",
          nationwide: true,
          source: decree.url,
        };
      })
    );
  return {
    holidays: [
      ...normalize(decree.publicDays, "public"),
      ...normalize(decree.collectiveLeave, "collective-leave"),
    ].sort((a, b) => a.date.localeCompare(b.date)),
    source: { name: `SKB 3 Menteri ${year}`, url: decree.url, kind: "official" },
  };
}
