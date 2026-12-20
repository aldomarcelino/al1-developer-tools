import { formatCurrency, type CurrencyCode } from "../../../lib/format/currency.ts";
import type { JobOffer, OfferMetrics } from "./types.ts";

export interface SmartInsight {
  id: string;
  tone: "success" | "info" | "warning";
  text: string;
}

export function generateSmartInsights(
  offers: JobOffer[],
  metrics: OfferMetrics[],
  comparisonCurrency: CurrencyCode,
  locale: "en" | "id"
): SmartInsight[] {
  if (offers.length < 2 || metrics.length < 2) return [];
  const insights: SmartInsight[] = [];
  const fmt = (val: number) => formatCurrency(Math.round(val), comparisonCurrency);

  const byGross = [...metrics].sort(
    (a, b) => b.annualExpectedCash - a.annualExpectedCash
  );
  const byReal = [...metrics].sort((a, b) => b.realMonthlyIncome - a.realMonthlyIncome);
  const topGrossOffer = offers.find((o) => o.id === byGross[0].offerId);
  const topRealOffer = offers.find((o) => o.id === byReal[0].offerId);

  // 1. Higher gross vs higher real income
  if (
    topGrossOffer &&
    topRealOffer &&
    topGrossOffer.id !== topRealOffer.id &&
    byReal[0].realMonthlyIncome > byGross[0].realMonthlyIncome
  ) {
    const diff = byReal[0].realMonthlyIncome - byGross[0].realMonthlyIncome;
    insights.push({
      id: "gross-vs-real",
      tone: "success",
      text:
        locale === "id"
          ? `${topRealOffer.companyName} memiliki gaji kotor lebih rendah, tetapi menghasilkan pendapatan riil ${fmt(diff)}/bulan lebih tinggi setelah potongan dan biaya kerja.`
          : `${topRealOffer.companyName} has a lower headline salary, yet leaves ${fmt(diff)}/month more in real income after deductions and work expenses.`,
    });
  }

  // 2. Commute hours saved
  const byCommute = [...metrics].sort(
    (a, b) => a.annualCommutingHours - b.annualCommutingHours
  );
  const leastCommute = offers.find((o) => o.id === byCommute[0].offerId);
  const mostCommute = offers.find(
    (o) => o.id === byCommute[byCommute.length - 1].offerId
  );
  const commuteDiff =
    byCommute[byCommute.length - 1].annualCommutingHours -
    byCommute[0].annualCommutingHours;
  if (leastCommute && mostCommute && commuteDiff >= 24) {
    insights.push({
      id: "commute-saved",
      tone: "info",
      text:
        locale === "id"
          ? `Memilih ${leastCommute.companyName} dibandingkan ${mostCommute.companyName} menghemat sekitar ${Math.round(commuteDiff)} jam perjalanan per tahun (~${Math.round(commuteDiff / 24)} hari penuh).`
          : `Choosing ${leastCommute.companyName} over ${mostCommute.companyName} saves roughly ${Math.round(commuteDiff)} commuting hours per year (~${Math.round(commuteDiff / 24)} full days).`,
    });
  }

  // 3. Highest effective hourly income
  const validHourly = metrics.filter((m) => m.effectiveHourlyIncome !== null);
  if (validHourly.length >= 2) {
    const sortedHourly = [...validHourly].sort(
      (a, b) => (b.effectiveHourlyIncome ?? 0) - (a.effectiveHourlyIncome ?? 0)
    );
    const bestHourlyOffer = offers.find((o) => o.id === sortedHourly[0].offerId);
    if (bestHourlyOffer && sortedHourly[0].effectiveHourlyIncome !== null) {
      insights.push({
        id: "best-hourly",
        tone: "info",
        text:
          locale === "id"
            ? `${bestHourlyOffer.companyName} memiliki pendapatan efektif per jam tertinggi sebesar ${fmt(sortedHourly[0].effectiveHourlyIncome)}/jam.`
            : `${bestHourlyOffer.companyName} delivers the highest time-adjusted hourly income at ${fmt(sortedHourly[0].effectiveHourlyIncome)}/hr.`,
      });
    }
  }

  // 4. Variable compensation reliance
  for (let i = 0; i < offers.length; i++) {
    const m = metrics[i];
    if (
      m.annualExpectedCash > 0 &&
      m.annualVariableExpected / m.annualExpectedCash >= 0.2
    ) {
      const pct = Math.round((m.annualVariableExpected / m.annualExpectedCash) * 100);
      insights.push({
        id: `variable-${offers[i].id}`,
        tone: "warning",
        text:
          locale === "id"
            ? `Sekitar ${pct}% dari ekspektasi kompensasi ${offers[i].companyName} berasal dari komponen variabel yang tidak dijamin.`
            : `About ${pct}% of ${offers[i].companyName}'s expected cash relies on variable compensation rather than guaranteed base pay.`,
      });
    }
  }

  // 5. One-time switching costs / bonuses
  for (let i = 0; i < offers.length; i++) {
    const m = metrics[i];
    if (m.netOneTimeComp > 0 || m.netSwitchingCosts > 0) {
      insights.push({
        id: `first-year-${offers[i].id}`,
        tone: "info",
        text:
          locale === "id"
            ? `Komponen satu kali memengaruhi pendapatan riil tahun pertama ${offers[i].companyName} (${fmt(m.firstYearRealIncome)}), namun tidak berulang di tahun berikutnya.`
            : `One-time items shift ${offers[i].companyName}'s first-year real income to ${fmt(m.firstYearRealIncome)} without changing recurring annual pay.`,
      });
    }
  }

  // 6. Priority alignment
  const scored = metrics.filter((m) => m.weightedScore !== null);
  if (scored.length >= 2) {
    const bestPriority = [...scored].sort(
      (a, b) => (b.weightedScore ?? 0) - (a.weightedScore ?? 0)
    )[0];
    const bestOffer = offers.find((o) => o.id === bestPriority.offerId);
    if (bestOffer && bestPriority.weightedScore !== null) {
      insights.push({
        id: "priority-match",
        tone: "success",
        text:
          locale === "id"
            ? `${bestOffer.companyName} paling selaras dengan bobot prioritas Anda (skor ${bestPriority.weightedScore.toFixed(1)}/100, kelengkapan data ${bestPriority.scoreCompletenessPct}%).`
            : `${bestOffer.companyName} aligns best with your selected priorities (${bestPriority.weightedScore.toFixed(1)}/100, ${bestPriority.scoreCompletenessPct}% data completeness).`,
      });
    }
  }

  return insights;
}
