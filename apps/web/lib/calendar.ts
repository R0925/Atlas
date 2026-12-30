import DateObject from "react-date-object";
import gregorian from "react-date-object/calendars/gregorian";
import persian from "react-date-object/calendars/persian";
import gregorianEn from "react-date-object/locales/gregorian_en";
import persianFa from "react-date-object/locales/persian_fa";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Converts a stored ISO calendar date (YYYY-MM-DD) into a DateObject for the picker.
 * Jalali/RTL mode displays the same civil day in the Persian calendar.
 */
export function isoToCalendarDate(iso: string | undefined, jalali: boolean): DateObject | undefined {
  if (!iso) return undefined;
  const match = ISO_DATE.exec(iso);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return undefined;
  const gregorianDate = new DateObject({
    year,
    month,
    day,
    calendar: gregorian,
    locale: gregorianEn,
  });
  if (!gregorianDate.isValid) return undefined;
  return jalali ? new DateObject(gregorianDate).convert(persian, persianFa) : gregorianDate;
}

/** Converts the picker's selected DateObject back to a stored ISO calendar date. */
export function calendarDateToIso(date: DateObject | null | undefined): string {
  if (!date || !date.isValid) return "";
  return new DateObject(date).convert(gregorian, gregorianEn).format("YYYY-MM-DD");
}
