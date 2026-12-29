import { normalizeDigits } from './jalali';
import { ParseResult, RawSmsMessage, TransactionDirection, TransactionRecord } from './types';

const OTP_KEYWORDS = [
  'رمز دوم',
  'رمز پویا',
  'رمز یکبار مصرف',
  'رمز یک بار مصرف',
  'رمز عبور',
  'کد تایید',
  'کد ورود',
  'کد فعال سازی',
  'کد فعالسازی',
  'کد احراز',
  'پین کد',
  'otp',
  'cvv2',
  'one-time',
  'verification code',
];

const MARKETING_KEYWORDS = [
  'لغو11',
  'لغو 11',
  'لغو۱۱',
  'لغو ۱۱',
  'تبلیغ',
  'جشنواره',
  'قرعه کشی',
  'قرعه‌کشی',
  'تخفیف',
  'جایزه',
  'وام بدون ضامن',
  'فروش ویژه',
  'باشگاه مشتریان',
  'دعوت از دوستان',
  'کد هدیه',
  'کمپین',
  'عضویت در',
  'لینک خرید',
];

const OTP_TX_HINTS = ['مانده', 'موجودی', 'مبلغ:'];

const BANK_RULES: Array<{
  bankName: string;
  senderPatterns: RegExp[];
  bodyAliases: string[];
}> = [
  {
    bankName: 'ملت',
    senderPatterns: [/^1000\d{2,10}$/, /^2000\d{2,10}$/, /mellat/i, /^200033$/],
    bodyAliases: ['بانک ملت', 'ملت', 'mellat', 'بهپرداخت'],
  },
  {
    bankName: 'ملی',
    senderPatterns: [/^7007\d{2,8}$/, /^98700\d+$/, /bmi|melli/i, /^09602$/],
    bodyAliases: ['بانک ملی', 'ملی', 'بام', 'bmi'],
  },
  {
    bankName: 'صادرات',
    senderPatterns: [/^3000\d{2,10}$/, /bsi|saderat/i, /^983000\d+$/],
    bodyAliases: ['بانک صادرات', 'صادرات', 'سپهر', 'bsi'],
  },
  {
    bankName: 'سپه',
    senderPatterns: [/^5000\d{2,10}$/, /sepah/i, /^985000\d+$/],
    bodyAliases: ['بانک سپه', 'سپه', 'sepah'],
  },
  {
    bankName: 'تجارت',
    senderPatterns: [/^2000\d{2,10}$/, /^982000\d+$/, /tejarat/i],
    bodyAliases: ['بانک تجارت', 'تجارت', 'tejarat'],
  },
  {
    bankName: 'پاسارگاد',
    senderPatterns: [/^1000\d{2,10}$/, /bpi|pasargad/i, /^200080$/],
    bodyAliases: ['بانک پاسارگاد', 'پاسارگاد', 'ویپاد', 'bpi'],
  },
  {
    bankName: 'بلوبانک',
    senderPatterns: [/blubank|blu/i, /^9821\d{8}$/],
    bodyAliases: ['بلوبانک', 'بلو', 'blubank', 'blu'],
  },
  {
    bankName: 'سامان',
    senderPatterns: [/^2000\d{2,10}$/, /saman|sb24/i, /^9820001$/],
    bodyAliases: ['بانک سامان', 'سامان', 'sb24'],
  },
  {
    bankName: 'پارسیان',
    senderPatterns: [/^2000\d{2,10}$/, /parsian/i],
    bodyAliases: ['بانک پارسیان', 'پارسیان', 'parsian'],
  },
  {
    bankName: 'کشاورزی',
    senderPatterns: [/^3000\d{2,10}$/, /bki|keshavarzi/i],
    bodyAliases: ['بانک کشاورزی', 'کشاورزی', 'bki'],
  },
  {
    bankName: 'مسکن',
    senderPatterns: [/^1000\d{2,10}$/, /maskan/i],
    bodyAliases: ['بانک مسکن', 'مسکن', 'maskan'],
  },
  {
    bankName: 'رسالت',
    senderPatterns: [/^1000\d{2,10}$/, /resalat/i],
    bodyAliases: ['رسالت', 'بانک رسالت'],
  },
];

const OFFICIAL_SHORTCODE_REGEX = /^(\+?98)?(1000|2000|3000|5000|7007|9000)\d{1,12}$/;
const KNOWN_ALPHA_SENDER_REGEX =
  /^(blubank|mellat|bmi|bsi|sepah|tejarat|bpi|sb24|parsian|bki|maskan|refah|shahr|ayandeh|resalat|qmb|sina|enbank|izbank|daybank|bank\s*\w*)$/i;
