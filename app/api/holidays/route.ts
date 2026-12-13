import { bundledHolidayProvider } from "@/lib/holidays/providers/bundled";
import { createHolidayService } from "@/lib/holidays/service";
import { HolidayDataError } from "@/lib/holidays/types";

const service = createHolidayService(bundledHolidayProvider, { staleFor: 0 });
const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const countryCode = params.get("country");
  const subdivisionCode = params.get("subdivision") ?? undefined;
  const year = params.get("year");
  if (
    (!countryCode && (year !== null || subdivisionCode !== undefined)) ||
    (countryCode !== null && !/^[A-Z]{2}$/.test(countryCode)) ||
    (year !== null && !/^\d{4}$/.test(year)) ||
    (subdivisionCode !== undefined &&
      (year === null || !/^[A-Z]{2}(?:-[A-Z0-9]{1,12}){1,2}$/.test(subdivisionCode)))
  ) {
    return Response.json({ error: "invalid-query" }, { status: 400, headers });
  }

  try {
    if (!countryCode)
      return Response.json((await service.getSupportedCountries()).data, { headers });
    if (year === null)
      return Response.json((await service.getSubdivisions(countryCode)).data, {
        headers,
      });
    return Response.json(
      (await service.getHolidays({ countryCode, subdivisionCode, year: Number(year) }))
        .data,
      { headers }
    );
  } catch (cause) {
    const error =
      cause instanceof HolidayDataError ? cause : new HolidayDataError("unavailable");
    const status =
      error.code === "incomplete" ? 502 : error.code === "unavailable" ? 503 : 404;
    return Response.json({ error: error.code, year: error.year }, { status, headers });
  }
}
