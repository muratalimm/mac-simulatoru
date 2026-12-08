import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_PATH = path.resolve('data/teams.json');

const LEAGUES = [
  { code: 'T1',  name: 'Süper Lig',      country: 'TR', espn: 'tur.1', coeff: 0.82 },
  { code: 'E0',  name: 'Premier League', country: 'EN', espn: 'eng.1', coeff: 1.00 },
  { code: 'I1',  name: 'Serie A',        country: 'IT', espn: 'ita.1', coeff: 0.95 },
  { code: 'SP1', name: 'La Liga',        country: 'ES', espn: 'esp.1', coeff: 0.94 },
  { code: 'D1',  name: 'Bundesliga',     country: 'DE', espn: 'ger.1', coeff: 0.93 },
  { code: 'F1',  name: 'Ligue 1',        country: 'FR', espn: 'fra.1', coeff: 0.89 },
  { code: 'P1',  name: 'Primeira Liga',  country: 'PT', espn: 'por.1', coeff: 0.86 },
  { code: 'B1',  name: 'Pro League',     country: 'BE', espn: 'bel.1', coeff: 0.84 },
  { code: 'N1',  name: 'Eredivisie',     country: 'NL', espn: 'ned.1', coeff: 0.83 },
  { code: 'G1',  name: 'Super League',   country: 'GR', espn: 'gre.1', coeff: 0.79 }
];

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/json,text/plain,*/*'
};

const ALIASES = {
  'man united': 'manchester united',
  'man city': 'manchester city',
  "nott'm forest": 'nottingham forest',
  'sp lisbon': 'sporting cp',
  'sp braga': 'sc braga',
  'ath madrid': 'atletico madrid',
  'ath bilbao': 'athletic club',
  'ein frankfurt': 'eintracht frankfurt',
  "m'gladbach": 'borussia monchengladbach',
  'paris sg': 'paris saint germain',
  'buyuksehyr': 'istanbul basaksehir',
  'goztep': 'goztepe',
  'st gilloise': 'union saint gilloise',
  'st truiden': 'sint truiden',
  'for sittard': 'fortuna sittard'
};

function norm(str) {
  const s = String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9\s']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return ALIASES[s] || s;
}

function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim());
  return lines.slice(1).map(line => {
    const cols = line.split(',');
    const row = {};
    headers.forEach((h, i) => { row[h] = (cols[i] || '').trim(); });
    return row;
  });
}

function mapRole(rawPos, idx = 0) {
  const p = String(rawPos || '').toUpperCase();
  if (p.includes('GOAL') || p === 'GK' || p === 'G') return { pos: 'GK', role: 'GK' };
  if (p.includes('LEFT-BACK') || p === 'LB' || p === 'LWB') return { pos: 'DF', role: 'LB' };
  if (p.includes('RIGHT-BACK') || p === 'RB' || p === 'RWB') return { pos: 'DF', role: 'RB' };
  if (p.includes('DEF') || p === 'CB' || p === 'D') {
    if (idx % 4 === 1) return { pos: 'DF', role: 'LB' };
    if (idx % 4 === 2) return { pos: 'DF', role: 'RB' };
    return { pos: 'DF', role: 'CB' };
  }
  if (p.includes('DEFENSIVE MID') || p === 'CDM' || p === 'DM') return { pos: 'MF', role: 'CDM' };
  if (p.includes('ATTACKING MID') || p === 'CAM' || p === 'AM') return { pos: 'MF', role: 'CAM' };
  if (p.includes('LEFT WING') || p === 'LW' || p === 'LM') return { pos: 'FW', role: 'LW' };
  if (p.includes('RIGHT WING') || p === 'RW' || p === 'RM') return { pos: 'FW', role: 'RW' };
  if (p.includes('MID') || p === 'CM' || p === 'M') {
    return { pos: 'MF', role: idx % 3 === 0 ? 'CDM' : (idx % 3 === 1 ? 'CM' : 'CAM') };
  }
  if (p.includes('FORW') || p.includes('STRIK') || p === 'ST' || p === 'CF' || p === 'F') {
    return { pos: 'FW', role: idx % 4 === 1 ? 'LW' : (idx % 4 === 2 ? 'RW' : 'ST') };
  }
  return { pos: 'MF', role: 'CM' };
}

function enrichPlayerStats(p, idx = 0) {
  const { pos, role } = p.role ? { pos: p.pos || 'MF', role: p.role } : mapRole(p.position || p.pos, idx);
  const age = Number(p.age) || 26;
  const starts = Number(p.starts ?? Math.min(10, Math.max(1, Math.round((p.minutes || 450) / 85))));
  const minutes = Number(p.minutes ?? starts * 82);
  const rating = Number(p.rating) || Math.min(91, Math.max(66, Math.round(70 + (minutes / 900) * 11 + (p.goals || 0) * 0.8)));
  const factor = rating / 76;

  const profiles = {
    GK:  { xg: 0.00, xa: 0.01, kp: 0.1, lb: 6.4, cr: 0.05, aw: 0.72, hd: 0.02, ls: 0.01, tk: 0.2, ic: 0.4, bl: 3.2, sv: 0.74, longConcede: 0.14, setPieceConcede: 0.16, penSave: 0.23 },
    CB:  { xg: 0.06, xa: 0.03, kp: 0.3, lb: 4.8, cr: 0.12, aw: 0.67, hd: 0.25, ls: 0.04, tk: 2.1, ic: 1.9, bl: 4.1, sv: 0.65, longConcede: 0.15, setPieceConcede: 0.16, penSave: 0.20 },
    LB:  { xg: 0.07, xa: 0.16, kp: 1.3, lb: 3.1, cr: 0.33, aw: 0.48, hd: 0.08, ls: 0.07, tk: 2.4, ic: 1.6, bl: 7.4, sv: 0.65, longConcede: 0.15, setPieceConcede: 0.16, penSave: 0.20 },
    RB:  { xg: 0.07, xa: 0.16, kp: 1.3, lb: 3.1, cr: 0.33, aw: 0.48, hd: 0.08, ls: 0.07, tk: 2.4, ic: 1.6, bl: 7.4, sv: 0.65, longConcede: 0.15, setPieceConcede: 0.16, penSave: 0.20 },
    CDM: { xg: 0.09, xa: 0.11, kp: 1.0, lb: 4.6, cr: 0.18, aw: 0.56, hd: 0.12, ls: 0.14, tk: 2.9, ic: 2.2, bl: 5.5, sv: 0.65, longConcede: 0.15, setPieceConcede: 0.16, penSave: 0.20 },
    CM:  { xg: 0.15, xa: 0.19, kp: 1.7, lb: 4.0, cr: 0.24, aw: 0.50, hd: 0.11, ls: 0.16, tk: 2.2, ic: 1.6, bl: 6.8, sv: 0.65, longConcede: 0.15, setPieceConcede: 0.16, penSave: 0.20 },
    CAM: { xg: 0.27, xa: 0.31, kp: 2.5, lb: 2.4, cr: 0.30, aw: 0.41, hd: 0.10, ls: 0.18, tk: 1.3, ic: 0.9, bl: 8.9, sv: 0.65, longConcede: 0.15, setPieceConcede: 0.16, penSave: 0.20 },
    LW:  { xg: 0.32, xa: 0.25, kp: 1.9, lb: 1.6, cr: 0.33, aw: 0.40, hd: 0.12, ls: 0.15, tk: 1.1, ic: 0.7, bl: 9.6, sv: 0.65, longConcede: 0.15, setPieceConcede: 0.16, penSave: 0.20 },
    RW:  { xg: 0.32, xa: 0.25, kp: 1.9, lb: 1.6, cr: 0.33, aw: 0.40, hd: 0.12, ls: 0.15, tk: 1.1, ic: 0.7, bl: 9.6, sv: 0.65, longConcede: 0.15, setPieceConcede: 0.16, penSave: 0.20 },
    ST:  { xg: 0.48, xa: 0.14, kp: 1.1, lb: 0.9, cr: 0.16, aw: 0.58, hd: 0.35, ls: 0.12, tk: 0.7, ic: 0.4, bl: 7.9, sv: 0.65, longConcede: 0.15, setPieceConcede: 0.16, penSave: 0.20 }
  };

  const b = profiles[role] || profiles.CM;
  const r2 = v => Math.round(v * 100) / 100;
  const r1 = v => Math.round(v * 10) / 10;

  return {
    id: p.id || `pl-${idx}-${norm(p.name).replace(/\s+/g, '-')}`,
    name: p.name,
    pos,
    role,
    age,
    starts,
    minutes,
    rating,
    xg90: r2(p.xg90 ?? b.xg * factor),
    xa90: r2(p.xa90 ?? b.xa * factor),
    keyPasses: r1(p.keyPasses ?? b.kp * factor),
    longBalls: r1(p.longBalls ?? b.lb * factor),
    crossAcc: r2(Math.min(0.55, p.crossAcc ?? b.cr * factor)),
    aerialWon: r2(Math.min(0.85, p.aerialWon ?? b.aw * (0.92 + (factor - 1) * 0.4))),
    headingThreat: r2(Math.min(0.60, p.headingThreat ?? b.hd * factor)),
    longShotRate: r2(Math.min(0.35, p.longShotRate ?? b.ls * factor)),
    tacklesWon: r1(p.tacklesWon ?? b.tk * factor),
    interceptions: r1(p.interceptions ?? b.ic * factor),
    ballLosses: r1(p.ballLosses ?? Math.max(2.0, b.bl * (2 - factor * 0.85))),
    saveRate: r2(Math.min(0.88, Math.max(0.58, p.saveRate ?? b.sv * (0.95 + (factor - 1) * 0.3)))),
    longShotConcedeRate: r2(Math.min(0.32, Math.max(0.06, p.longShotConcedeRate ?? b.longConcede / Math.max(0.8, factor)))),
    setPieceConcedeRate: r2(Math.min(0.35, Math.max(0.08, p.setPieceConcedeRate ?? b.setPieceConcede / Math.max(0.8, factor)))),
    penSaveRate: r2(Math.min(0.38, Math.max(0.14, p.penSaveRate ?? b.penSave)))
  };
}

function inferFormation(players) {
  const counts = { CB: 0, CDM: 0, CM: 0, CAM: 0, LW: 0, RW: 0, ST: 0 };
  players.slice(0, 16).forEach(p => { if (counts[p.role] !== undefined) counts[p.role]++; });
  if (counts.CB >= 3 && counts.ST >= 2) return '3-5-2';
  if (counts.CB >= 3) return '3-4-2-1';
  if (counts.ST >= 2 && counts.CAM === 0) return '4-4-2';
  if (counts.CAM >= 1) return '4-2-3-1';
  return '4-3-3';
}

function computeVenueProfiles(matches, teamName, leagueAvgs) {
  const buildSide = (sideMatches, isHome) => {
    if (!sideMatches.length) {
      return {
        outOfPossession: isHome ? 'high_press' : 'mid_block',
        inPossession: isHome ? 'possession' : 'balanced',
        buildUp: isHome ? 'short_ground' : 'mixed',
        ppda: isHome ? 9.4 : 11.6,
        xgFor: isHome ? 1.55 : 1.25,
        xgAgainst: isHome ? 1.15 : 1.40,
        cornersFor: isHome ? 5.4 : 4.3,
        cornersAgainst: isHome ? 4.2 : 5.3,
        setPieceThreat: 1.0,
        setPieceVuln: 1.0,
        aerialShare: 0.51,
        longBallRatio: isHome ? 0.16 : 0.21
      };
    }

    const recent = sideMatches.slice(-10);
    const split = Math.max(1, Math.floor(recent.length / 2));
    const older = recent.slice(0, split);
    const newer = recent.slice(split);

    const calcBlock = (arr) => {
      if (!arr.length) return null;
      let xgF = 0, xgA = 0, shF = 0, shA = 0, cF = 0, cA = 0, fF = 0;
      arr.forEach(m => {
        const home = m.HomeTeam === teamName;
        const gf = Number(home ? m.FTHG : m.FTAG) || 0;
        const ga = Number(home ? m.FTAG : m.FTHG) || 0;
        const sf = Number(home ? m.HS : m.AS) || 10;
        const sa = Number(home ? m.AS : m.HS) || 10;
        const sotF = Number(home ? m.HST : m.AST) || 3;
        const sotA = Number(home ? m.AST : m.HST) || 3;
        const cf = Number(home ? m.HC : m.AC) || 4;
        const ca = Number(home ? m.AC : m.HC) || 4;
        const ff = Number(home ? m.HF : m.AF) || 11;
        const redSelf = Number(home ? m.HR : m.AR) || 0;
        const redOpp = Number(home ? m.AR : m.HR) || 0;
        const damp = (redSelf > 0 || redOpp > 0) ? 0.5 : 1.0;

        const estXgF = (sotF * 0.29 + (sf - sotF) * 0.05 + cf * 0.03) * 0.65 + gf * 0.35;
        const estXgA = (sotA * 0.29 + (sa - sotA) * 0.05 + ca * 0.03) * 0.65 + ga * 0.35;

        xgF += estXgF * damp;
        xgA += estXgA * damp;
        shF += sf * damp;
        shA += sa * damp;
        cF += cf * damp;
        cA += ca * damp;
        fF += ff;
      });
      const n = arr.length;
      return { xgF: xgF / n, xgA: xgA / n, shF: shF / n, shA: shA / n, cF: cF / n, cA: cA / n, fF: fF / n };
    };

    const b1 = calcBlock(older);
    const b2 = calcBlock(newer) || b1;
    const w1 = older.length && newer.length ? 0.30 : 0;
    const w2 = 1 - w1;

    const xgFor = +(b1.xgF * w1 + b2.xgF * w2).toFixed(2);
    const xgAgainst = +(b1.xgA * w1 + b2.xgA * w2).toFixed(2);
    const shF = b1.shF * w1 + b2.shF * w2;
    const shA = b1.shA * w1 + b2.shA * w2;
    const cornersFor = +(b1.cF * w1 + b2.cF * w2).toFixed(1);
    const cornersAgainst = +(b1.cA * w1 + b2.cA * w2).toFixed(1);
    const fouls = b1.fF * w1 + b2.fF * w2;

    const shotShare = shF / Math.max(1, shF + shA);
    const ppda = +(Math.max(6.8, Math.min(16.5, 14.8 - shotShare * 7.8 - (fouls - 11) * 0.14))).toFixed(1);

    let outOfPossession = 'mid_block';
    if (ppda <= leagueAvgs.ppda - 0.85) outOfPossession = 'high_press';
    else if (ppda >= leagueAvgs.ppda + 0.95) outOfPossession = 'low_block';

    let inPossession = 'balanced';
    if (shotShare >= leagueAvgs.shotShare + 0.045) inPossession = 'possession';
    else if (shotShare <= leagueAvgs.shotShare - 0.04 && xgFor >= 1.15) inPossession = 'counter';

    const crossIndex = cornersFor / Math.max(8, shF);
    let buildUp = 'mixed';
    if (inPossession === 'possession' && crossIndex < 0.42) buildUp = 'short_ground';
    else if (crossIndex >= 0.45 && cornersFor >= 5.2) buildUp = 'wing_cross';
    else if (inPossession === 'counter' && shotShare < 0.46) buildUp = 'long_aerial';

    return {
      outOfPossession,
      inPossession,
      buildUp,
      ppda,
      xgFor,
      xgAgainst,
      cornersFor,
      cornersAgainst,
      setPieceThreat: +(Math.max(0.75, Math.min(1.45, cornersFor / 4.8))).toFixed(2),
      setPieceVuln: +(Math.max(0.75, Math.min(1.45, cornersAgainst / 4.8))).toFixed(2),
      aerialShare: +(Math.max(0.42, Math.min(0.62, 0.46 + crossIndex * 0.18))).toFixed(2),
      longBallRatio: +(Math.max(0.11, Math.min(0.32, 0.30 - shotShare * 0.24))).toFixed(2)
    };
  };

  const homeMatches = matches.filter(m => m.HomeTeam === teamName);
  const awayMatches = matches.filter(m => m.AwayTeam === teamName);
  return {
    homeProfile: buildSide(homeMatches, true),
    awayProfile: buildSide(awayMatches, false)
  };
}

async function fetchJson(url) {
  try {
    const res = await fetch(url, { headers: HEADERS });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchEspnSquads(espnSlug) {
  const map = new Map();
  const data = await fetchJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/${espnSlug}/teams?limit=40`);
  const teams = data?.sports?.[0]?.leagues?.[0]?.teams || [];
  for (const item of teams) {
    const t = item.team;
    if (!t?.id) continue;
    const rosterData = await fetchJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/${espnSlug}/teams/${t.id}/roster`);
    const athletes = rosterData?.athletes || [];
    if (athletes.length >= 11) {
      const players = athletes.map((a, idx) => {
        const stats = a.statistics?.splits?.categories || [];
        let mins = 0, apps = 0, goals = 0;
        stats.forEach(c => (c.stats || []).forEach(st => {
          if (st.name === 'minutesPlayed') mins = Number(st.value) || mins;
          if (st.name === 'appearances' || st.name === 'starts') apps = Math.max(apps, Number(st.value) || 0);
          if (st.name === 'totalGoals') goals = Number(st.value) || goals;
        }));
        return enrichPlayerStats({
          id: `espn-${a.id}`,
          name: a.displayName || a.fullName,
          position: a.position?.name || a.position?.abbreviation,
          age: Number(a.age) || 26,
          starts: Math.min(10, apps || Math.max(1, 10 - Math.floor(idx / 2))),
          minutes: mins || Math.max(90, 900 - idx * 42),
          goals
        }, idx);
      });
      map.set(norm(t.displayName), players);
      map.set(norm(t.shortDisplayName), players);
      map.set(norm(t.name), players);
    }
  }
  return map;
}

async function main() {
  let existing = { teams: [] };
  try {
    existing = JSON.parse(await fs.readFile(OUT_PATH, 'utf8'));
  } catch {}
  const existingMap = new Map((existing.teams || []).map(t => [norm(t.name), t]));
  const nextTeams = [];

  for (const lg of LEAGUES) {
    let csvText = null;
    for (const season of ['2627', '2526']) {
      try {
        const res = await fetch(`https://www.football-data.co.uk/mmz4281/${season}/${lg.code}.csv`, { headers: HEADERS });
        if (res.ok) {
          const txt = await res.text();
          if (txt.includes('HomeTeam')) { csvText = txt; break; }
        }
      } catch {}
    }
    if (!csvText) {
      console.log(`[WARN] ${lg.name} CSV alinamadi.`);
      continue;
    }

    const rows = parseCSV(csvText);
    const teamNames = [...new Set(rows.flatMap(r => [r.HomeTeam, r.AwayTeam]).filter(Boolean))];
    const espnMap = await fetchEspnSquads(lg.espn);

    let sumShots = 0, cntShots = 0;
    rows.forEach(r => {
      const hs = Number(r.HS) || 0, as = Number(r.AS) || 0;
      if (hs + as > 0) { sumShots += hs / (hs + as); cntShots++; }
    });
    const leagueAvgs = { shotShare: cntShots ? sumShots / cntShots : 0.50, ppda: 10.8 };

    for (const rawName of teamNames) {
      const key = norm(rawName);
      const prev = existingMap.get(key) || [...existingMap.values()].find(t => norm(t.name).includes(key) || key.includes(norm(t.name)));
      const espnPlayers = espnMap.get(key) || [...espnMap.entries()].find(([k]) => k.includes(key) || key.includes(k))?.[1];

      const rawPlayers = espnPlayers || prev?.players || [];
      const players = rawPlayers.map((p, idx) => enrichPlayerStats(p, idx));
      const { homeProfile, awayProfile } = computeVenueProfiles(rows, rawName, leagueAvgs);

      nextTeams.push({
        id: prev?.id || `${lg.country.toLowerCase()}-${key.replace(/\s+/g, '-')}`,
        name: prev?.name || rawName,
        league: lg.name,
        country: lg.country,
        coeff: lg.coeff,
        uefaCup: prev?.uefaCup || null,
        colors: prev?.colors || ['#1e293b', '#38bdf8'],
        formation: prev?.formation || inferFormation(players),
        homeProfile,
        awayProfile,
        subPatterns: prev?.subPatterns || [
          { minute: 62, outRole: 'LW', inRole: 'LW' },
          { minute: 68, outRole: 'CM', inRole: 'CM' },
          { minute: 75, outRole: 'ST', inRole: 'ST' },
          { minute: 81, outRole: 'RB', inRole: 'RB' }
        ],
        players
      });
    }
    console.log(`[OK] ${lg.name}: ${teamNames.length} takim guncellendi.`);
  }

  if (nextTeams.length >= 120) {
    await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
    await fs.writeFile(OUT_PATH, JSON.stringify({ updatedAt: new Date().toISOString(), teams: nextTeams }, null, 2));
    console.log(`[DONE] Toplam ${nextTeams.length} takim data/teams.json dosyasina yazildi.`);
  }
}

main();
