import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { GLOSSARY, type GlossaryEntry } from '../../content/glossary';
import { Icon } from './Brand';

/** One regex for every phrasing, longest first so "main bus" wins over shorter matches. */
const ENTRY_BY_PHRASE = new Map<string, GlossaryEntry>();
for (const entry of GLOSSARY) for (const phrase of entry.match) ENTRY_BY_PHRASE.set(phrase.toLowerCase(), entry);
const PHRASES = [...ENTRY_BY_PHRASE.keys()].sort((a, b) => b.length - a.length);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const TERM_PATTERN = new RegExp(`\\b(${PHRASES.map(escape).join('|')})\\b`, 'gi');

/**
 * Underlines glossary terms in a sentence. Only the first mention of each
 * term is linked, so a paragraph doesn't turn into a wall of underlines.
 */
export function linkTerms(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const seen = new Set<string>();
  let last = 0;
  for (const match of text.matchAll(TERM_PATTERN)) {
    const entry = ENTRY_BY_PHRASE.get(match[0].toLowerCase());
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id);
    out.push(text.slice(last, match.index));
    out.push(<Term key={`${entry.id}-${match.index}`} entry={entry}>{match[0]}</Term>);
    last = match.index! + match[0].length;
  }
  out.push(text.slice(last));
  return out;
}

const TIP_WIDTH = 280;

/**
 * A term with a hover/focus definition. The tooltip is portaled to <body>
 * with fixed positioning so scrolling panels can't clip it.
 */
export function Term({ entry, children }: { entry: GlossaryEntry; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean } | null>(null);

  const show = () => {
    const r = ref.current!.getBoundingClientRect();
    const left = Math.min(Math.max(8, r.left + r.width / 2 - TIP_WIDTH / 2), window.innerWidth - TIP_WIDTH - 8);
    const above = r.bottom + 150 > window.innerHeight;
    setPos({ left, top: above ? r.top - 8 : r.bottom + 8, above });
  };

  return (
    <>
      <span
        ref={ref}
        className="term"
        tabIndex={0}
        onMouseEnter={show}
        onMouseLeave={() => setPos(null)}
        onFocus={show}
        onBlur={() => setPos(null)}
      >
        {children}
      </span>
      {pos &&
        createPortal(
          <div
            className={`term-tip ${pos.above ? 'above' : ''}`}
            style={{ left: pos.left, top: pos.top, width: TIP_WIDTH }}
            role="tooltip"
          >
            <strong>{entry.term}</strong>
            <span>{entry.definition}</span>
            {entry.example && <em>{entry.example}</em>}
          </div>,
          document.body,
        )}
    </>
  );
}

/** Searchable list of every term, opened from the panel header or the pause menu. */
export function GlossaryPanel({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...GLOSSARY].sort((a, b) => a.term.localeCompare(b.term));
    return q ? list.filter((e) => `${e.term} ${e.definition}`.toLowerCase().includes(q)) : list;
  }, [query]);

  return (
    <div className="glossary-backdrop" onClick={onClose}>
      <div className="glossary surface ticked" role="dialog" aria-label="Glossary" onClick={(e) => e.stopPropagation()}>
        <div className="section-title">
          <span className="overline">Glossary · {GLOSSARY.length} terms</span>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close glossary"><Icon.Close /></button>
        </div>
        <input
          className="glossary-search"
          placeholder="Search, e.g. resistance"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
        <dl className="glossary-list">
          {entries.map((e) => (
            <div key={e.id}>
              <dt>{e.term}</dt>
              <dd>
                {e.definition}
                {e.example && <em>{e.example}</em>}
              </dd>
            </div>
          ))}
          {entries.length === 0 && <p className="dim">No matching terms.</p>}
        </dl>
      </div>
    </div>
  );
}
