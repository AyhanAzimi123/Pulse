export type TransactionDirection = 'DEBIT' | 'CREDIT';
export type CurrencyDisplayUnit = 'TOMAN' | 'RIAL';

export interface Category {
  id: number;
  name: string;
  iconKey:
    | 'food'
    | 'transport'
    | 'shopping'
    | 'bills'
    | 'health'
    | 'entertainment'
    | 'salary'
    | 'transfer'
    | 'other';
  isDefault: boolean;
}

export interface TransactionRecord {
  id: number;
  amountRial: number;
  direction: TransactionDirection;
  balanceRial: number | null;
  bankName: string;
  accountMask: string;
  merchantLabel: string;
  sender: string;
  timestamp: number;
  categoryId: number;
  rawSmsHash: string;
  rawSmsBody: string;
}

export interface IgnoredSmsRecord {
  id: number;
  sender: string;
  bodyHash: string;
  reason: string;
  timestamp: number;
}

export interface PulseSettings {
  displayUnit: CurrencyDisplayUnit;
  notificationCategoryButtons: boolean;
}

export interface RawSmsMessage {
  sender: string;
  body: string;
  timestampMillis: number;
}

export type ParseResult =
  | {
      kind: 'parsed';
      transaction: {
        amountRial: number;
        direction: TransactionDirection;
        balanceRial: number | null;
        bankName: string;
        accountMask: string;
        merchantLabel: string;
        sender: string;
        timestampMillis: number;
        senderVerified: true;
      };
    }
  | {
      kind: 'ignored';
      reason: string;
    };

export const DEFAULT_CATEGORY_OTHER_ID = 9;

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 1, name: 'خوراک', iconKey: 'food', isDefault: true },
  { id: 2, name: 'حمل‌ونقل', iconKey: 'transport', isDefault: true },
  { id: 3, name: 'خرید', iconKey: 'shopping', isDefault: true },
  { id: 4, name: 'قبض', iconKey: 'bills', isDefault: true },
  { id: 5, name: 'درمان', iconKey: 'health', isDefault: true },
  { id: 6, name: 'سرگرمی', iconKey: 'entertainment', isDefault: true },
  { id: 7, name: 'حقوق', iconKey: 'salary', isDefault: true },
  { id: 8, name: 'انتقال', iconKey: 'transfer', isDefault: true },
  { id: DEFAULT_CATEGORY_OTHER_ID, name: 'سایر', iconKey: 'other', isDefault: true },
];
