const measurementId = process.env.GA_MEASUREMENT_ID?.trim();

export const analyticsMeasurementId =
  process.env.NODE_ENV === "production" &&
  process.env.INDEX_SITE === "true" &&
  measurementId &&
  /^G-[A-Z0-9]+$/.test(measurementId)
    ? measurementId
    : undefined;
