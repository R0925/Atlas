"use client";

import type DateObject from "react-date-object";
import DatePicker from "react-multi-date-picker";
import gregorian from "react-date-object/calendars/gregorian";
import persian from "react-date-object/calendars/persian";
import gregorianEn from "react-date-object/locales/gregorian_en";
import persianFa from "react-date-object/locales/persian_fa";
import { CalendarDays, X } from "lucide-react";
import { calendarDateToIso, isoToCalendarDate } from "@/lib/calendar";
import { cx } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";

interface AtlasDatePickerProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  invalid?: boolean;
  placeholder?: string;
}

const inputClass =
  "h-11 w-full rounded-xl border border-line bg-white/75 px-3.5 pe-16 text-[13.5px] font-medium text-ink placeholder:text-muted/50 transition-colors focus:border-forest/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/10";

/** Localized date picker: Gregorian in LTR (English), Jalali/Persian in RTL (Persian). */
export function AtlasDatePicker({ id, value, onChange, min, max, invalid, placeholder }: AtlasDatePickerProps) {
  const { dir, t } = useI18n();
  const jalali = dir === "rtl";

  return (
    <div className="relative">
      <DatePicker
        id={id}
        value={isoToCalendarDate(value, jalali) ?? ""}
        onChange={(date) => onChange(calendarDateToIso(date as DateObject | null))}
        calendar={jalali ? persian : gregorian}
        locale={jalali ? persianFa : gregorianEn}
        format="YYYY/MM/DD"
        minDate={isoToCalendarDate(min, jalali)}
        maxDate={isoToCalendarDate(max, jalali)}
        placeholder={placeholder}
        editable={false}
        onOpenPickNewDate={false}
        calendarPosition={jalali ? "bottom-end" : "bottom-start"}
        portal
        zIndex={2500}
        arrow={false}
        className="atlas-datepicker"
        containerClassName="atlas-datepicker-container w-full"
        inputClass={cx(inputClass, invalid && "border-coral/60")}
        inputMode="none"
      />
      <CalendarDays
        className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/65"
        strokeWidth={2.1}
        aria-hidden="true"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={t("trip.modal.clearDate")}
          className="absolute end-9 top-1/2 z-10 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
        >
          <X className="h-3.5 w-3.5" strokeWidth={2.5} />
        </button>
      ) : null}
    </div>
  );
}
