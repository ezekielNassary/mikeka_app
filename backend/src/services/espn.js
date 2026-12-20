// ESPN public football API — date fixtures/results, match detail and team pages (no key, no bot gate).
import { UA } from '../config.js';

const BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const STATE = { pre: 'SCHEDULED', in: 'LIVE', post: 'FT' };
const memCache = new Map();

const stateOf = (t = {}) => {
  if (/cancel|postpon|abandon/i.test(t.description || '')) return 'CANCELED';
  return STATE[t.state] || 'SCHEDULED';
};

const reasonOf = (t, state) => {
  if (state === 'CANCELED') return t.description || 'Canceled';
  if (state === 'LIVE') return t.detail || t.shortDetail || 'Live';
  if (state === 'FT') return t.shortDetail || 'FT';
  return '';
};

const logoOf = (team, id) =>
  team?.logos?.[0]?.href || team?.logo || (id ? `https://a.espncdn.com/i/teamlogos/soccer/500/${id}.png` : null);

const scoreVal = (s) => {
  if (s == null) return null;
  if (typeof s === 'object') return s.displayValue ?? s.value ?? null;
  return s;
};

const compOf = (e) => e?.competitions?.[0] || {};

const sideOfCompetitor = (c) => ({
  id: String(c?.team?.id ?? c?.id ?? ''),
  name: c?.team?.displayName || c?.team?.name || '',
  logo: logoOf(c?.team, c?.team?.id ?? c?.id),
});

const leagueIdOf = (e) => (String(e?.uid || '').match(/l:(\d+)/) || [])[1] || 'other';

async function espnGet(pathname) {
  const res = await fetch(`${BASE}${pathname}`, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`ESPN ${pathname} -> HTTP ${res.status}`);
  return res.json();
}

async function cached(key, pathname, ttlMs = 120000) {
  const hit = memCache.get(key);
  if (hit && Date.now() - hit.ts < ttlMs) return hit.data;
  const data = await espnGet(pathname);
  memCache.set(key, { ts: Date.now(), data });
  return data;
}

const mapDateMatch = (e, leagueId) => {
  const comp = compOf(e);
  const t = comp.status?.type || {};
  const state = stateOf(t);
  const comps = comp.competitors || [];
  const home = comps.find((c) => c.homeAway === 'home') || comps[0] || {};
  const away = comps.find((c) => c.homeAway === 'away') || comps[1] || {};
  const hs = scoreVal(home.score);
  const as = scoreVal(away.score);
  return {
    id: String(e.id ?? ''),
    leagueId,
    utcTime: comp.date || e.date || null,
    home: sideOfCompetitor(home),
    away: sideOfCompetitor(away),
    state,
    reason: reasonOf(t, state),
    score: state === 'SCHEDULED' || hs == null || as == null ? null : `${hs} - ${as}`,
  };
};

// All soccer fixtures/results for one date (yyyymmdd), grouped by league.
async function fetchMatchesByDate(date) {
  const key = `matches:${date}`;
  const hit = memCache.get(key);
  if (hit && Date.now() - hit.ts < 120000) return hit.data;

  const events = [];
  for (let page = 1; page <= 10; page++) {
    const d = await espnGet(`/all/scoreboard?dates=${date}&limit=100&page=${page}`);
    const evs = d.events || [];
    events.push(...evs);
    if (evs.length < 100) break;
  }

  const leagues = new Map();
  for (const e of events) {
    const lid = leagueIdOf(e);
    const comp = compOf(e);
    const name = (comp.altGameNote || e.season?.name || 'Football').split(',')[0].trim();
    if (!leagues.has(lid)) {
      leagues.set(lid, {
        id: lid,
        name,
        ccode: '',
        logo: `https://a.espncdn.com/i/leaguelogos/soccer/500/${lid}.png`,
        matches: [],
      });
    }
    leagues.get(lid).matches.push(mapDateMatch(e, lid));
  }

  const data = { leagues: [...leagues.values()] };
  memCache.set(key, { ts: Date.now(), data });
  return data;
}

const formSide = (team, isUs) => ({ id: team.id, name: team.name, logo: team.logo, isUs });

// Last-5 rows from ESPN's lastFiveGames events, in the shape the form widgets expect.
const mapFormGames = (games, team, teamId) =>
  (games || []).map((ev) => {
    const isHome = String(ev.homeTeamId) === String(teamId);
    const opp = ev.opponent || {};
    const us = formSide(team, true);
    const them = { id: String(opp.id ?? ''), name: opp.displayName || opp.name || '', logo: opp.logo || opp.logos?.[0]?.href || null, isUs: false };
    return {
      result: ev.gameResult || '',
      score: ev.score || '',
      utcTime: ev.gameDate || null,
      league: ev.leagueName || ev.competitionName || '',
      home: isHome ? us : them,
      away: isHome ? them : us,
    };
  });

const mapH2H = (summary, homeId, awayId) => {
  const ss = (summary.seasonseries || []).find((s) => s.type === 'head-to-head');
  const events = ss?.events || [];
  if (!events.length) return null;
  let homeWins = 0, draws = 0, awayWins = 0;
  const matches = events.slice(0, 6).map((ev) => {
    const cs = ev.competitors || [];
    const h = cs.find((c) => c.homeAway === 'home') || cs[0] || {};
    const a = cs.find((c) => c.homeAway === 'away') || cs[1] || {};
    const hs = scoreVal(h.score);
    const as = scoreVal(a.score);
    const hId = String(h.team?.id ?? '');
    const aId = String(a.team?.id ?? '');
    if (h.winner) (hId === homeId ? homeWins++ : awayWins++);
    else if (a.winner) (aId === homeId ? homeWins++ : awayWins++);
    else if (hs != null && as != null) draws++;
    const st = stateOf(ev.statusType || {});
    return {
      id: String(ev.id ?? ''),
      utcTime: ev.date || null,
      leagueName: ev.competitionName || ss.title || '',
      home: sideOfCompetitor(h),
      away: sideOfCompetitor(a),
      state: st,
      score: hs == null || as == null ? null : `${hs} - ${as}`,
    };
  });
  const n = homeWins + draws + awayWins;
  return n ? { homeWins, draws, awayWins, n, matches } : null;
};