const MOBILE_NUMBER_REGEX = /^(\+?98|0)?9\d{9}$/;

const CREDIT_KEYWORDS = [
  'واریز',
  'بستانکار',
  'دریافت',
  'برگشت خرید',
  'اصلاحیه واریز',
  'انتقال به',
  'سود سپرده',
  'به حساب شما نشست',
  'deposit',
];

const DEBIT_KEYWORDS = [
  'برداشت',
  'بدهکار',
  'خرید',
  'پرداخت',
  'انتقال از',
  'کارمزد',
  'قسط',
  'کارت به کارت',
  'پایا',
  'ساتنا',
  'withdrawal',
  'purchase',
];

const LABELED_AMOUNT_REGEX =
  /(?:مبلغ|برداشت|واریز|خرید|پرداخت)\s*[:=\-]?\s*([+\-]?[0-9][0-9,\s،]*)(?:\s*(ریال|تومان))?/;
const SIGNED_AMOUNT_REGEX = /([+\-]\s*[0-9][0-9,،]{2,})(?:\s*(ریال|تومان))?/;
const GENERIC_CURRENCY_AMOUNT_REGEX = /([0-9][0-9,،]{2,})\s*(ریال|تومان)/;
const BALANCE_REGEX =
  /(?:مانده|موجودی(?:\s+جدید|\s+قابل\s+برداشت)?)\s*[:=\-]?\s*([0-9][0-9,،]*)(?:\s*(ریال|تومان))?/;
const ACCOUNT_MASK_REGEX =
  /(?:حساب|کارت|سپرده|شبا)?\s*[:\-]?\s*([0-9]{2,6}[*xX.]{2,8}[0-9]{2,6}|IR[0-9]{2}[*0-9]{6,22}|[*]{2,4}[0-9]{4}|[0-9]{4}\.\.[0-9]{4})/;
const MERCHANT_REGEX = /(?:پذیرنده|فروشگاه|بابت|شرح|از|به)\s*[:\-]\s*([^\n\r,،]{2,40})/;

export function classifyForDrop(normalizedBody: string): string | null {
  const lower = normalizedBody.toLowerCase();
  const hasOtp = OTP_KEYWORDS.some((kw) => lower.includes(kw));
  const hasStrongTx =
    OTP_TX_HINTS.some((kw) => lower.includes(kw)) &&
    (lower.includes('برداشت') || lower.includes('واریز') || lower.includes('خرید'));

  if (hasOtp && !hasStrongTx) return 'OTP_MESSAGE';
  if (MARKETING_KEYWORDS.some((kw) => lower.includes(kw))) return 'MARKETING_MESSAGE';
  if (lower.startsWith('تبلیغ') || lower.includes('http://') || lower.includes('https://')) {
    return 'MARKETING_MESSAGE';
  }
  return null;
}

export function verifySender(sender: string): boolean {
  const clean = normalizeDigits(sender).replace(/\s+/g, '');
  if (!clean) return false;
  if (MOBILE_NUMBER_REGEX.test(clean)) return false;
  return OFFICIAL_SHORTCODE_REGEX.test(clean) || KNOWN_ALPHA_SENDER_REGEX.test(clean);
}

function parseMoneyToRial(rawDigits: string, unit?: string): number | null {
  const digitsOnly = rawDigits.replace(/[,،\s+\-]/g, '');
  if (!/^\d+$/.test(digitsOnly)) return null;
  const parsed = Number.parseInt(digitsOnly, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) return null;
  return unit?.includes('تومان') ? parsed * 10 : parsed;
}

function detectBankName(sender: string, body: string): string | null {
  const lowerBody = body.toLowerCase();
  for (const rule of BANK_RULES) {
    if (rule.bodyAliases.some((alias) => lowerBody.includes(alias.toLowerCase()))) {
      return rule.bankName;
    }
  }
  for (const rule of BANK_RULES) {
    if (rule.senderPatterns.some((pattern) => pattern.test(sender))) {
      return rule.bankName;
    }
  }
  return null;
}

