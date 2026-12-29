import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBodyHash,
  isDuplicateTransaction,
  parseBankSms,
  verifySender,
} from './parser';
import {
  formatMoney,
  formatJalaliMonthLabel,
  gregorianToJalali,
  stepJalaliMonth,
  toPersianDigits,
} from './jalali';
import { buildTransactionsCsv } from './csv';
import { DEFAULT_CATEGORIES } from './types';

test('parses verified Mellat debit SMS with Persian digits', () => {
  const result = parseBankSms({
    sender: '200033',
    body: 'بانک ملت\nبرداشت: ۴,۸۵۰,۰۰۰ ریال\nپذیرنده: کافه لمیز\nحساب: 1234..9012\nمانده: ۱۸۴,۲۰۰,۰۰۰ ریال',
    timestampMillis: 1735470000000,
  });
  assert.equal(result.kind, 'parsed');
  if (result.kind === 'parsed') {
    assert.equal(result.transaction.amountRial, 4_850_000);
    assert.equal(result.transaction.balanceRial, 184_200_000);
    assert.equal(result.transaction.direction, 'DEBIT');
    assert.equal(result.transaction.bankName, 'ملت');
    assert.equal(result.transaction.accountMask, '1234..9012');
    assert.equal(result.transaction.merchantLabel, 'کافه لمیز');
    assert.equal(result.transaction.senderVerified, true);
  }
});

test('parses verified Melli credit SMS and converts Toman input to Rial', () => {
  const result = parseBankSms({
    sender: '700799',
    body: 'بانک ملی\nواریز: 2,500,000 تومان\nشرح: تسویه پروژه\nحساب: ****7742',
    timestampMillis: 1735470000000,
  });
  assert.equal(result.kind, 'parsed');
  if (result.kind === 'parsed') {
    assert.equal(result.transaction.amountRial, 25_000_000);
    assert.equal(result.transaction.direction, 'CREDIT');
    assert.equal(result.transaction.bankName, 'ملی');
  }
});

test('filters OTP and marketing SMS messages', () => {
  const otp = parseBankSms({
    sender: '200033',
    body: 'رمز پویا: 482910\nمبلغ: 5,000,000 ریال',
    timestampMillis: 1735470000000,
  });
  assert.deepEqual(otp, { kind: 'ignored', reason: 'OTP_MESSAGE' });

  const promo = parseBankSms({
    sender: '10002020',
    body: 'جشنواره تخفیف ویژه باشگاه مشتریان\nلغو11',
    timestampMillis: 1735470000000,
  });
  assert.deepEqual(promo, { kind: 'ignored', reason: 'MARKETING_MESSAGE' });
});

test('rejects spoofed personal mobile numbers as unverified sender', () => {
  assert.equal(verifySender('09123456789'), false);
  assert.equal(verifySender('+989123456789'), false);
  assert.equal(verifySender('200033'), true);
  assert.equal(verifySender('BluBank'), true);

  const spoofed = parseBankSms({
    sender: '09123456789',
    body: 'بانک ملت\nواریز: 90,000,000 ریال\nمانده: 500,000,000 ریال',
    timestampMillis: 1735470000000,
  });
  assert.deepEqual(spoofed, { kind: 'ignored', reason: 'UNVERIFIED_SENDER' });
});

test('deduplicates within 2-minute timestamp window', () => {
  const baseTs = 1_735_470_000_000;
  const existing = [
    {
      id: 1,
      amountRial: 4_850_000,
      direction: 'DEBIT' as const,
      balanceRial: null,
      bankName: 'ملت',
      accountMask: '',
      merchantLabel: 'کافه',
      sender: '200033',
      timestamp: baseTs,
      categoryId: 1,
      rawSmsHash: computeBodyHash('200033', 'msg1'),
      rawSmsBody: 'msg1',
    },
  ];
  assert.equal(
    isDuplicateTransaction(
      existing,
      { sender: '200033', amountRial: 4_850_000, direction: 'DEBIT', timestampMillis: baseTs + 60_000 },
      'other-hash',
    ),
    true,
  );
  assert.equal(
    isDuplicateTransaction(
      existing,
      { sender: '200033', amountRial: 4_850_000, direction: 'DEBIT', timestampMillis: baseTs + 300_000 },
      'other-hash',
    ),
    false,
  );
});

test('formats money as Persian digits in Toman and Rial', () => {
  assert.equal(toPersianDigits('1234567890'), '۱۲۳۴۵۶۷۸۹۰');
  assert.equal(formatMoney(4_850_000, 'TOMAN'), '۴۸۵،۰۰۰ تومان');
  assert.equal(formatMoney(4_850_000, 'RIAL'), '۴،۸۵۰،۰۰۰ ریال');
});

test('converts Gregorian dates to Jalali accurately', () => {
  assert.deepEqual(gregorianToJalali(2026, 3, 21), { year: 1405, month: 1, day: 1 });
  assert.deepEqual(gregorianToJalali(2026, 12, 29), { year: 1405, month: 10, day: 8 });
  assert.equal(formatJalaliMonthLabel(1405, 10), 'دی ۱۴۰۵');
  assert.deepEqual(stepJalaliMonth({ year: 1405, month: 1 }, -1), { year: 1404, month: 12 });
  assert.deepEqual(stepJalaliMonth({ year: 1405, month: 12 }, 1), { year: 1406, month: 1 });
});

test('exports UTF-8 BOM CSV with integer Rial amounts', () => {
  const csv = buildTransactionsCsv(
    [
      {
        id: 1,
        amountRial: 4_850_000,
        direction: 'DEBIT',
        balanceRial: 184_200_000,
        bankName: 'ملت',
        accountMask: '1234..9012',
        merchantLabel: 'کافه, لمیز',
        sender: '200033',
        timestamp: Date.UTC(2026, 11, 29, 10, 42),
        categoryId: 1,
        rawSmsHash: 'abc123',
        rawSmsBody: 'raw',
      },
    ],
    DEFAULT_CATEGORIES,
  );
  assert.equal(csv.startsWith('\uFEFFid,timestamp_iso,jalali_date'), true);
  assert.equal(csv.includes('4850000,184200000'), true);
  assert.equal(csv.includes('"کافه, لمیز"'), true);
});