// One match: header, both teams' last-5 form and head-to-head record.
async function fetchMatchDetail(id) {
  const d = await cached(`match:${id}`, `/all/summary?event=${encodeURIComponent(id)}`, 120000);
  const head = d.header || {};
  const comp = compOf(head);
  const t = comp.status?.type || {};
  const state = stateOf(t);
  const comps = comp.competitors || [];
  const hc = comps.find((c) => c.homeAway === 'home') || comps[0] || {};
  const ac = comps.find((c) => c.homeAway === 'away') || comps[1] || {};
  const home = { ...sideOfCompetitor(hc), score: hc.score != null ? Number(hc.score) : null };
  const away = { ...sideOfCompetitor(ac), score: ac.score != null ? Number(ac.score) : null };
  const lg = head.league || {};
  const hs = scoreVal(hc.score);
  const as = scoreVal(ac.score);
  const l5 = d.lastFiveGames || [];
  const gamesFor = (tid) => (l5.find((x) => String(x.team?.id) === String(tid)) || {}).events || [];
  const homeForm = mapFormGames(gamesFor(home.id), { id: home.id, name: home.name, logo: home.logo }, home.id);
  const awayForm = mapFormGames(gamesFor(away.id), { id: away.id, name: away.name, logo: away.logo }, away.id);
  return {
    details: {
      id: String(id),
      name: `${home.name} vs ${away.name}`,
      leagueId: lg.id || null,
      leagueName: lg.name || '',
      countryCode: '',
      utcTime: comp.date || head.date || null,
      state,
      score: state === 'SCHEDULED' || hs == null || as == null ? null : `${hs} - ${as}`,
      reason: reasonOf(t, state),
    },
    home,
    away,
    homeForm,
    awayForm,
    h2h: mapH2H(d, home.id, away.id),
  };
}

const mapFixture = (e, teamId) => {
  const comp = compOf(e);
  const t = comp.status?.type || {};
  const state = stateOf(t);
  const comps = comp.competitors || [];
  const hc = comps.find((c) => c.homeAway === 'home') || comps[0] || {};
  const ac = comps.find((c) => c.homeAway === 'away') || comps[1] || {};
  const home = { ...sideOfCompetitor(hc), score: scoreVal(hc.score) };
  const away = { ...sideOfCompetitor(ac), score: scoreVal(ac.score) };
  let result = null;
  if (state === 'FT') {
    const us = String(home.id) === String(teamId) ? home : away;
    const them = us === home ? away : home;
    if (us.score != null && them.score != null) result = Number(us.score) > Number(them.score) ? 1 : Number(us.score) < Number(them.score) ? -1 : 0;
  }
  return {
    id: String(e.id ?? ''),
    utcTime: comp.date || e.date || null,
    home,
    away,
    state,
    score: state === 'SCHEDULED' || home.score == null || away.score == null ? null : `${home.score} - ${away.score}`,
    reason: reasonOf(t, state),
    result,
    tournament: e.league?.name || '',
  };
};

// One team: details, last-5 form, finished fixtures and next match.
async function fetchTeamOverview(id) {
  const teamRes = await cached(`team:${id}`, `/all/teams/${encodeURIComponent(id)}`, 600000);
  const t = teamRes.team || {};
  const year = new Date().getFullYear();
  let sch = await cached(`team-sched:${id}:${year}`, `/all/teams/${encodeURIComponent(id)}/schedule?season=${year}`, 300000);
  if (!(sch.events || []).length) {
    sch = await cached(`team-sched:${id}:${year - 1}`, `/all/teams/${encodeURIComponent(id)}/schedule?season=${year - 1}`, 300000);
  }
  const fixtures = (sch.events || []).map((e) => mapFixture(e, id));
  const played = fixtures
    .filter((m) => m.state === 'FT' && m.result != null)
    .sort((a, b) => String(b.utcTime || '').localeCompare(String(a.utcTime || '')));
  const form = played.slice(0, 5).map((m) => ({
    result: m.result === 1 ? 'W' : m.result === -1 ? 'L' : 'D',
    score: m.score || '',
    utcTime: m.utcTime,
    league: m.tournament || '',
    home: { id: m.home.id, name: m.home.name, logo: m.home.logo, isUs: String(m.home.id) === String(id) },
    away: { id: m.away.id, name: m.away.name, logo: m.away.logo, isUs: String(m.away.id) === String(id) },
  }));
  const nextEvents = Array.isArray(t.nextEvent) ? t.nextEvent : [];
  const next = nextEvents.length ? mapFixture(nextEvents[0], id) : null;
  const dl = t.defaultLeague || {};
  return {
    details: {
      id: parseInt(id, 10) || 0,
      name: t.displayName || t.name || '',
      country: '',
      logo: logoOf(t, id),
      leagueId: dl.id || null,
      leagueName: dl.name || '',
      color: t.color || null,
    },
    form,
    fixtures,
    next,
    table: null,
  };
}

export { fetchMatchesByDate, fetchMatchDetail, fetchTeamOverview };
export default { fetchMatchesByDate, fetchMatchDetail, fetchTeamOverview };
