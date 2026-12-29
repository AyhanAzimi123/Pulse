import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  ChevronLeft,
  ChevronRight,
  Settings as SettingsIcon,
  X,
} from 'lucide-react';
import {
  formatJalaliDayMonth,
  formatJalaliFull,
  formatJalaliMonthLabel,
  formatMoney,
  formatMoneyParts,
  formatPersianNumber,
  formatTimePersian,
  isSameJalaliDate,
  stepJalaliMonth,
  timestampToJalali,
} from '../pulse/jalali';
import { buildTransactionsCsv } from '../pulse/csv';
import {
  Category,
  CurrencyDisplayUnit,
  PulseSettings,
  TransactionRecord,
} from '../pulse/types';
import { CategoryGlyph } from './CategoryGlyph';

export type PreviewScreen =
  | { name: 'ledger' }
  | { name: 'summary' }
  | { name: 'detail'; transactionId: number }
  | { name: 'settings' };

export interface ScanState {
  isScanning: boolean;
  processed: number;
  total: number;
}

export interface NotificationPreview {
  transactionId: number;
  title: string;
  body: string;
}

interface PulsePhonePreviewProps {
  screen: PreviewScreen;
  onNavigate: (next: PreviewScreen) => void;
  transactions: TransactionRecord[];
  categories: Category[];
  ignoredCount: number;
  settings: PulseSettings;
  scanState: ScanState;
  notification: NotificationPreview | null;
  onDismissNotification: () => void;
  onQuickCategorize: (transactionId: number, categoryId: number) => void;
  onUpdateCategory: (transactionId: number, categoryId: number) => void;
  onDeleteTransaction: (transactionId: number) => void;
  onUpdateSettings: (patch: Partial<PulseSettings>) => void;
  onRequestScan: () => void;
  onClearAllData: () => void;
}

