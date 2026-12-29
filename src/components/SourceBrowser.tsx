import { useMemo, useState } from 'react';
import { Check, Copy, FileCode2, Search } from 'lucide-react';
import { ANDROID_PROJECT_FILES, AndroidSourceFile } from '../pulse/androidFiles';

export function SourceBrowser() {
  const [query, setQuery] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>(
    ANDROID_PROJECT_FILES.find((f) => f.path.endsWith('AndroidManifest.xml'))?.path ??
      ANDROID_PROJECT_FILES[0]?.path ??
      '',
  );
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const duplicateBasenames = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of ANDROID_PROJECT_FILES) {
      const base = f.path.split('/').pop() ?? f.path;
      counts.set(base, (counts.get(base) ?? 0) + 1);
    }
    return counts;
  }, []);

  const filteredFiles = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return ANDROID_PROJECT_FILES;
    return ANDROID_PROJECT_FILES.filter(
      (f) =>
        f.path.toLowerCase().includes(trimmed) ||
        f.group.toLowerCase().includes(trimmed),
    );
  }, [query]);

  const groupedFiles = useMemo(() => {
    const groups = new Map<string, AndroidSourceFile[]>();
    for (const file of filteredFiles) {
      const list = groups.get(file.group);
      if (list) list.push(file);
      else groups.set(file.group, [file]);
    }
    return Array.from(groups.entries());
  }, [filteredFiles]);

  const activeFile = useMemo(
    () =>
      ANDROID_PROJECT_FILES.find((f) => f.path === selectedPath) ??
      filteredFiles[0] ??
      null,
    [selectedPath, filteredFiles],
  );

  const lines = useMemo(
    () => (activeFile ? activeFile.content.replace(/\n$/, '').split('\n') : []),
    [activeFile],
  );

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      window.setTimeout(() => {
        setCopiedPath((prev) => (prev === activeFile.path ? null : prev));
      }, 1500);
    } catch {
      // Ignore clipboard denial in restricted iframe contexts.
    }
  };

  return (
    <div className="flex h-full min-h-[620px] flex-col border border-[var(--outline-variant)] bg-[var(--surface)] lg:flex-row">
      {/* File Tree */}
      <aside className="flex w-full shrink-0 flex-col border-b border-[var(--outline-variant)] bg-[var(--surface-container)] lg:w-[232px] lg:border-r lg:border-b-0">
        <div className="border-b border-[var(--outline-variant)] p-3">
          <div className="relative">
            <Search
              size={15}
              strokeWidth={1.75}
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--on-surface-variant)]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter files"
              aria-label="Filter Android project files"
              className="w-full rounded-[8px] border border-[var(--outline-variant)] bg-[var(--surface)] py-1.5 pr-3 pl-8 text-[13px] text-[var(--on-surface)] placeholder:text-[var(--on-surface-variant)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <p className="mt-2 text-[12px] text-[var(--on-surface-variant)] tabular-nums">
            {ANDROID_PROJECT_FILES.length} source files · zero placeholders
          </p>
        </div>

        <nav
          aria-label="Android project files"
          className="pulse-scroll max-h-[260px] flex-1 overflow-y-auto py-2 lg:max-h-[680px]"
        >
          {groupedFiles.map(([groupName, files]) => (
            <div key={groupName} className="mb-3">
              <p className="px-3 py-1 text-[12px] font-medium text-[var(--on-surface-variant)]">
                {groupName}
              </p>
              <ul>
                {files.map((file) => {
                  const parts = file.path.split('/');
                  const base = parts[parts.length - 1] ?? file.path;
                  const parent = parts.length > 1 ? parts[parts.length - 2] : '';
                  const displayName =
                    (duplicateBasenames.get(base) ?? 0) > 1 && parent
                      ? `${parent}/${base}`
                      : base;
                  const active = activeFile?.path === file.path;
                  return (
                    <li key={file.path}>
                      <button
                        type="button"
                        onClick={() => setSelectedPath(file.path)}
                        title={file.path}
                        className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] transition-colors ${
                          active
                            ? 'bg-[var(--accent-container)] font-medium text-[var(--accent)]'
                            : 'text-[var(--on-surface)] hover:bg-[var(--surface-container-high)]'
                        }`}
                      >
                        <FileCode2 size={14} strokeWidth={1.75} className="shrink-0 opacity-70" />
                        <span className="truncate font-mono-code text-[12px]">{displayName}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      {/* Code Viewer */}
      <div className="flex min-w-0 flex-1 flex-col bg-[var(--surface)]">
        {activeFile ? (
          <>
            <div className="flex items-center justify-between gap-3 border-b border-[var(--outline-variant)] px-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate font-mono-code text-[13px] font-medium text-[var(--on-surface)]">
                  {activeFile.path}
                </p>
                <p className="text-[12px] text-[var(--on-surface-variant)] tabular-nums">
                  {lines.length} lines · {activeFile.language}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="flex shrink-0 items-center gap-1.5 rounded-[8px] border border-[var(--outline-variant)] bg-[var(--surface)] px-3 py-1.5 text-[13px] font-medium text-[var(--on-surface)] transition-colors hover:border-[var(--outline)] whitespace-nowrap"
              >
                {copiedPath === activeFile.path ? (
                  <>
                    <Check size={14} strokeWidth={1.75} />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy size={14} strokeWidth={1.75} />
                    Copy
                  </>
                )}
              </button>
            </div>

            <div className="pulse-scroll flex-1 overflow-auto bg-[var(--surface)] p-3 lg:max-h-[680px]">
              <table className="w-full border-collapse font-mono-code text-[11.5px] leading-[1.6]">
                <tbody>
                  {lines.map((line, index) => (
                    <tr key={index}>
                      <td className="w-9 select-none pr-3 text-right align-top text-[var(--on-surface-variant)] opacity-60 tabular-nums">
                        {index + 1}
                      </td>
                      <td className="whitespace-pre text-[var(--on-surface)]">{line || ' '}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-8 text-[14px] text-[var(--on-surface-variant)]">
            No matching files
          </div>
        )}
      </div>
    </div>
  );
}
