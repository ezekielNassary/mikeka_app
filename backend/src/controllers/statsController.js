// Football statistics — FotMob-backed leagues, standings, results and teams.
import { getAllLeagues, getLeague, searchTeams, teamLogoUrl, leagueLogoUrl } from '../services/fotmob.js';
import { fetchMatchesByDate, fetchMatchDetail, fetchTeamOverview } from '../services/espn.js';
import { fmtLocalDate } from '../config.js';

const leagueRow = (l) => ({ id: l.id, name: l.name, ccode: l.ccode || '', logo: leagueLogoUrl(l.id) });

export async function listLeagues(req, res) {
  try {
    const data = await getAllLeagues();
    const popular = (data.popular || []).map(leagueRow);
    const countries = (data.countries || [])
      .map((c) => ({ name: c.name, ccode: c.ccode || '', leagues: (c.leagues || []).map(leagueRow) }))
      .filter((c) => c.leagues.length);
    res.json({ success: true, popular, countries });
  } catch (e) {
    console.error('[stats:leagues]', e.message);
    res.status(502).json({ error: e.message });
  }
}

const mapLeagueMatch = (m) => {
  const st = m.status || {};
  const state = st.cancelled ? 'CANCELED' : st.finished ? 'FT' : st.started ? 'LIVE' : 'SCHEDULED';
  return {
    id: String(m.id ?? ''),
    round: m.round || '',
    utcTime: st.utcTime || null,
    home: { id: String(m.home?.id ?? ''), name: m.home?.name || '', logo: teamLogoUrl(m.home?.id) },
    away: { id: String(m.away?.id ?? ''), name: m.away?.name || '', logo: teamLogoUrl(m.away?.id) },
    state,
    reason: st.reason?.short || '',
    score: st.scoreStr && state !== 'SCHEDULED' ? st.scoreStr : null,
  };
};

export async function leagueOverview(req, res) {
  const id = parseInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'valid league id required' });
  const season = (req.query.season || '').trim();
  try {
    const d = await getLeague(id, 'overview', season);
    const details = d.details || {};
    const wrap = Array.isArray(d.table) ? d.table[0] : null;
    const t = wrap?.data?.table || {};
    const raw = t.all || t.total || [];
    const standings = raw.map((r) => ({
      id: String(r.id ?? ''),
      name: r.name,
      short: r.shortName || r.name,
      logo: teamLogoUrl(r.id),
      played: r.played ?? 0,
      wins: r.wins ?? 0,
      draws: r.draws ?? 0,
      losses: r.losses ?? 0,
      scores: r.scoresStr || '',
      gd: r.goalConDiff ?? 0,
      pts: r.pts ?? 0,
      idx: r.idx ?? 0,
      qualColor: r.qualColor || null,
    }));
    const legend = (wrap?.data?.legend || []).map((l) => ({ title: l.title, color: l.color }));
    const matches = (d.fixtures?.allMatches || []).map(mapLeagueMatch);
    res.json({
      success: true,
      source: 'FotMob',
      details: {
        id,
        name: details.name || '',
        country: details.country || '',
        logo: leagueLogoUrl(id),
        season: details.selectedSeason || '',
        seasons: d.allAvailableSeasons || [],
      },
      standings,
      legend,
      matches,
    });
  } catch (e) {
    console.error('[stats:league]', e.message);
    res.status(502).json({ error: e.message });
  }
}

export async function teamOverview(req, res) {
  const id = parseInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'valid team id required' });
  try {
    const d = await fetchTeamOverview(id);
    res.json({ success: true, source: 'ESPN', ...d });
  } catch (e) {
    console.error('[stats:team]', e.message);
    res.status(502).json({ error: e.message });
  }
}

export async function teamSearch(req, res) {
  const q = (req.query.q || '').trim();
  if (q.length < 2) return res.json({ success: true, teams: [] });
  try {
    const teams = (await searchTeams(q)).slice(0, 12).map((t) => ({
      id: t.id,
      name: t.name,
      leagueId: t.leagueId,
      leagueName: t.leagueName,
      logo: teamLogoUrl(t.id),
    }));
    res.json({ success: true, teams });
  } catch (e) {
    console.error('[stats:team-search]', e.message);
    res.status(502).json({ error: e.message });
  }
}

// ---- Matches by date (all competitions) ----
const normalizeDate = (v) => {
  const s = String(v || '').replace(/[^0-9]/g, '');
  return s.length === 8 ? s : fmtLocalDate(Date.now()).replace(/-/g, '');
};

export async function listMatches(req, res) {
  const date = normalizeDate(req.query.date);
  try {
    const d = await fetchMatchesByDate(date);
    const leagues = d.leagues.filter((l) => l.matches.length);
    const total = leagues.reduce((n, l) => n + l.matches.length, 0);
    const pretty = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
    res.json({ success: true, source: 'ESPN', date: pretty, total, leagues });
  } catch (e) {
    console.error('[stats:matches]', e.message);
    res.status(502).json({ error: e.message });
  }
}

function summarizeForm(form) {
  let n = 0, w = 0, d = 0, l = 0, gf = 0, ga = 0;
  for (const f of form) {
    const [h, a] = String(f.score || '').split('-').map((x) => parseInt(x.trim()));
    if (isNaN(h) || isNaN(a)) continue;
    const us = f.home?.isUs ? h : a;
    const them = f.home?.isUs ? a : h;
    gf += us; ga += them; n++;
    if (us > them) w++; else if (us < them) l++; else d++;
  }
  const r1 = (x) => Math.round(x * 10) / 10;
  return { n, w, d, l, gf, ga, avgGF: n ? r1(gf / n) : 0, avgGA: n ? r1(ga / n) : 0 };
}

export async function matchDetail(req, res) {
  const id = String(req.params.id || '').trim();
  if (!id) return res.status(400).json({ error: 'match id required' });
  try {
    const d = await fetchMatchDetail(id);
    res.json({
      success: true,
      source: 'ESPN',
      details: d.details,
      home: d.home,
      away: d.away,
      homeForm: d.homeForm,
      awayForm: d.awayForm,
      homeSum: summarizeForm(d.homeForm),
      awaySum: summarizeForm(d.awayForm),
      h2h: d.h2h,
    });
  } catch (e) {
    console.error('[stats:match]', e.message);
    res.status(502).json({ error: e.message });
  }
}
