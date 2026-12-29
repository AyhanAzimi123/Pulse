import { CurrencyDisplayUnit } from './types';

export const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export interface JalaliDate {
  year: number;
  month: number;
  day: number;
}

const PERSIAN_DIGIT_MAP: Record<string, string> = {
  '0': '۰',
  '1': '۱',
  '2': '۲',
  '3': '۳',
  '4': '۴',
  '5': '۵',
  '6': '۶',
  '7': '۷',
  '8': '۸',
  '9': '۹',
  ',': '،',
};

export function toPersianDigits(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    out += PERSIAN_DIGIT_MAP[ch] ?? ch;
  }
  return out;
}

export function normalizeDigits(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    switch (ch) {
      case '۰':
      case '٠':
        out += '0';
        break;
      case '۱':
      case '١':
        out += '1';
        break;
      case '۲':
      case '٢':
        out += '2';
        break;
      case '۳':
      case '٣':
        out += '3';
        break;
      case '۴':
      case '٤':
        out += '4';
        break;
      case '۵':
      case '٥':
        out += '5';
        break;
      case '۶':
      case '٦':
        out += '6';
        break;
      case '۷':
      case '٧':
        out += '7';
        break;
      case '۸':
      case '٨':
        out += '8';
        break;
      case '۹':
      case '٩':
        out += '9';
        break;
      case 'ي':
        out += 'ی';
        break;
      case 'ك':
        out += 'ک';
        break;
      case '٬':
        out += ',';
        break;
      default:
        out += ch;
    }
  }
  return out.trim();
}

export function formatPersianNumber(value: number): string {
  const rounded = Math.trunc(value);
  const grouped = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sign = rounded < 0 ? '−' : '';
  return `${sign}${toPersianDigits(grouped)}`;
}

export function formatMoney(
  amountRial: number,
  unit: CurrencyDisplayUnit,
  includeUnit = true,
): string {
  const displayValue = unit === 'TOMAN' ? Math.trunc(amountRial / 10) : Math.trunc(amountRial);
  const formatted = formatPersianNumber(displayValue);
  if (!includeUnit) return formatted;
  return `${formatted} ${unit === 'TOMAN' ? 'تومان' : 'ریال'}`;
}

export function formatMoneyParts(
  amountRial: number,
  unit: CurrencyDisplayUnit,
): { number: string; unitLabel: string } {
  const displayValue = unit === 'TOMAN' ? Math.trunc(amountRial / 10) : Math.trunc(amountRial);
  return {
    number: formatPersianNumber(displayValue),
    unitLabel: unit === 'TOMAN' ? 'تومان' : 'ریال',
  };
}

export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDate {
  const gDayMonth = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    gDayMonth[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let jm: number;
  let jd: number;
  if (days < 186) {
    jm = 1 + Math.floor(days / 31);
    jd = 1 + (days % 31);
  } else {
    jm = 7 + Math.floor((days - 186) / 30);
    jd = 1 + ((days - 186) % 30);
  }
  return { year: jy, month: jm, day: jd };
}

export function timestampToJalali(timestampMillis: number): JalaliDate {
  const date = new Date(timestampMillis);
  return gregorianToJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function isSameJalaliDate(a: JalaliDate, b: JalaliDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

export function formatJalaliMonthLabel(year: number, month: number): string {
  return `${JALALI_MONTH_NAMES[month - 1]} ${toPersianDigits(String(year))}`;
}

export function formatJalaliDayMonth(date: JalaliDate): string {
  return `${toPersianDigits(String(date.day))} ${JALALI_MONTH_NAMES[date.month - 1]}`;
}

export function formatJalaliFull(date: JalaliDate): string {
  return `${toPersianDigits(String(date.day))} ${JALALI_MONTH_NAMES[date.month - 1]} ${toPersianDigits(String(date.year))}`;
}

export function formatTimePersian(timestampMillis: number): string {
  const date = new Date(timestampMillis);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return toPersianDigits(`${hh}:${mm}`);
}

export function stepJalaliMonth(
  current: { year: number; month: number },
  delta: -1 | 1,
): { year: number; month: number } {
  let month = current.month + delta;
  let year = current.year;
  if (month < 1) {
    month = 12;
    year -= 1;
  } else if (month > 12) {
    month = 1;
    year += 1;
  }
  return { year, month };
}
