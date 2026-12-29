import { Category, TransactionRecord } from './types';
import { timestampToJalali } from './jalali';

function csvEscape(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n') || value.includes('\r')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildTransactionsCsv(
  transactions: TransactionRecord[],
  categories: Category[],
): string {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const lines = [
    'id,timestamp_iso,jalali_date,direction,amount_rial,balance_rial,bank_name,account_mask,merchant,category,sender,raw_sms_hash',
  ];
  for (const tx of transactions) {
    const iso = new Date(tx.timestamp).toISOString();
    const jalali = timestampToJalali(tx.timestamp);
    const jalaliStr = `${jalali.year}-${String(jalali.month).padStart(2, '0')}-${String(jalali.day).padStart(2, '0')}`;
    lines.push(
      [
        String(tx.id),
        csvEscape(iso),
        csvEscape(jalaliStr),
        csvEscape(tx.direction),
        String(tx.amountRial),
        tx.balanceRial !== null ? String(tx.balanceRial) : '',
        csvEscape(tx.bankName),
        csvEscape(tx.accountMask),
        csvEscape(tx.merchantLabel),
        csvEscape(categoryMap.get(tx.categoryId) ?? 'سایر'),
        csvEscape(tx.sender),
        csvEscape(tx.rawSmsHash),
      ].join(','),
    );
  }
  return `\uFEFF${lines.join('\n')}\n`;
}
