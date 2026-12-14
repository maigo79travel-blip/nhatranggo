import type { Locale } from "@/lib/locale";

const intlLocaleBySiteLocale: Record<Locale, string> = {
  vi: "vi-VN",
  en: "en-US",
  ru: "ru-RU",
  ko: "ko-KR",
  zh: "zh-CN",
};

export function intlLocaleFor(locale: Locale = "vi"): string {
  return intlLocaleBySiteLocale[locale];
}

export function formatMoney(value: number, locale: Locale = "vi"): string {
  const formatted = new Intl.NumberFormat(intlLocaleFor(locale)).format(value);
  return locale === "vi" ? `${formatted}đ` : `${formatted} VND`;
}

export function formatCalendarDate(
  value: string,
  locale: Locale = "vi",
): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat(intlLocaleFor(locale), {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}
