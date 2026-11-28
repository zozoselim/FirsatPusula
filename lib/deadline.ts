const months = [
  "ocak", "şubat", "mart", "nisan", "mayıs", "haziran",
  "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık",
];

export function calendarDate(value: string, quote: string): string | null {
  // The first slice compares complete calendar dates. Timing qualifiers require review.
  if (/\b\d{1,2}[:.]\d{2}\b(?![.\d/-])|\b(?:saat|ts[i̇]|utc|gmt|itibarıyla|dahil|hariç)\b/iu.test(quote)) return null;

  const text = value.trim().toLocaleLowerCase("tr-TR");
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const numeric = /^(\d{1,2})([./])(\d{1,2})\2(\d{4})$/.exec(text);
  const named = /^(\d{1,2}) ([\p{L}]+) (\d{4})$/u.exec(text);
  const [year, month, day] = iso ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : numeric ? [Number(numeric[4]), Number(numeric[3]), Number(numeric[1])]
    : named ? [Number(named[3]), months.indexOf(named[2]) + 1, Number(named[1])]
    : [0, 0, 0];
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date.toISOString().slice(0, 10)
    : null;
}

export function deadlineCalendarDay(value: string) {
  const day = value.split(" · ")[0].replace(/^(\d{4}-\d{2}-\d{2})[ T]\d{2}:\d{2}.*$/, "$1");
  return calendarDate(day, day);
}

const istanbulDay = new Intl.DateTimeFormat("sv-SE", {
  year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Europe/Istanbul",
});

export function isPastCalendarDay(day: string, now = new Date()) {
  return day < istanbulDay.format(now);
}