export function PulsePhonePreview({
  screen,
  onNavigate,
  transactions,
  categories,
  ignoredCount,
  settings,
  scanState,
  notification,
  onDismissNotification,
  onQuickCategorize,
  onUpdateCategory,
  onDeleteTransaction,
  onUpdateSettings,
  onRequestScan,
  onClearAllData,
}: PulsePhonePreviewProps) {
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const today = useMemo(() => timestampToJalali(Date.now()), []);
  const [selectedMonth, setSelectedMonth] = useState<{ year: number; month: number }>({
    year: today.year,
    month: today.month,
  });
  const [showRationaleDialog, setShowRationaleDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showClearDialog, setShowClearDialog] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const dragStartX = useRef<number | null>(null);

  const todaySpendRial = useMemo(
    () =>
      transactions
        .filter(
          (tx) =>
            tx.direction === 'DEBIT' &&
            isSameJalaliDate(timestampToJalali(tx.timestamp), today),
        )
        .reduce((sum, tx) => sum + tx.amountRial, 0),
    [transactions, today],
  );

  const dayGroups = useMemo(() => {
    const map = new Map<string, { label: string; sortKey: number; rows: TransactionRecord[] }>();
    for (const tx of transactions) {
      const jd = timestampToJalali(tx.timestamp);
      const key = `${jd.year}-${jd.month}-${jd.day}`;
      const existing = map.get(key);
      if (existing) {
        existing.rows.push(tx);
      } else {
        map.set(key, {
          label: isSameJalaliDate(jd, today) ? 'امروز' : formatJalaliDayMonth(jd),
          sortKey: jd.year * 10000 + jd.month * 100 + jd.day,
          rows: [tx],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.sortKey - a.sortKey);
  }, [transactions, today]);

  const monthData = useMemo(() => {
    const inMonth = transactions.filter((tx) => {
      const jd = timestampToJalali(tx.timestamp);
      return jd.year === selectedMonth.year && jd.month === selectedMonth.month;
    });
    const totalSpent = inMonth
      .filter((tx) => tx.direction === 'DEBIT')
      .reduce((sum, tx) => sum + tx.amountRial, 0);
    const totalReceived = inMonth
      .filter((tx) => tx.direction === 'CREDIT')
      .reduce((sum, tx) => sum + tx.amountRial, 0);

    const byCat = new Map<number, number>();
    for (const tx of inMonth) {
      if (tx.direction !== 'DEBIT') continue;
      byCat.set(tx.categoryId, (byCat.get(tx.categoryId) ?? 0) + tx.amountRial);
    }

    const sortedCategories = Array.from(byCat.entries())
      .map(([categoryId, amountRial]) => ({
        category: categoryMap.get(categoryId) ?? categories[categories.length - 1],
        amountRial,
      }))
      .sort((a, b) => b.amountRial - a.amountRial);

    return {
      totalSpent,
      totalReceived,
      net: totalReceived - totalSpent,
      sortedCategories,
      maxCat: sortedCategories[0]?.amountRial ?? 1,
    };
  }, [transactions, selectedMonth, categoryMap, categories]);

  const detailItem =
    screen.name === 'detail'
      ? transactions.find((tx) => tx.id === screen.transactionId) ?? null
      : null;

  const handleExportCsv = () => {
    const csv = buildTransactionsCsv(transactions, categories);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const fileName = `pulse_transactions_${stamp}.csv`;
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setExportStatus(`ذخیره شد: ${fileName} (${formatPersianNumber(transactions.length)} ردیف)`);
  };

  const quickCategories = categories.filter((c) => c.id === 1 || c.id === 2 || c.id === 3);

  const toggleCurrency = (unit: CurrencyDisplayUnit) => {
    onUpdateSettings({ displayUnit: unit });
  };

  return (
    <div className="relative flex flex-col border border-[var(--outline)] bg-[var(--surface)]" dir="rtl">
      {/* Compact simulated incoming transaction notification */}
      {notification && (
        <div
          className="border-b border-[var(--outline-variant)] bg-[var(--surface-container)] px-4 py-3"
          role="region"
          aria-label="اعلان تراکنش جدید"
        >
          <div className="flex items-start justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onNavigate({ name: 'detail', transactionId: notification.transactionId });
                onDismissNotification();
              }}
              className="min-w-0 flex-1 text-right"
            >
              <p className="truncate text-[15px] font-medium text-[var(--on-surface)] tabular-nums">
                {notification.title}
              </p>
              <p className="truncate text-[13px] text-[var(--on-surface-variant)]">
                {notification.body}
              </p>
            </button>
            <button
              type="button"
              onClick={onDismissNotification}
              aria-label="بستن اعلان"
              className="flex h-8 w-8 shrink-0 items-center justify-center text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          </div>
          {settings.notificationCategoryButtons && (
            <div className="mt-2.5 flex items-center gap-2">
              {quickCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onQuickCategorize(notification.transactionId, cat.id)}
                  className="rounded-[8px] border border-[var(--outline-variant)] bg-[var(--surface)] px-3 py-1.5 text-[13px] font-medium text-[var(--on-surface)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap"
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Top App Bar (no bottom navigation, no FAB) */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--outline-variant)] bg-[var(--surface)] px-2">
        <div className="flex items-center gap-1">
          {screen.name !== 'ledger' && (
            <button
              type="button"
              onClick={() => onNavigate({ name: 'ledger' })}
              aria-label="بازگشت"
              className="flex h-10 w-10 items-center justify-center text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
            >
              <ArrowRight size={20} strokeWidth={1.75} />
            </button>
          )}
          <h2 className="px-2 text-[20px] font-medium text-[var(--on-surface)] whitespace-nowrap">
            {screen.name === 'ledger' && 'پالس'}
            {screen.name === 'summary' && 'گزارش ماهانه'}
            {screen.name === 'detail' && 'جزئیات تراکنش'}
            {screen.name === 'settings' && 'تنظیمات'}
          </h2>
        </div>

        <div className="flex items-center">
          {(screen.name === 'ledger' || screen.name === 'summary' || screen.name === 'settings') && (
            <>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'summary' })}
                aria-label="گزارش ماهانه"
                className={`flex h-10 w-10 items-center justify-center transition-colors ${
                  screen.name === 'summary'
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
                }`}
              >
                <BarChart2 size={20} strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportStatus(null);
                  onNavigate({ name: 'settings' });
                }}
                aria-label="تنظیمات"
                className={`flex h-10 w-10 items-center justify-center transition-colors ${
                  screen.name === 'settings'
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
                }`}
              >
                <SettingsIcon size={20} strokeWidth={1.75} />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Screen Body */}
      <div className="pulse-scroll h-[540px] overflow-y-auto bg-[var(--surface)] transition-opacity duration-200">
        {screen.name === 'ledger' && (
          <div className="flex min-h-full flex-col">
            {scanState.isScanning && (
              <div className="border-b border-[var(--outline-variant)] px-4 py-3">
                <p className="text-[13px] text-[var(--on-surface-variant)] tabular-nums">
                  در حال بررسی پیام‌ها: {formatPersianNumber(scanState.processed)} از{' '}
                  {formatPersianNumber(scanState.total)}
                </p>
                <div className="mt-2 h-1 w-full bg-[var(--surface-container-high)]">
                  <div
                    className="h-1 bg-[var(--accent)] transition-all duration-150"
                    style={{
                      width: `${
                        scanState.total > 0
                          ? Math.min(100, (scanState.processed / scanState.total) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            {transactions.length === 0 && !scanState.isScanning ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16">
                <p className="text-[15px] text-[var(--on-surface-variant)]">تراکنشی نیست</p>
                <button
                  type="button"
                  onClick={() => setShowRationaleDialog(true)}
                  className="rounded-[8px] bg-[var(--accent)] px-5 py-2.5 text-[13px] font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90"
                >
                  اسکن پیام‌ها
                </button>
              </div>
            ) : (
              <div className="pb-6">
                {/* Sticky today spend header */}
                <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--outline-variant)] bg-[var(--surface)] px-4 py-3">
                  <span className="text-[13px] font-medium text-[var(--on-surface-variant)]">
                    هزینه امروز
                  </span>
                  <span className="text-[15px] font-medium text-[var(--on-surface)] tabular-nums">
                    {formatMoney(todaySpendRial, settings.displayUnit)}
                  </span>
                </div>

                {dayGroups.map((group) => (
                  <section key={group.sortKey}>
                    <h3 className="px-4 pt-6 pb-2 text-[13px] font-medium text-[var(--on-surface-variant)]">
                      {group.label}
                    </h3>
                    <ul>
                      {group.rows.map((tx) => {
                        const cat = categoryMap.get(tx.categoryId) ?? categories[categories.length - 1];
                        const isCredit = tx.direction === 'CREDIT';
                        return (
                          <li key={tx.id}>
                            <button
                              type="button"
                              onClick={() => onNavigate({ name: 'detail', transactionId: tx.id })}
                              className="flex w-full items-center gap-4 px-4 py-3 text-right transition-colors hover:bg-[var(--surface-container)]"
                            >
                              <CategoryGlyph iconKey={cat.iconKey} />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[15px] text-[var(--on-surface)]">
                                  {tx.merchantLabel}
                                </p>
                                <p className="truncate text-[13px] text-[var(--on-surface-variant)]">
                                  {tx.bankName} · {cat.name}
                                </p>
                              </div>
                              <div className="shrink-0 text-left">
                                {(() => {
                                  const parts = formatMoneyParts(tx.amountRial, settings.displayUnit);
                                  return (
                                    <p
                                      className={`flex items-baseline justify-end gap-1 text-[15px] font-medium tabular-nums ${
                                        isCredit ? 'text-[var(--accent)]' : 'text-[var(--on-surface)]'
                                      }`}
                                    >
                                      <span dir="ltr">
                                        {isCredit ? '+' : '−'}
                                        {parts.number}
                                      </span>
                                      <span>{parts.unitLabel}</span>
                                    </p>
                                  );
                                })()}
                                <p className="text-[13px] text-[var(--on-surface-variant)] tabular-nums">
                                  {formatTimePersian(tx.timestamp)}
                                </p>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>
        )}

        {screen.name === 'summary' && (
          <div className="px-4 py-3">
            {/* Swipeable Jalali month selector */}
            <div
              className="flex items-center justify-between py-2 select-none"
              onPointerDown={(e) => {
                dragStartX.current = e.clientX;
              }}
              onPointerUp={(e) => {
                if (dragStartX.current === null) return;
                const delta = e.clientX - dragStartX.current;
                if (delta > 60) {
                  setSelectedMonth((prev) => stepJalaliMonth(prev, 1));
                } else if (delta < -60) {
                  setSelectedMonth((prev) => stepJalaliMonth(prev, -1));
                }
                dragStartX.current = null;
              }}
            >
              <button
                type="button"
                onClick={() => setSelectedMonth((prev) => stepJalaliMonth(prev, -1))}
                aria-label="ماه قبل"
                className="flex h-10 w-10 items-center justify-center text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
              >
                <ChevronRight size={20} strokeWidth={1.75} />
              </button>
              <span className="text-[20px] font-medium text-[var(--on-surface)]">
                {formatJalaliMonthLabel(selectedMonth.year, selectedMonth.month)}
              </span>
              <button
                type="button"
                onClick={() => setSelectedMonth((prev) => stepJalaliMonth(prev, 1))}
                aria-label="ماه بعد"
                className="flex h-10 w-10 items-center justify-center text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
              >
                <ChevronLeft size={20} strokeWidth={1.75} />
              </button>
            </div>

            <div className="mt-6">
              <p className="text-[13px] font-medium text-[var(--on-surface-variant)]">
                مجموع هزینه
              </p>
              <p className="mt-1 text-[28px] font-medium leading-[36px] text-[var(--on-surface)] tabular-nums">
                {formatMoney(monthData.totalSpent, settings.displayUnit)}
              </p>
            </div>

            <div className="mt-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-[13px] text-[var(--on-surface-variant)]">مجموع دریافتی</p>
                <p className="mt-1 text-[15px] font-medium text-[var(--accent)] tabular-nums">
                  {formatMoney(monthData.totalReceived, settings.displayUnit)}
                </p>
              </div>
              <div className="text-left">
                <p className="text-[13px] text-[var(--on-surface-variant)]">خالص</p>
                {(() => {
                  const parts = formatMoneyParts(monthData.net, settings.displayUnit);
                  return (
                    <p className="mt-1 flex items-baseline justify-end gap-1 text-[15px] font-medium text-[var(--on-surface)] tabular-nums">
                      <span dir="ltr">{parts.number}</span>
                      <span>{parts.unitLabel}</span>
                    </p>
                  );
                })()}
              </div>
            </div>

            <div className="mt-6">
              <h3 className="text-[13px] font-medium text-[var(--on-surface-variant)]">
                تفکیک دسته‌ها
              </h3>
              {monthData.sortedCategories.length === 0 ? (
                <p className="py-6 text-[15px] text-[var(--on-surface-variant)]">
                  در این ماه هزینه‌ای ثبت نشده
                </p>
              ) : (
                <ul className="mt-3 space-y-5 pb-6">
                  {monthData.sortedCategories.map(({ category, amountRial }) => {
                    const pct = Math.max(0, Math.min(100, (amountRial / monthData.maxCat) * 100));
                    return (
                      <li key={category.id}>
                        <div className="flex items-center gap-3">
                          <CategoryGlyph iconKey={category.iconKey} />
                          <span className="flex-1 text-[15px] text-[var(--on-surface)]">
                            {category.name}
                          </span>
                          <span className="text-[13px] font-medium text-[var(--on-surface)] tabular-nums">
                            {formatMoney(amountRial, settings.displayUnit)}
                          </span>
                        </div>
                        <div className="mt-2 h-1 w-full bg-[var(--surface-container-high)]">
                          <div
                            className="h-1 bg-[var(--on-surface-variant)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}

        {screen.name === 'detail' && (
          <div className="px-4 py-4 pb-8">
            {!detailItem ? (
              <p className="text-[15px] text-[var(--on-surface-variant)]">تراکنش پیدا نشد</p>
            ) : (
              <>
                {(() => {
                  const parts = formatMoneyParts(detailItem.amountRial, settings.displayUnit);
                  return (
                    <p
                      className={`flex items-baseline gap-1.5 text-[28px] font-medium leading-[36px] tabular-nums ${
                        detailItem.direction === 'CREDIT'
                          ? 'text-[var(--accent)]'
                          : 'text-[var(--on-surface)]'
                      }`}
                    >
                      <span dir="ltr">
                        {detailItem.direction === 'CREDIT' ? '+' : '−'}
                        {parts.number}
                      </span>
                      <span>{parts.unitLabel}</span>
                    </p>
                  );
                })()}
                <p className="mt-1 text-[15px] text-[var(--on-surface-variant)]">
                  {detailItem.merchantLabel}
                </p>

                <dl className="mt-6 divide-y divide-[var(--outline-variant)] border-y border-[var(--outline-variant)]">
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-[13px] text-[var(--on-surface-variant)]">نوع</dt>
                    <dd className="text-[15px] text-[var(--on-surface)]">
                      {detailItem.direction === 'CREDIT' ? 'واریز' : 'برداشت'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-[13px] text-[var(--on-surface-variant)]">بانک</dt>
                    <dd className="text-[15px] text-[var(--on-surface)]">{detailItem.bankName}</dd>
                  </div>
                  {detailItem.accountMask && (
                    <div className="flex items-center justify-between py-2.5">
                      <dt className="text-[13px] text-[var(--on-surface-variant)]">حساب یا کارت</dt>
                      <dd className="font-mono-code text-[13px] text-[var(--on-surface)]" dir="ltr">
                        {detailItem.accountMask}
                      </dd>
                    </div>
                  )}
                  {detailItem.balanceRial !== null && (
                    <div className="flex items-center justify-between py-2.5">
                      <dt className="text-[13px] text-[var(--on-surface-variant)]">مانده</dt>
                      <dd className="text-[15px] text-[var(--on-surface)] tabular-nums">
                        {formatMoney(detailItem.balanceRial, settings.displayUnit)}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-[13px] text-[var(--on-surface-variant)]">زمان</dt>
                    <dd className="text-[15px] text-[var(--on-surface)] tabular-nums">
                      {formatJalaliFull(timestampToJalali(detailItem.timestamp))} ·{' '}
                      {formatTimePersian(detailItem.timestamp)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-[13px] text-[var(--on-surface-variant)]">فرستنده</dt>
                    <dd className="font-mono-code text-[13px] text-[var(--on-surface)]" dir="ltr">
                      {detailItem.sender}
                    </dd>
                  </div>
                </dl>

                <div className="mt-6">
                  <p className="text-[13px] font-medium text-[var(--on-surface-variant)]">
                    دسته‌بندی
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {categories.map((cat) => {
                      const selected = cat.id === detailItem.categoryId;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => onUpdateCategory(detailItem.id, cat.id)}
                          className={`rounded-[8px] border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                            selected
                              ? 'border-[var(--accent)] bg-[var(--accent-container)] text-[var(--accent)]'
                              : 'border-[var(--outline-variant)] bg-[var(--surface)] text-[var(--on-surface)] hover:border-[var(--outline)]'
                          }`}
                        >
                          {cat.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-6">
                  <p className="text-[13px] font-medium text-[var(--on-surface-variant)]">
                    متن پیامک
                  </p>
                  <pre
                    dir="ltr"
                    className="mt-2 select-text whitespace-pre-wrap bg-[var(--surface-container)] p-3 font-mono-code text-[13px] leading-5 text-[var(--on-surface)]"
                  >
                    {detailItem.rawSmsBody}
                  </pre>
                </div>

                <div className="mt-6 border-t border-[var(--outline-variant)] pt-3">
                  <button
                    type="button"
                    onClick={() => setShowDeleteDialog(true)}
                    className="px-1 py-2 text-[13px] font-medium text-[var(--danger)] hover:opacity-80"
                  >
                    حذف تراکنش
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {screen.name === 'settings' && (
          <div className="divide-y divide-[var(--outline-variant)]">
            <div className="flex items-center justify-between gap-4 px-4 py-4">
              <div>
                <p className="text-[15px] text-[var(--on-surface)]">واحد نمایش</p>
                <p className="text-[13px] text-[var(--on-surface-variant)]">
                  {settings.displayUnit === 'TOMAN' ? 'تومان' : 'ریال'}
                </p>
              </div>
              <div className="flex items-center rounded-[8px] border border-[var(--outline-variant)] bg-[var(--surface-container)] p-0.5">
                <button
                  type="button"
                  onClick={() => toggleCurrency('TOMAN')}
                  className={`rounded-[6px] px-3 py-1.5 text-[13px] font-medium transition-colors ${
                    settings.displayUnit === 'TOMAN'
                      ? 'bg-[var(--surface)] text-[var(--on-surface)]'
                      : 'text-[var(--on-surface-variant)]'
                  }`}
                >
                  تومان
                </button>
                <button
                  type="button"
                  onClick={() => toggleCurrency('RIAL')}
                  className={`rounded-[6px] px-3 py-1.5 text-[13px] font-medium transition-colors ${
                    settings.displayUnit === 'RIAL'
                      ? 'bg-[var(--surface)] text-[var(--on-surface)]'
                      : 'text-[var(--on-surface-variant)]'
                  }`}
                >
                  ریال
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 px-4 py-4">
              <span className="text-[15px] text-[var(--on-surface)]">
                دکمه‌های دسته‌بندی در اعلان
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.notificationCategoryButtons}
                aria-label="دکمه‌های دسته‌بندی در اعلان"
                onClick={() =>
                  onUpdateSettings({
                    notificationCategoryButtons: !settings.notificationCategoryButtons,
                  })
                }
                className={`relative h-6 w-11 shrink-0 rounded-[8px] border transition-colors ${
                  settings.notificationCategoryButtons
                    ? 'border-[var(--accent)] bg-[var(--accent)]'
                    : 'border-[var(--outline)] bg-[var(--surface-container-high)]'
                }`}
              >
                <span
                  className={`block h-4 w-4 rounded-[4px] bg-[var(--surface)] transition-transform ${
                    settings.notificationCategoryButtons ? '-translate-x-5' : '-translate-x-1'
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowRationaleDialog(true)}
              className="flex w-full flex-col items-start px-4 py-4 text-right hover:bg-[var(--surface-container)]"
            >
              <span className="text-[15px] text-[var(--on-surface)]">اسکن دوباره پیام‌ها</span>
              <span className="text-[13px] text-[var(--on-surface-variant)] tabular-nums">
                پیام‌های نادیده گرفته‌شده: {formatPersianNumber(ignoredCount)}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="flex w-full flex-col items-start px-4 py-4 text-right hover:bg-[var(--surface-container)]"
            >
              <span className="text-[15px] text-[var(--on-surface)]">خروجی CSV</span>
              {exportStatus && (
                <span className="mt-1 text-[13px] text-[var(--on-surface-variant)]" dir="auto">
                  {exportStatus}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowClearDialog(true)}
              className="flex w-full items-center px-4 py-4 text-right text-[15px] text-[var(--danger)] hover:bg-[var(--surface-container)]"
            >
              پاک کردن همه داده‌ها
            </button>
          </div>
        )}
      </div>

      {/* In-frame dialogs */}
      {showRationaleDialog && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40 p-6">
          <div className="w-full max-w-[300px] border border-[var(--outline)] bg-[var(--surface)] p-5">
            <p className="text-[15px] leading-6 text-[var(--on-surface)]">
              برای ثبت خودکار تراکنش‌ها روی دستگاه، دسترسی خواندن و دریافت پیامک لازم است
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRationaleDialog(false)}
                className="px-3 py-2 text-[13px] font-medium text-[var(--on-surface-variant)]"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowRationaleDialog(false);
                  onNavigate({ name: 'ledger' });
                  onRequestScan();
                }}
                className="rounded-[8px] bg-[var(--accent)] px-4 py-2 text-[13px] font-medium text-[var(--on-accent)]"
              >
                ادامه
              </button>
            </div>
          </div>
        </div>
      )}

      {showDeleteDialog && detailItem && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40 p-6">
          <div className="w-full max-w-[300px] border border-[var(--outline)] bg-[var(--surface)] p-5">
            <p className="text-[15px] text-[var(--on-surface)]">این تراکنش حذف شود؟</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteDialog(false)}
                className="px-3 py-2 text-[13px] font-medium text-[var(--on-surface-variant)]"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDeleteDialog(false);
                  onDeleteTransaction(detailItem.id);
                }}
                className="px-3 py-2 text-[13px] font-medium text-[var(--danger)]"
              >
                حذف
              </button>
            </div>
          </div>
        </div>
      )}

      {showClearDialog && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40 p-6">
          <div className="w-full max-w-[300px] border border-[var(--outline)] bg-[var(--surface)] p-5">
            <p className="text-[15px] text-[var(--on-surface)]">
              تمام تراکنش‌ها و لاگ‌های محلی پاک شوند؟
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowClearDialog(false)}
                className="px-3 py-2 text-[13px] font-medium text-[var(--on-surface-variant)]"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowClearDialog(false);
                  onClearAllData();
                }}
                className="px-3 py-2 text-[13px] font-medium text-[var(--danger)]"
              >
                پاک کردن
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
