import { useEffect, useRef, useState } from 'react';
import { Download, Moon, Sun } from 'lucide-react';
import { ANDROID_PROJECT_FILES } from './pulse/androidFiles';
import { formatMoney } from './pulse/jalali';
import { computeBodyHash, isDuplicateTransaction, parseBankSms } from './pulse/parser';
import { buildSeedState, SAMPLE_INBOX_MESSAGES } from './pulse/seedData';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_CATEGORY_OTHER_ID,
  IgnoredSmsRecord,
  PulseSettings,
  TransactionRecord,
} from './pulse/types';
import { buildZipBytes } from './pulse/zip';
import {
  NotificationPreview,
  PreviewScreen,
  PulsePhonePreview,
  ScanState,
} from './components/PulsePhonePreview';
import { SmsSimulatorPanel } from './components/SmsSimulatorPanel';
import { SourceBrowser } from './components/SourceBrowser';

const INITIAL_SEED = buildSeedState();

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  const [mobileTab, setMobileTab] = useState<'preview' | 'source'>('preview');
  const [screen, setScreen] = useState<PreviewScreen>({ name: 'ledger' });
  const [transactions, setTransactions] = useState<TransactionRecord[]>(INITIAL_SEED.transactions);
  const [ignored, setIgnored] = useState<IgnoredSmsRecord[]>(INITIAL_SEED.ignored);
  const [settings, setSettings] = useState<PulseSettings>({
    displayUnit: 'TOMAN',
    notificationCategoryButtons: true,
  });
  const [scanState, setScanState] = useState<ScanState>({
    isScanning: false,
    processed: 0,
    total: 0,
  });
  const [notification, setNotification] = useState<NotificationPreview | null>(null);
  const [lastOutcomeText, setLastOutcomeText] = useState<string | null>(null);
  const nextIdRef = useRef(100);
  const scanTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    return () => {
      if (scanTimerRef.current !== null) {
        window.clearInterval(scanTimerRef.current);
      }
    };
  }, []);

  const handleDownloadZip = () => {
    const entries = ANDROID_PROJECT_FILES.map((file) => ({
      path: `Pulse/${file.path}`,
      content: file.content,
    }));
    const bytes = buildZipBytes(entries);
    const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
      type: 'application/zip',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'Pulse-Android.zip';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleSimulateSms = (sender: string, body: string) => {
    const now = Date.now();
    const bodyHash = computeBodyHash(sender, body);
    const result = parseBankSms({ sender, body, timestampMillis: now });

    if (result.kind === 'ignored') {
      const record: IgnoredSmsRecord = {
        id: nextIdRef.current++,
        sender: sender.trim(),
        bodyHash,
        reason: result.reason,
        timestamp: now,
      };
      setIgnored((prev) => [record, ...prev]);
      setLastOutcomeText(`Ignored and logged: ${result.reason}`);
      return;
    }

    const tx = result.transaction;
    if (isDuplicateTransaction(transactions, tx, bodyHash)) {
      setLastOutcomeText('Duplicate skipped (matching hash or 2-minute window).');
      return;
    }

    const newId = nextIdRef.current++;
    const newRecord: TransactionRecord = {
      id: newId,
      amountRial: tx.amountRial,
      direction: tx.direction,
      balanceRial: tx.balanceRial,
      bankName: tx.bankName,
      accountMask: tx.accountMask,
      merchantLabel: tx.merchantLabel,
      sender: tx.sender,
      timestamp: tx.timestampMillis,
      categoryId: DEFAULT_CATEGORY_OTHER_ID,
      rawSmsHash: bodyHash,
      rawSmsBody: body.trim(),
    };

    setTransactions((prev) => [newRecord, ...prev]);
    const sign = tx.direction === 'CREDIT' ? '+' : '−';
    setNotification({
      transactionId: newId,
      title: `\u200E${sign}${formatMoney(tx.amountRial, settings.displayUnit)}`,
      body: `${tx.bankName} · ${tx.merchantLabel}`,
    });
    setLastOutcomeText(`Parsed and stored · ${tx.direction} · ${tx.bankName}`);
  };

  const handleRequestScan = () => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
    }
    const total = SAMPLE_INBOX_MESSAGES.length;
    let index = 0;
    setScanState({ isScanning: true, processed: 0, total });

    scanTimerRef.current = window.setInterval(() => {
      index = Math.min(total, index + 4);
      setScanState({ isScanning: index < total, processed: index, total });
      if (index >= total) {
        if (scanTimerRef.current !== null) {
          window.clearInterval(scanTimerRef.current);
          scanTimerRef.current = null;
        }
        const seed = buildSeedState();
        setTransactions(seed.transactions);
        setIgnored(seed.ignored);
      }
    }, 180);
  };

  const handleUpdateCategory = (transactionId: number, categoryId: number) => {
    setTransactions((prev) =>
      prev.map((tx) => (tx.id === transactionId ? { ...tx, categoryId } : tx)),
    );
  };

  const handleQuickCategorize = (transactionId: number, categoryId: number) => {
    handleUpdateCategory(transactionId, categoryId);
    setNotification(null);
  };

  const handleDeleteTransaction = (transactionId: number) => {
    setTransactions((prev) => prev.filter((tx) => tx.id !== transactionId));
    setScreen({ name: 'ledger' });
  };

  const handleClearAllData = () => {
    setTransactions([]);
    setIgnored([]);
    setNotification(null);
    setScreen({ name: 'ledger' });
  };

  return (
    <div className="min-h-screen bg-[var(--surface)] text-[var(--on-surface)]">
      {/* Strict 3-zone top bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--outline-variant)] bg-[var(--surface)]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-8 px-4 lg:px-6">
          <a
            href="#top"
            className="text-[20px] font-medium text-[var(--on-surface)] whitespace-nowrap shrink-0"
          >
            Pulse
          </a>

          <nav className="hidden items-center gap-6 text-[13px] font-medium text-[var(--on-surface-variant)] md:flex">
            <button
              type="button"
              onClick={() => setScreen({ name: 'ledger' })}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                screen.name === 'ledger'
                  ? 'text-[var(--accent)]'
                  : 'hover:text-[var(--on-surface)]'
              }`}
            >
              Ledger
            </button>
            <button
              type="button"
              onClick={() => setScreen({ name: 'summary' })}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                screen.name === 'summary'
                  ? 'text-[var(--accent)]'
                  : 'hover:text-[var(--on-surface)]'
              }`}
            >
              Summary
            </button>
            <button
              type="button"
              onClick={() => setScreen({ name: 'settings' })}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                screen.name === 'settings'
                  ? 'text-[var(--accent)]'
                  : 'hover:text-[var(--on-surface)]'
              }`}
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:text-[var(--on-surface)]"
            >
              {darkMode ? <Sun size={15} strokeWidth={1.75} /> : <Moon size={15} strokeWidth={1.75} />}
              {darkMode ? 'Light' : 'Dark'}
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--outline-variant)] text-[var(--on-surface-variant)] md:hidden"
            >
              {darkMode ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
            </button>
            <button
              type="button"
              onClick={handleDownloadZip}
              className="flex items-center gap-2 rounded-[8px] bg-[var(--accent)] px-4 py-2 text-[13px] font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Download size={15} strokeWidth={1.75} />
              Download ZIP
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="mx-auto max-w-[1440px] px-4 py-6 lg:px-6">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4 border-b border-[var(--outline-variant)] pb-4">
          <div className="max-w-2xl">
            <h1 className="text-[20px] font-medium text-[var(--on-surface)]">
              Offline Iranian Bank SMS Expense Tracker
            </h1>
            <p className="mt-1 text-[13px] text-[var(--on-surface-variant)]">
              Kotlin · Jetpack Compose · Material 3 · Room · No INTERNET permission · Min SDK 26 · Target SDK 34
            </p>
          </div>
          <p className="text-[13px] text-[var(--on-surface-variant)] tabular-nums">
            {ANDROID_PROJECT_FILES.length} files · {transactions.length} active transactions ·{' '}
            {ignored.length} ignored SMS
          </p>
        </div>

        {/* Mobile pane switcher */}
        <div className="mb-4 flex rounded-[8px] border border-[var(--outline-variant)] bg-[var(--surface-container)] p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab('preview')}
            className={`flex-1 rounded-[6px] py-2 text-[13px] font-medium ${
              mobileTab === 'preview'
                ? 'bg-[var(--surface)] text-[var(--on-surface)]'
                : 'text-[var(--on-surface-variant)]'
            }`}
          >
            App Preview
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('source')}
            className={`flex-1 rounded-[6px] py-2 text-[13px] font-medium ${
              mobileTab === 'source'
                ? 'bg-[var(--surface)] text-[var(--on-surface)]'
                : 'text-[var(--on-surface-variant)]'
            }`}
          >
            Android Source
          </button>
        </div>

        {/* Two-column workbench */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className={`${mobileTab === 'preview' ? 'block' : 'hidden'} lg:col-span-4 lg:block`}>
            <PulsePhonePreview
              screen={screen}
              onNavigate={setScreen}
              transactions={transactions}
              categories={DEFAULT_CATEGORIES}
              ignoredCount={ignored.length}
              settings={settings}
              scanState={scanState}
              notification={notification}
              onDismissNotification={() => setNotification(null)}
              onQuickCategorize={handleQuickCategorize}
              onUpdateCategory={handleUpdateCategory}
              onDeleteTransaction={handleDeleteTransaction}
              onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
              onRequestScan={handleRequestScan}
              onClearAllData={handleClearAllData}
            />
            <SmsSimulatorPanel
              lastOutcomeText={lastOutcomeText}
              onSimulateSms={handleSimulateSms}
            />
          </div>

          <div className={`${mobileTab === 'source' ? 'block' : 'hidden'} lg:col-span-8 lg:block`}>
            <SourceBrowser />
          </div>
        </div>
      </main>
    </div>
  );
}
