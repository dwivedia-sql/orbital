import { useState } from 'react';
import type { DiagramPart, TransferQuestion } from '../../missions/types';
import { useMission } from '../../state/missionStore';
import { linkTerms } from '../common/Glossary';

/**
 * "Try it on a new circuit": three diagnosis questions about circuits the
 * player has never seen, on the results page. A wrong pick explains why and
 * is crossed out; only first picks count toward the summary.
 */
export function TransferQuiz() {
  const questions = useMission((s) => s.def.transfer);
  const [firstTry, setFirstTry] = useState<Record<string, boolean>>({});
  const answered = Object.keys(firstTry).length;
  const right = Object.values(firstTry).filter(Boolean).length;

  return (
    <section className="surface debrief-card debrief-wide transfer" aria-label="Try it on a new circuit">
      <div className="section-title">
        <span className="overline">Try it on a new circuit</span>
        <span className="mono dim" data-testid="transfer-summary">
          {answered === questions.length ? `${right} of ${questions.length} right the first time` : `${answered} of ${questions.length} answered`}
        </span>
      </div>
      <p className="transfer-intro">
        Can you use the same method on circuits you have never seen? These are not part of your score.
      </p>
      <div className="transfer-grid">
        {questions.map((q, i) => (
          <TransferCard
            key={q.id}
            question={q}
            number={i + 1}
            onFirstAnswer={(correct) => setFirstTry((f) => (q.id in f ? f : { ...f, [q.id]: correct }))}
          />
        ))}
      </div>
    </section>
  );
}

function TransferCard({ question, number, onFirstAnswer }: { question: TransferQuestion; number: number; onFirstAnswer: (correct: boolean) => void }) {
  const [tried, setTried] = useState<number[]>([]);
  const solved = tried.some((i) => question.options[i]!.correct);
  const last = tried.length > 0 ? question.options[tried[tried.length - 1]!] : undefined;

  return (
    <article className="transfer-card">
      <span className="overline">New circuit {number}</span>
      <MiniCircuit question={question} />
      <p className="transfer-setup">{linkTerms(question.setup)}</p>
      <p className="transfer-prompt">{question.prompt}</p>
      <div className="transfer-options" role="group" aria-label={question.prompt}>
        {question.options.map((o, i) => (
          <button
            key={o.label}
            className={`btn btn-secondary btn-sm transfer-option ${tried.includes(i) && o.correct ? 'right' : ''}`}
            disabled={solved || tried.includes(i)}
            onClick={() => {
              if (tried.length === 0) onFirstAnswer(o.correct);
              setTried((t) => [...t, i]);
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
      {last && (
        <p className={`transfer-feedback ${last.correct ? 'right' : ''}`} role="status">
          {last.correct ? last.why : `Not quite. ${last.why} Try again.`}
        </p>
      )}
    </article>
  );
}

/** A small circuit drawing with the measured reading next to each part. */
function MiniCircuit({ question }: { question: TransferQuestion }) {
  const d = question.diagram;
  const parts = d.kind === 'series' ? [...d.top, d.bottom] : d.branches;
  const summary = `${d.battery} battery. ${parts.map((p) => `${p.label}${p.reading ? `: ${p.reading}` : p.lit ? ': lit' : ': dark'}`).join('. ')}.`;

  return (
    <svg className="mini-circuit" viewBox="-16 0 376 172" role="img" aria-label={summary}>
      {d.kind === 'series' ? (
        <>
          <rect x={40} y={30} width={280} height={110} className="mc-wire" />
          <Battery x={40} y={85} label={d.battery} />
          <Part part={d.top[0]} x={125} y={30} readingBelow />
          <Part part={d.top[1]} x={235} y={30} readingBelow />
          <Part part={d.bottom} x={180} y={140} readingBelow={false} />
        </>
      ) : (
        <>
          <path d="M40 30 H280 M40 140 H280 M40 30 V140 M170 30 V140 M280 30 V140" className="mc-wire" />
          <Battery x={40} y={85} label={d.battery} />
          <Part part={d.branches[0]} x={170} y={85} labelRight />
          <Part part={d.branches[1]} x={280} y={85} labelRight />
        </>
      )}
    </svg>
  );
}

function Battery({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g>
      <rect x={x - 12} y={y - 10} width={24} height={20} className="mc-gap" />
      <line x1={x - 12} y1={y - 5} x2={x + 12} y2={y - 5} className="mc-sym" />
      <line x1={x - 6} y1={y + 5} x2={x + 6} y2={y + 5} className="mc-sym" />
      <text x={x - 18} y={y + 4} textAnchor="end" className="mc-label">{label}</text>
    </g>
  );
}

function Part({ part, x, y, readingBelow, labelRight = false }: { part: DiagramPart; x: number; y: number; readingBelow?: boolean; labelRight?: boolean }) {
  const symbol =
    part.symbol === 'box' ? (
      <rect x={x - 22} y={y - 10} width={44} height={20} className="mc-part" />
    ) : (
      <g>
        <circle cx={x} cy={y} r={14} className={`mc-part ${part.lit ? 'mc-lit' : ''}`} />
        {part.symbol === 'bulb' ? (
          <path d={`M${x - 9} ${y - 9} L${x + 9} ${y + 9} M${x + 9} ${y - 9} L${x - 9} ${y + 9}`} className="mc-sym" />
        ) : (
          <text x={x} y={y + 5} textAnchor="middle" className="mc-label mc-m">M</text>
        )}
      </g>
    );

  if (labelRight) {
    return (
      <g>
        {symbol}
        <text x={x + 22} y={y - 2} className="mc-label">{part.label}</text>
        <text x={x + 22} y={y + 14} className="mc-reading">{part.lit ? 'lit' : 'dark'}</text>
      </g>
    );
  }
  const labelY = readingBelow ? y - 18 : y + 30;
  const readingY = readingBelow ? y + 28 : y - 20;
  return (
    <g>
      {symbol}
      <text x={x} y={labelY} textAnchor="middle" className="mc-label">{part.label}</text>
      {part.reading && <text x={x} y={readingY} textAnchor="middle" className="mc-reading">{part.reading}</text>}
    </g>
  );
}
