import React, { useState, useEffect, useRef, useCallback } from "react";

export interface SearchResult {
  type: "note" | "task" | "conversation" | "document";
  id: string;
  title: string;
  excerpt: string;
}

interface CommandPaletteProps {
  token: string | null;
  onNavigate: (result: SearchResult) => void;
  onClose: () => void;
}

const TYPE_META: Record<
  SearchResult["type"],
  { icon: string; label: string; color: string }
> = {
  note: { icon: "📝", label: "Note", color: "var(--accent-color)" },
  task: { icon: "✅", label: "Task", color: "#34d399" },
  conversation: { icon: "💬", label: "Chat", color: "#f59e0b" },
  document: { icon: "📄", label: "Document", color: "#818cf8" },
};

export function CommandPalette({
  token,
  onNavigate,
  onClose,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const doSearch = useCallback(
    async (q: string) => {
      if (q.trim().length < 2) {
        setResults([]);
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const payload = await res.json();
          setResults(payload.data);
          setActiveIdx(0);
        }
      } catch {
        // silently ignore network errors in palette
      } finally {
        setIsLoading(false);
      }
    },
    [token],
  );

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(val), 300);
  };

  const handleSelect = (result: SearchResult) => {
    onNavigate(result);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      onClose();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, results.length - 1));
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    }
    if (e.key === "Enter" && results[activeIdx])
      handleSelect(results[activeIdx]);
  };

  // Dismiss on backdrop click
  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLDivElement).classList.contains("cmd-backdrop"))
      onClose();
  };

  return (
    <div className="cmd-backdrop" onMouseDown={handleBackdropClick}>
      <div
        className="cmd-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Search"
      >
        {/* Search Input */}
        <div className="cmd-input-row">
          <span className="cmd-search-icon">⌕</span>
          <input
            ref={inputRef}
            id="cmd-search-input"
            type="text"
            className="cmd-input"
            placeholder="Search notes, tasks, chats, documents…"
            value={query}
            onChange={handleQueryChange}
            onKeyDown={handleKeyDown}
            autoComplete="off"
            spellCheck={false}
          />
          {isLoading && <span className="cmd-spinner" />}
          <kbd className="cmd-esc-hint">ESC</kbd>
        </div>

        {/* Results */}
        {query.trim().length >= 2 && (
          <div className="cmd-results">
            {results.length === 0 && !isLoading ? (
              <div className="cmd-empty">
                No results for <strong>"{query}"</strong>
              </div>
            ) : (
              results.map((r, i) => {
                const meta = TYPE_META[r.type];
                return (
                  <div
                    key={`${r.type}-${r.id}`}
                    id={`cmd-result-${i}`}
                    className={`cmd-result-item ${i === activeIdx ? "active" : ""}`}
                    onMouseEnter={() => setActiveIdx(i)}
                    onMouseDown={() => handleSelect(r)}
                  >
                    <span className="cmd-result-icon">{meta.icon}</span>
                    <div className="cmd-result-body">
                      <span className="cmd-result-title">{r.title}</span>
                      {r.excerpt && (
                        <span className="cmd-result-excerpt">{r.excerpt}</span>
                      )}
                    </div>
                    <span
                      className="cmd-result-type-badge"
                      style={{ color: meta.color }}
                    >
                      {meta.label}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Footer hint */}
        <div className="cmd-footer">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> Navigate
          </span>
          <span>
            <kbd>↵</kbd> Open
          </span>
          <span>
            <kbd>Esc</kbd> Close
          </span>
        </div>
      </div>
    </div>
  );
}
