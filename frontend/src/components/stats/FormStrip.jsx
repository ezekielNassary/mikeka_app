import Crest from './Crest.jsx';

const RESULT_CLS = {
  W: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  D: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  L: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
};

const RESULT_ROWS = [
  { key: 'W', label: 'Wins', dot: 'bg-emerald-500' },
  { key: 'D', label: 'Draws', dot: 'bg-slate-400' },
  { key: 'L', label: 'Losses', dot: 'bg-rose-500' },
];

const RESULT_TONE = {
  W: 'border-emerald-500/40 bg-emerald-500/10 hover:border-emerald-500/60',
  D: 'border-ink-700 bg-ink-850/50 hover:border-emerald-500/40',
  L: 'border-rose-500/40 bg-rose-500/10 hover:border-rose-500/60',
};

export function FormPill({ result, size = 24 }) {
  const cls = RESULT_CLS[result] || RESULT_CLS.D;
  return (
    <span
      className={`inline-flex items-center justify-center rounded-md border font-bold ${cls}`}
      style={{ width: size, height: size, fontSize: size * 0.44 }}
    >
      {result || '?'}
    </span>
  );
}

// Compact horizontal last-5 strip with both crests, score and result pill.
export default function FormStrip({ form = [], size = 24, onTeam }) {
  if (!form.length) return <span className="text-xs text-slate-500">No recent form</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {form.map((f, i) => {
        const usHome = !!f.home?.isUs;
        const them = usHome ? f.away : f.home;
        return (
          <button
            key={i}
            type="button"
            title={`${f.home?.name} ${f.score} ${f.away?.name}${f.league ? ` · ${f.league}` : ''}`}
            onClick={onTeam ? () => onTeam(them?.id, them?.name) : undefined}
            className={`flex items-center gap-1 rounded-lg border border-ink-700 bg-ink-850/60 px-1.5 py-1 ${onTeam ? 'cursor-pointer hover:border-emerald-500/40' : ''}`}
          >
            <Crest src={f.home?.logo} alt={f.home?.name} size={size - 8} className={usHome ? 'ring-1 ring-emerald-500/60' : ''} />
            <span className="tabular-nums text-[11px] font-semibold text-slate-300">{f.score}</span>
            <Crest src={f.away?.logo} alt={f.away?.name} size={size - 8} className={!usHome ? 'ring-1 ring-emerald-500/60' : ''} />
            <FormPill result={f.result} size={size} />
          </button>
        );
      })}
    </div>
  );
}

// Win/draw/loss percentage donut for the last five matches.
export function FormDonut({ form = [] }) {
  const n = form.length;
  if (!n) return <span className="text-xs text-slate-500">No recent form</span>;

  const counts = { W: 0, D: 0, L: 0 };
  for (const f of form) if (counts[f.result] != null) counts[f.result] += 1;
  const pct = {
    W: Math.round((counts.W / n) * 100),
    D: Math.round((counts.D / n) * 100),
  };
  pct.L = Math.max(0, 100 - pct.W - pct.D);
  const ring = `conic-gradient(#10b981 0 ${pct.W}%, #94a3b8 ${pct.W}% ${pct.W + pct.D}%, #f43f5e ${pct.W + pct.D}% 100%)`;

  return (
    <div className="flex items-center gap-4">
      <div className="relative w-20 h-20 rounded-full shrink-0" style={{ background: ring }}>
        <div className="absolute inset-[7px] rounded-full bg-ink-850 flex flex-col items-center justify-center">
          <span className="text-lg font-black tabular-nums leading-none text-white">{pct.W}%</span>
          <span className="text-[8px] uppercase tracking-wide text-slate-500 mt-1">win rate</span>
        </div>
      </div>
      <div className="flex-1 space-y-1">
        {RESULT_ROWS.map(({ key, label, dot }) => (
          <div key={key} className="flex items-center gap-2 text-[11px]">
            <span className={`w-2 h-2 rounded-full ${dot}`} />
            <span className="flex-1 text-slate-400">{label}</span>
            <span className="font-bold tabular-nums text-slate-200">{counts[key]}</span>
            <span className="w-9 text-right tabular-nums text-slate-500">{pct[key]}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Detailed last-5 results: home crest, score, away crest and coloured W/D/L pill.
export function FormResults({ form = [], onTeam }) {
  if (!form.length) return <span className="text-xs text-slate-500">No recent results</span>;
  return (
    <div className="space-y-1.5">
      {form.map((f, i) => {
        const usHome = !!f.home?.isUs;
        const them = usHome ? f.away : f.home;
        return (
          <button
            key={i}
            type="button"
            title={`${f.home?.name} ${f.score} ${f.away?.name}${f.league ? ` · ${f.league}` : ''}`}
            onClick={onTeam ? () => onTeam(them?.id, them?.name) : undefined}
            className={`w-full flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors ${RESULT_TONE[f.result] || RESULT_TONE.D} ${onTeam ? 'cursor-pointer' : ''}`}
          >
            <Crest src={f.home?.logo} alt={f.home?.name} size={18} className={usHome ? 'ring-1 ring-emerald-500/60' : ''} />
            <span className="min-w-[42px] text-center tabular-nums text-[11px] font-bold text-slate-200">{f.score || '–'}</span>
            <Crest src={f.away?.logo} alt={f.away?.name} size={18} className={!usHome ? 'ring-1 ring-emerald-500/60' : ''} />
            <span className="ml-auto flex items-center gap-2 min-w-0">
              <span className="hidden sm:inline truncate text-[10px] text-slate-500 max-w-[110px]">{f.league || ''}</span>
              <FormPill result={f.result} size={20} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