function detectDirection(body: string): TransactionDirection | null {
  const signedMatch = body.match(SIGNED_AMOUNT_REGEX);
  if (signedMatch?.[1]?.trim().startsWith('+')) return 'CREDIT';
  if (signedMatch?.[1]?.trim().startsWith('-')) return 'DEBIT';

  const firstLine = (body.split('\n')[0] ?? '').toLowerCase();
  const lowerBody = body.toLowerCase();

  const firstCredit = CREDIT_KEYWORDS.some((kw) => firstLine.includes(kw));
  const firstDebit = DEBIT_KEYWORDS.some((kw) => firstLine.includes(kw));
  if (firstCredit && !firstDebit) return 'CREDIT';
  if (firstDebit && !firstCredit) return 'DEBIT';

  const bodyCredit = CREDIT_KEYWORDS.some((kw) => lowerBody.includes(kw));
  const bodyDebit = DEBIT_KEYWORDS.some((kw) => lowerBody.includes(kw));
  if (bodyCredit && !bodyDebit) return 'CREDIT';
  if (bodyDebit && !bodyCredit) return 'DEBIT';

  if (lowerBody.includes('واریز') || lowerBody.includes('بستانکار')) return 'CREDIT';
  if (lowerBody.includes('برداشت') || lowerBody.includes('خرید')) return 'DEBIT';
  return null;
}

export function computeBodyHash(sender: string, body: string): string {
  // Deterministic 64-bit FNV-1a hex digest for offline synchronous browser preview.
  // Android uses SHA-256 via java.security.MessageDigest in Sha256.kt.
  const input = `${sender.trim()}|${body.trim()}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export function parseBankSms(message: RawSmsMessage): ParseResult {
  const normalizedBody = normalizeDigits(message.body);
  if (!normalizedBody) {
    return { kind: 'ignored', reason: 'EMPTY_BODY' };
  }

  const dropReason = classifyForDrop(normalizedBody);
  if (dropReason) {
    return { kind: 'ignored', reason: dropReason };
  }

  const cleanSender = normalizeDigits(message.sender).replace(/\s+/g, '');
  const senderVerified = verifySender(cleanSender);
  const bankName = detectBankName(cleanSender, normalizedBody) ?? (senderVerified ? 'بانک' : null);
  if (!bankName) {
    return { kind: 'ignored', reason: 'UNRECOGNIZED_FORMAT' };
  }

  const direction = detectDirection(normalizedBody);
  if (!direction) {
    return { kind: 'ignored', reason: 'UNRECOGNIZED_FORMAT' };
  }

  const amountMatch =
    normalizedBody.match(LABELED_AMOUNT_REGEX) ??
    normalizedBody.match(SIGNED_AMOUNT_REGEX) ??
    normalizedBody.match(GENERIC_CURRENCY_AMOUNT_REGEX);
  const amountRial = amountMatch ? parseMoneyToRial(amountMatch[1], amountMatch[2]) : null;
  if (!amountRial) {
    return { kind: 'ignored', reason: 'UNRECOGNIZED_FORMAT' };
  }

  if (!senderVerified) {
    return { kind: 'ignored', reason: 'UNVERIFIED_SENDER' };
  }

  const balanceMatch = normalizedBody.match(BALANCE_REGEX);
  const balanceRial = balanceMatch ? parseMoneyToRial(balanceMatch[1], balanceMatch[2]) : null;

  const accountMatch = normalizedBody.match(ACCOUNT_MASK_REGEX);
  let accountMask = accountMatch?.[1]?.trim() ?? '';
  if (!accountMask) {
    const trailing = normalizedBody.match(/حساب\s*[:\-]?\s*([0-9]{4,16})/);
    if (trailing?.[1]) {
      const digits = trailing[1];
      accountMask = digits.length > 4 ? `****${digits.slice(-4)}` : digits;
    }
  }

  const merchantMatch = normalizedBody.match(MERCHANT_REGEX);
  const rawMerchant = merchantMatch?.[1]?.trim().replace(/[.:]+$/, '') ?? '';
  const merchantLabel =
    rawMerchant.length >= 2 && !rawMerchant.startsWith('حساب') && !rawMerchant.startsWith('مانده')
      ? rawMerchant
      : direction === 'CREDIT'
        ? `واریز به ${bankName}`
        : `برداشت از ${bankName}`;

  return {
    kind: 'parsed',
    transaction: {
      amountRial,
      direction,
      balanceRial,
      bankName,
      accountMask,
      merchantLabel,
      sender: cleanSender,
      timestampMillis: message.timestampMillis,
      senderVerified: true,
    },
  };
}

export const DEDUPE_WINDOW_MS = 120_000;

export function isDuplicateTransaction(
  existing: TransactionRecord[],
  candidate: {
    sender: string;
    amountRial: number;
    direction: TransactionDirection;
    timestampMillis: number;
  },
  bodyHash: string,
): boolean {
  return existing.some((item) => {
    if (item.rawSmsHash === bodyHash) return true;
    return (
      item.sender === candidate.sender &&
      item.amountRial === candidate.amountRial &&
      item.direction === candidate.direction &&
      Math.abs(item.timestamp - candidate.timestampMillis) <= DEDUPE_WINDOW_MS
    );
  });
}
