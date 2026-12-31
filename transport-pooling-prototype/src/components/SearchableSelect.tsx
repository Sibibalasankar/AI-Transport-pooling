import { useEffect, useMemo, useRef, useState } from "react";

interface SearchableSelectProps {
  ariaLabel: string;
  value: string;
  options: string[];
  allLabel: string;
  placeholder?: string;
  searchPlaceholder: string;
  emptyText: string;
  disabled?: boolean;
  loading?: boolean;
  onChange: (nextValue: string) => void;
}

export default function SearchableSelect({
  ariaLabel,
  value,
  options,
  allLabel,
  placeholder,
  searchPlaceholder,
  emptyText,
  disabled = false,
  loading = false,
  onChange,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery("");
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [open]);

  const filteredOptions = useMemo(() => {
    const clean = query.trim().toLowerCase();
    if (!clean) return options;
    return options.filter((opt) => opt.toLowerCase().includes(clean));
  }, [options, query]);

  const displayLabel = loading
    ? "Loading…"
    : value || placeholder || allLabel;

  return (
    <div className="searchable-select" ref={containerRef}>
      <button
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        className={`searchable-select-trigger${disabled ? " is-disabled" : ""}`}
        disabled={disabled}
        title={displayLabel}
        type="button"
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
      >
        <span className="searchable-select-value">{displayLabel}</span>
        <span aria-hidden="true" className="searchable-select-caret">
          ▾
        </span>
      </button>

      {open && !disabled && (
        <div className="searchable-select-menu" role="listbox" aria-label={ariaLabel}>
          <div className="searchable-select-search-wrap">
            <input
              ref={searchInputRef}
              aria-label={searchPlaceholder}
              className="searchable-select-search"
              placeholder={searchPlaceholder}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          <div className="searchable-select-options">
            {!query.trim() && (
              <button
                aria-selected={value === ""}
                className={`searchable-select-option${value === "" ? " is-selected" : ""}`}
                role="option"
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                {allLabel}
              </button>
            )}

            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => (
                <button
                  aria-selected={value === opt}
                  className={`searchable-select-option${value === opt ? " is-selected" : ""}`}
                  key={opt}
                  role="option"
                  type="button"
                  onClick={() => {
                    onChange(opt);
                    setOpen(false);
                  }}
                >
                  {opt}
                </button>
              ))
            ) : (
              <div className="searchable-select-empty">{emptyText}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
