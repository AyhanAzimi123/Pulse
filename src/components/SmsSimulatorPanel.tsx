import { useState } from 'react';
import { SIMULATOR_PRESETS } from '../pulse/seedData';

interface SmsSimulatorPanelProps {
  lastOutcomeText: string | null;
  onSimulateSms: (sender: string, body: string) => void;
}

export function SmsSimulatorPanel({
  lastOutcomeText,
  onSimulateSms,
}: SmsSimulatorPanelProps) {
  const [sender, setSender] = useState(SIMULATOR_PRESETS[0].sender);
  const [body, setBody] = useState(SIMULATOR_PRESETS[0].body);

  return (
    <section className="mt-6 border border-[var(--outline-variant)] bg-[var(--surface-container)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[13px] font-medium text-[var(--on-surface)]">
          Test Incoming SMS Parser
        </h3>
        <div className="flex flex-wrap items-center gap-1.5" dir="rtl">
          {SIMULATOR_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setSender(preset.sender);
                setBody(preset.body);
              }}
              className="rounded-[8px] border border-[var(--outline-variant)] bg-[var(--surface)] px-2.5 py-1 text-[12px] text-[var(--on-surface-variant)] transition-colors hover:border-[var(--outline)] hover:text-[var(--on-surface)] whitespace-nowrap"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 space-y-2.5">
        <div>
          <label
            htmlFor="sim-sender"
            className="block text-[12px] text-[var(--on-surface-variant)]"
          >
            Sender
          </label>
          <input
            id="sim-sender"
            type="text"
            value={sender}
            onChange={(e) => setSender(e.target.value)}
            className="mt-1 w-full rounded-[8px] border border-[var(--outline-variant)] bg-[var(--surface)] px-3 py-1.5 font-mono-code text-[13px] text-[var(--on-surface)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="sim-body"
            className="block text-[12px] text-[var(--on-surface-variant)]"
          >
            Message body
          </label>
          <textarea
            id="sim-body"
            dir="rtl"
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="mt-1 w-full resize-none rounded-[8px] border border-[var(--outline-variant)] bg-[var(--surface)] px-3 py-2 text-[13px] leading-5 text-[var(--on-surface)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-[12px] text-[var(--on-surface-variant)]">
            {lastOutcomeText ?? 'Runs SmsFilter, sender verification, and deduplication.'}
          </p>
          <button
            type="button"
            onClick={() => onSimulateSms(sender, body)}
            className="shrink-0 rounded-[8px] bg-[var(--accent)] px-4 py-1.5 text-[13px] font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90 whitespace-nowrap"
          >
            Receive SMS
          </button>
        </div>
      </div>
    </section>
  );
}
