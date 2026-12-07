import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, ArrowRight } from "lucide-react";
import { navItemPath } from "../layout/navConfig";
import "./ui.css";

// Lightweight fuzzy match: every query char must appear in order.
const fuzzy = (text, q) => {
  let i = 0;
  const t = text.toLowerCase();
  for (const ch of q.toLowerCase()) {
    i = t.indexOf(ch, i);
    if (i === -1) return false;
    i += 1;
  }
  return true;
};

function CommandPalette({ open, onClose, sections }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const items = useMemo(
    () =>
      sections.flatMap((s) =>
        s.items.map((item) => ({ ...item, section: s.label }))
      ),
    [sections]
  );

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return items;
    return items.filter(
      (i) => fuzzy(i.name, q) || fuzzy(i.section, q)
    );
  }, [items, query]);

  // Reset + focus when opened (deferred to satisfy set-state-in-effect)
  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => {
      setQuery("");
      setIndex(0);
      inputRef.current?.focus();
    }, 0);
    return () => clearTimeout(id);
  }, [open]);

  // Clamp selection into range without an extra render pass
  const activeIndex = Math.min(index, Math.max(filtered.length - 1, 0));

  // Scroll active item into view
  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-idx="${activeIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  if (!open) return null;

  const go = (item) => {
    const path = navItemPath(item);
    if (path) navigate(path);
    onClose();
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((i) => {
        const len = filtered.length;
        return len ? (Math.min(i, len - 1) + 1) % len : 0;
      });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((i) => {
        const len = filtered.length;
        return len ? (Math.min(i, len - 1) - 1 + len) % len : 0;
      });
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filtered[activeIndex]) go(filtered[activeIndex]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      className="ui-cmdk-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        className="ui-cmdk"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
      >
        <div className="ui-cmdk__search">
          <Search size={16} strokeWidth={1.75} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search pages…"
            aria-label="Search pages"
            aria-controls="ui-cmdk-list"
            aria-activedescendant={filtered[activeIndex] ? `cmdk-${activeIndex}` : undefined}
          />
          <kbd>Esc</kbd>
        </div>

        <ul className="ui-cmdk__list" id="ui-cmdk-list" role="listbox" ref={listRef}>
          {filtered.length === 0 && (
            <li className="ui-cmdk__empty">No matching pages.</li>
          )}
          {filtered.map((item, i) => {
            const Icon = item.icon;
            return (
              <li key={item.name} role="option" aria-selected={i === index}>
                <button
                  id={`cmdk-${i}`}
                  data-idx={i}
                  className={`ui-cmdk__item ${i === index ? "active" : ""}`}
                  onMouseEnter={() => setIndex(i)}
                  onClick={() => go(item)}
                >
                  <span className="ui-cmdk__icon">
                    <Icon size={15} strokeWidth={1.75} />
                  </span>
                  <span className="ui-cmdk__name">{item.name}</span>
                  <span className="ui-cmdk__section">{item.section}</span>
                  <ArrowRight size={13} strokeWidth={1.75} className="ui-cmdk__arrow" />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="ui-cmdk__footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd>Enter</kbd> open</span>
          <span><kbd>Esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}

export default CommandPalette;
