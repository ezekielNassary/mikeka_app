import { useMemo, useState } from 'react';

const normTeam = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const marketLabel = (m) => `${m.name}${m.specifier ? ' ' + m.specifier : ''}`;

const findEvent = (tournaments, pick) => {
  if (!pick) return null;
  const id = String(pick.eventId ?? pick.matchKey ?? '');
  if (id) {
    for (const t of tournaments || []) {
      for (const e of t.events || []) {
        if (String(e.eventId) === id) return e;
      }
    }
  }
  const h = normTeam(pick.homeTeam);
  const a = normTeam(pick.awayTeam);
  for (const t of tournaments || []) {
    for (const e of t.events || []) {
      if (normTeam(e.homeTeam) === h && normTeam(e.awayTeam) === a) return e;
    }
  }
  return null;
};

export default function EditPickDialog({ open, pick, tournaments = [], onClose, onSave }) {
  const event = useMemo(() => findEvent(tournaments, pick), [tournaments, pick]);
  const markets = event?.markets || [];

  const [sel, setSel] = useState(() => {
    let market = markets.find(
      (m) => String(m.marketId) === String(pick?.marketId) && String(m.specifier || '') === String(pick?.specifier || '')
    );
    if (!market && pick?.market) market = markets.find((m) => marketLabel(m) === pick.market);
    const outcome = market?.outcomes?.find((o) => String(o.outcomeId) === String(pick?.outcomeId))
      || market?.outcomes?.find((o) => o.desc === pick?.outcome);
    return {
      marketId: market?.marketId ?? pick?.marketId,
      outcomeId: outcome?.outcomeId ?? pick?.outcomeId,
      specifier: market?.specifier ?? pick?.specifier ?? '',
    };
  });

  if (!open || !pick) return null;

  const save = () => {
    const market = markets.find(
      (m) => String(m.marketId) === String(sel.marketId) && String(m.specifier || '') === String(sel.specifier || '')
    );
    const outcome = market?.outcomes?.find((o) => String(o.outcomeId) === String(sel.outcomeId));
    if (!market || !outcome) return;
    onSave({
      ...pick,
      market: marketLabel(market),
      outcome: outcome.desc,
      odds: Number(outcome.odds),
      probability: Number(outcome.probability),
      marketId: market.marketId,
      outcomeId: outcome.outcomeId,
      specifier: market.specifier || '',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-3">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 shadow-2xl flex flex-col">
        <header className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-ink-700">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-100">Edit Pick</h2>
            <p className="text-xs text-slate-500 truncate">{pick.homeTeam} vs {pick.awayTeam}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-ink-800 text-slate-400 flex items-center justify-center cursor-pointer shrink-0" aria-label="Close">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3 space-y-3">
          {markets.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-10">
              Live markets for this match are not available right now.
            </p>
          ) : (
            markets.map((m, idx) => (
              <div key={`${m.marketId}-${m.specifier}-${idx}`}>
                <p className="text-[11px] text-slate-400 mb-1 truncate">{marketLabel(m)}</p>
                <div className="flex flex-wrap gap-1.5">
                  {(m.outcomes || []).map((o, i) => {
                    const active = String(sel.marketId) === String(m.marketId)
                      && String(sel.outcomeId) === String(o.outcomeId)
                      && String(sel.specifier || '') === String(m.specifier || '');
                    return (
                      <button
                        key={i}
                        onClick={() => setSel({ marketId: m.marketId, outcomeId: o.outcomeId, specifier: m.specifier || '' })}
                        className={`rounded-lg border px-2.5 py-1 text-left transition-colors cursor-pointer ${active ? 'border-emerald-400 text-emerald-400 bg-emerald-400/10' : 'border-ink-700 text-slate-300 hover:bg-ink-800'}`}
                      >
                        <span className="text-xs">{o.desc}</span>{' '}
                        <span className="text-xs font-bold tabular-nums">@{Number(o.odds).toFixed(2)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <footer className="border-t border-ink-700 px-4 sm:px-5 py-3 flex items-center justify-end gap-2">
          <button onClick={onClose} className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-400 hover:text-slate-200 cursor-pointer">Cancel</button>
          <button onClick={save} disabled={markets.length === 0} className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-ink-950 font-bold px-4 py-2 text-sm cursor-pointer">Update Pick</button>
        </footer>
      </div>
    </div>
  );
}
