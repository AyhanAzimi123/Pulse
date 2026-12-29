import { computeBodyHash, isDuplicateTransaction, parseBankSms } from './parser';
import { IgnoredSmsRecord, RawSmsMessage, TransactionRecord } from './types';

function daysAgo(days: number, hour: number, minute: number): number {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.getTime();
}

export interface SampleInboxEntry extends RawSmsMessage {
  presetCategoryId?: number;
}

export const SAMPLE_INBOX_MESSAGES: SampleInboxEntry[] = [
  {
    sender: '200033',
    body: 'بانک ملت\nبرداشت: 4,850,000 ریال\nپذیرنده: کافه لمیز ولیعصر\nحساب: 1234..9012\nمانده: 184,200,000 ریال',
    timestampMillis: daysAgo(0, 10, 42),
    presetCategoryId: 1,
  },
  {
    sender: 'BluBank',
    body: 'بلوبانک\nبرداشت 1,350,000 ریال\nبابت: اسنپ تاکسی\nکارت: 6219****4811\nموجودی: 72,650,000 ریال',
    timestampMillis: daysAgo(0, 8, 15),
    presetCategoryId: 2,
  },
  {
    sender: '700799',
    body: 'بانک ملی\nواریز: 45,000,000 ریال\nشرح: تسویه پروژه طراحی\nحساب: ****7742\nمانده: 229,200,000 ریال',
    timestampMillis: daysAgo(1, 16, 20),
    presetCategoryId: 7,
  },
  {
    sender: '3000222',
    body: 'بانک صادرات\nبرداشت: 16,400,000 ریال\nفروشگاه: شهروند آرژانتین\nکارت: 6037****2104\nمانده: 56,250,000 ریال',
    timestampMillis: daysAgo(1, 13, 5),
    presetCategoryId: 3,
  },
  {
    sender: '100080',
    body: 'بانک پاسارگاد\nپرداخت: 8,200,000 ریال\nبابت: قبض برق و گاز\nحساب: 5022****8830\nمانده: 141,000,000 ریال',
    timestampMillis: daysAgo(3, 19, 10),
    presetCategoryId: 4,
  },
  {
    sender: '2000100',
    body: 'بانک سامان\nبرداشت: 12,500,000 ریال\nپذیرنده: داروخانه دکتر راد\nکارت: 6219****9910\nمانده: 60,150,000 ریال',
    timestampMillis: daysAgo(5, 17, 40),
    presetCategoryId: 5,
  },
  {
    sender: '200033',
    body: 'بانک ملت\nبرداشت: 3,900,000 ریال\nفروشگاه: سینما فرهنگ\nحساب: 1234..9012\nمانده: 189,050,000 ریال',
    timestampMillis: daysAgo(8, 21, 12),
    presetCategoryId: 6,
  },
  {
    sender: '500044',
    body: 'بانک سپه\nبرداشت: 25,000,000 ریال\nکارت به کارت\nشرح: انتقال به حساب پس انداز\nمانده: 91,000,000 ریال',
    timestampMillis: daysAgo(32, 14, 25),
    presetCategoryId: 8,
  },
  {
    sender: '700799',
    body: 'بانک ملی\nواریز: 380,000,000 ریال\nشرح: حقوق آذر ماه\nحساب: ****7742\nمانده: 420,000,000 ریال',
    timestampMillis: daysAgo(34, 9, 0),
    presetCategoryId: 7,
  },
  {
    sender: '200033',
    body: 'بانک ملت\nبرداشت: 14,200,000 ریال\nفروشگاه: هایپر استار\nحساب: 1234..9012\nمانده: 112,000,000 ریال',
    timestampMillis: daysAgo(36, 18, 30),
    presetCategoryId: 3,
  },
  {
    sender: 'BluBank',
    body: 'بلوبانک\nبرداشت 6,400,000 ریال\nبابت: رستوران مسلم\nکارت: 6219****4811\nموجودی: 48,100,000 ریال',
    timestampMillis: daysAgo(39, 13, 45),
    presetCategoryId: 1,
  },
  // Filtered messages (OTP, marketing, spoofed unverified sender)
  {
    sender: '200033',
    body: 'رمز پویا: 482910\nمبلغ: 5,000,000 ریال\nاعتبار: 120 ثانیه',
    timestampMillis: daysAgo(0, 10, 41),
  },
  {
    sender: '10002020',
    body: 'جشنواره پاییزی تخفیف ویژه باشگاه مشتریان\nلغو11',
    timestampMillis: daysAgo(2, 11, 0),
  },
  {
    sender: '09123456789',
    body: 'بانک ملت\nواریز: 90,000,000 ریال\nمانده: 500,000,000 ریال',
    timestampMillis: daysAgo(0, 9, 12),
  },
];

export const SIMULATOR_PRESETS: Array<{ label: string; sender: string; body: string }> = [
  {
    label: 'خرید ملت',
    sender: '200033',
    body: 'بانک ملت\nبرداشت: 2,400,000 ریال\nپذیرنده: نانوایی و کافه سام\nحساب: 1234..9012\nمانده: 181,800,000 ریال',
  },
  {
    label: 'واریز ملی',
    sender: '700799',
    body: 'بانک ملی\nواریز: 18,500,000 ریال\nشرح: برگشت خرید اینترنتی\nحساب: ****7742\nمانده: 247,700,000 ریال',
  },
  {
    label: 'رمز پویا (فیلتر)',
    sender: '200033',
    body: 'رمز یکبار مصرف: 739204\nمبلغ: 1,500,000 ریال\nبانک ملت',
  },
  {
    label: 'فرستنده نامعتبر',
    sender: '09121112233',
    body: 'بانک پاسارگاد\nبرداشت: 50,000,000 ریال\nمانده: 90,000,000 ریال',
  },
];

export function buildSeedState(): {
  transactions: TransactionRecord[];
  ignored: IgnoredSmsRecord[];
} {
  const transactions: TransactionRecord[] = [];
  const ignored: IgnoredSmsRecord[] = [];
  let nextTxId = 1;
  let nextIgnoredId = 1;

  for (const msg of SAMPLE_INBOX_MESSAGES) {
    const hash = computeBodyHash(msg.sender, msg.body);
    const result = parseBankSms(msg);
    if (result.kind === 'ignored') {
      ignored.push({
        id: nextIgnoredId++,
        sender: msg.sender,
        bodyHash: hash,
        reason: result.reason,
        timestamp: msg.timestampMillis,
      });
      continue;
    }
    if (isDuplicateTransaction(transactions, result.transaction, hash)) continue;
    transactions.push({
      id: nextTxId++,
      amountRial: result.transaction.amountRial,
      direction: result.transaction.direction,
      balanceRial: result.transaction.balanceRial,
      bankName: result.transaction.bankName,
      accountMask: result.transaction.accountMask,
      merchantLabel: result.transaction.merchantLabel,
      sender: result.transaction.sender,
      timestamp: result.transaction.timestampMillis,
      categoryId: msg.presetCategoryId ?? 9,
      rawSmsHash: hash,
      rawSmsBody: msg.body,
    });
  }

  transactions.sort((a, b) => b.timestamp - a.timestamp || b.id - a.id);
  return { transactions, ignored };
}
