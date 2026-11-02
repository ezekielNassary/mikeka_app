import { useMemo } from 'react';

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const pct = (n) => Math.round(n * 100);

const formGrade = (sum) => (sum?.n ? (sum.w * 3 + sum.d) / (sum.n * 3) : 0.5);

const goalEdge = (homeSum, awaySum) => {
  const homeDiff = (homeSum?.avgGF ?? 1.2) - (homeSum?.avgGA ?? 1.2);
  const awayDiff = (awaySum?.avgGF ?? 1.2) - (awaySum?.avgGA ?? 1.2);
  return clamp(0.5 + (homeDiff - awayDiff) / 6, 0.05, 0.95);
};

const poisson = (k, lambda) => {
  let fact = 1;
  for (let i = 2; i <= k; i++) fact *= i;
  return (Math.exp(-lambda) * Math.pow(lambda, k)) / fact;
};

function ProbRow({ label, value, tone }) {
  return (
    <div className="flex items-center gap-2 text-[11px]">
      <span className={`w-2 h-2 rounded-full ${tone}`} />
      <span className="flex-1 truncate text-slate-400">{label}</span>
      <span className="font-bold tabular-nums text-slate-200">{value}%</span>
    </div>
  );
}

function GoalRow({ label, value, p }) {
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] mb-1">
        <span className="text-slate-400">{label}</span>
        <span className="font-bold tabular-nums text-slate-200">{p}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-ink-800 overflow-hidden">
        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export default function MatchOutlook({ home, away, homeSum, awaySum, h2h }) {
  const model = useMemo(() => {
    const homeForm = formGrade(homeSum);
    const awayForm = formGrade(awaySum);
    const edge = goalEdge(homeSum, awaySum);

    const h2hN = h2h?.n || 0;
    const h2hHome = h2hN ? h2h.homeWins / h2hN : 1 / 3;
    const h2hAway = h2hN ? h2h.awayWins / h2hN : 1 / 3;
    const h2hDraw = h2hN ? h2h.draws / h2hN : 1 / 3;

    const homeRating = clamp(0.6 * homeForm + 0.25 * h2hHome + 0.15 * edge + 0.04, 0.05, 0.95);
    const awayRating = clamp(0.6 * awayForm + 0.25 * h2hAway + 0.15 * (1 - edge), 0.05, 0.95);
    const drawP = clamp((0.24 + h2hDraw * 0.25) * (1 - Math.abs(homeRating - awayRating)), 0.12, 0.36);

    const homeShare = homeRating / (homeRating + awayRating);
    const homeP = Math.round((1 - drawP) * homeShare * 100);
    const drawPct = Math.round(drawP * 100);
    const awayP = Math.max(0, 100 - homeP - drawPct);
    const likely = homeP >= awayP && homeP >= drawPct ? 'home' : awayP >= drawPct ? 'away' : 'draw';

    const homeXg = Math.max(0.2, ((homeSum?.avgGF ?? 1.2) + (awaySum?.avgGA ?? 1.2)) / 2);
    const awayXg = Math.max(0.2, ((awaySum?.avgGF ?? 1.2) + (homeSum?.avgGA ?? 1.2)) / 2);
    const totalXg = homeXg + awayXg;
    const over25 = 1 - (poisson(0, totalXg) + poisson(1, totalXg) + poisson(2, totalXg));
    const btts = (1 - Math.exp(-homeXg)) * (1 - Math.exp(-awayXg));

    return {
      homeP,
      drawPct,
      awayP,
      likely,
      homeXg,
      awayXg,
      totalXg,
      over25: clamp(over25, 0, 1),
      btts: clamp(btts, 0, 1),
    };
  }, [homeSum, awaySum, h2h]);

  const likelyLabel = model.likely === 'home' ? home.name : model.likely === 'away' ? away.name : 'Draw';

  return (
    <section className="rounded-2xl border border-ink-700 bg-ink-850/40 p-4">
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Match outlook</h3>
        <span className="text-[10px] text-slate-500">Recent form + H2H model</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <p className="text-[10px] uppercase tracking-wide text-slate-500 mb-2">Likely winner</p>
          <div className="flex h-3 rounded-full overflow-hidden bg-ink-800">
            <div className="bg-emerald-500" style={{ width: `${model.homeP}%` }} />
            <div className="bg-slate-500" style={{ width: `${model.drawPct}%` }} />
            <div className="bg-sky-500" style={{ width: `${model.awayP}%` }} />
          </div>
          <div className="mt-2 space-y-1">
            <ProbRow label={home.name} value={model.homeP} tone="bg-emerald-500" />
            <ProbRow label="Draw" value={model.drawPct} tone="bg-slate-500" />
            <ProbRow label={away.name} value={model.awayP} tone="bg-sky-500" />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Most likely: <span className="font-semibold text-slate-300">{likelyLabel}</span>
          </p>
        </div>

        <div>
          <p className="text-[10px] uppercase tracking-wide text-slate-500 mb-2">Goals analysis</p>
          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="rounded-lg border border-ink-700 bg-ink-850/50 px-2 py-1.5 text-center">
              <p className="text-sm font-bold tabular-nums text-slate-100">{model.homeXg.toFixed(1)}–{model.awayXg.toFixed(1)}</p>
              <p className="text-[9px] uppercase tracking-wide text-slate-500 mt-0.5">Exp. goals</p>
            </div>
            <div className="rounded-lg border border-ink-700 bg-ink-850/50 px-2 py-1.5 text-center">
              <p className="text-sm font-bold tabular-nums text-slate-100">{model.totalXg.toFixed(1)}</p>
              <p className="text-[9px] uppercase tracking-wide text-slate-500 mt-0.5">Total xG</p>
            </div>
            <div className="rounded-lg border border-ink-700 bg-ink-850/50 px-2 py-1.5 text-center">
              <p className="text-sm font-bold tabular-nums text-slate-100">{pct(model.btts)}%</p>
              <p className="text-[9px] uppercase tracking-wide text-slate-500 mt-0.5">BTTS</p>
            </div>
          </div>
          <div className="space-y-2">
            <GoalRow label="Over 2.5 goals" value={pct(model.over25)} p={pct(model.over25)} />
            <GoalRow label="Both teams to score" value={pct(model.btts)} p={pct(model.btts)} />
          </div>
        </div>
      </div>
    </section>
  );
}
