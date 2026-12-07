/**
 * Bot Korumasiz Otomatik Veri Cekme ve Analiz Motoru (v2 - Cift Eksenli Taktik & Tam Kadro)
 * - 10 Avrupa Ligi mac verileri: football-data.co.uk acik CSV (Cloudflare/bot engeli yok)
 * - Tam kadro & dogum tarihi (yas) verileri: football-data.org resmi ucretsiz API (limit yok, tum kadro)
 * - Kurallar:
 *   1. Son 10 mac: Ilk 5 mac %30, Son 5 mac %70 agirlik
 *   2. Kirmizi kart olan maclarda pozitif & negatif etki %50 sonumlenir
 *   3. Penalti xG ve golleri akan oyun ortalamasina %50 yansir; penalti 1e1 orani ayri tutulur
 *   4. Lig ici goreceli (yuzdelik) hesaplama ile Topsuz (press/midblock/lowblock) ve Toplu (possession/balanced/counter) dogal DNA
 *   5. Lig Zorluk Katsayisi (%70 Lig + %30 Kulup) hibrit UEFA olcegi
 */

import fs from 'node:fs';
import path from 'node:path';

const DATA_PATH = path.resolve('data/teams.json');

const LEAGUES = [
  { id: 'TR', name: 'Süper Lig', country: 'Türkiye', csvCode: 'T1', coeff: 0.82, fdCode: null },
  { id: 'EN', name: 'Premier League', country: 'İngiltere', csvCode: 'E0', coeff: 1.00, fdCode: 'PL' },
  { id: 'IT', name: 'Serie A', country: 'İtalya', csvCode: 'I1', coeff: 0.95, fdCode: 'SA' },
  { id: 'ES', name: 'La Liga', country: 'İspanya', csvCode: 'SP1', coeff: 0.94, fdCode: 'PD' },
  { id: 'DE', name: 'Bundesliga', country: 'Almanya', csvCode: 'D1', coeff: 0.93, fdCode: 'BL1' },
  { id: 'FR', name: 'Ligue 1', country: 'Fransa', csvCode: 'F1', coeff: 0.89, fdCode: 'FL1' },
  { id: 'PT', name: 'Primeira Liga', country: 'Portekiz', csvCode: 'P1', coeff: 0.86, fdCode: 'PPL' },
  { id: 'BE', name: 'Pro League', country: 'Belçika', csvCode: 'B1', coeff: 0.84, fdCode: null },
  { id: 'NL', name: 'Eredivisie', country: 'Hollanda', csvCode: 'N1', coeff: 0.83, fdCode: 'DED' },
  { id: 'GR', name: 'Super League', country: 'Yunanistan', csvCode: 'G1', coeff: 0.79, fdCode: null }
];

const SEASON_CODES = ['2627', '2526'];

function parseCSV(text) {
  const lines = text.replace(/\r/g, '').split('\n').filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = [];
    let cur = '';
    let inQuotes = false;
    for (const ch of lines[i]) {
      if (ch === '"') inQuotes = !inQuotes;
      else if (ch === ',' && !inQuotes) { vals.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    vals.push(cur.trim());
    if (vals.length < 5) continue;
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = vals[idx] ?? ''; });
    if (obj.HomeTeam && obj.AwayTeam && obj.FTHG !== '' && obj.FTAG !== '') {
      rows.push(obj);
    }
  }
  return rows;
}

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function normalizeName(name) {
  return (name || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ç/g, 'c').replace(/ö/g, 'o').replace(/ü/g, 'u')
    .replace(/\b(fc|fk|sk|jk|ac|as|sc|cf|afc|spor|kulubu|sportif)\b/g, '')
    .replace(/[^a-z0-9]/g, '');
}

async function fetchLeagueCSV(league) {
  for (const season of SEASON_CODES) {
    const url = `https://www.football-data.co.uk/mmz4281/${season}/${league.csvCode}.csv`;
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'MacSimulatoru-OpenDataBot/2.0' }
      });
      if (res.ok) {
        const txt = await res.text();
        const rows = parseCSV(txt);
        if (rows.length >= 10) {
          console.log(`[OK] ${league.name} (${season}): ${rows.length} mac cekildi.`);
          return { season, rows };
        }
      }
    } catch (err) {
      console.warn(`[WARN] ${league.name} (${season}) erisilemedi:`, err.message);
    }
  }
  return null;
}

function buildTeamMatchRecords(rows) {
  const map = new Map();
  const push = (team, rec) => {
    if (!map.has(team)) map.set(team, []);
    map.get(team).push(rec);
  };

  for (const r of rows) {
    const hg = num(r.FTHG);
    const ag = num(r.FTAG);
    const hs = num(r.HS, hg * 5 + 6);
    const as = num(r.AS, ag * 5 + 6);
    const hst = num(r.HST, Math.max(hg, Math.round(hs * 0.35)));
    const ast = num(r.AST, Math.max(ag, Math.round(as * 0.35)));
    const hc = num(r.HC, 4.5);
    const ac = num(r.AC, 4.5);
    const hf = num(r.HF, 12);
    const af = num(r.AF, 12);
    const hy = num(r.HY, 2);
    const ay = num(r.AY, 2);
    const hr = num(r.HR, 0);
    const ar = num(r.AR, 0);
    const hthg = num(r.HTHG, Math.floor(hg / 2));
    const htag = num(r.HTAG, Math.floor(ag / 2));

    // Tahmini xG
    let hXg = hst * 0.27 + Math.max(0, hs - hst) * 0.045 + hc * 0.035;
    let aXg = ast * 0.27 + Math.max(0, as - ast) * 0.045 + ac * 0.035;

    // Kirmizi kart %50 sonumleme (hem pozitif hem negatif)
    let hGoalsAdj = hg;
    let aGoalsAdj = ag;
    if (hr !== ar) {
      const avgMatchXg = 1.35;
      hXg = avgMatchXg + (hXg - avgMatchXg) * 0.50;
      aXg = avgMatchXg + (aXg - avgMatchXg) * 0.50;
      const gDiff = hg - ag;
      hGoalsAdj = Math.max(0, hg - Math.max(0, gDiff) * 0.25);
      aGoalsAdj = Math.max(0, ag - Math.max(0, -gDiff) * 0.25);
    }

    // Penalti %50 sonumleme (1e1 penalti orani ayri moduldur)
    const hPen = num(r.HPen, 0);
    const aPen = num(r.APen, 0);
    if (hPen > 0) {
      hXg = Math.max(0.2, hXg - hPen * 0.38);
      hGoalsAdj = Math.max(0, hGoalsAdj - hPen * 0.50);
    }
    if (aPen > 0) {
      aXg = Math.max(0.2, aXg - aPen * 0.38);
      aGoalsAdj = Math.max(0, aGoalsAdj - aPen * 0.50);
    }

    const hPts = hg > ag ? 3 : hg === ag ? 1 : 0;
    const aPts = ag > hg ? 3 : hg === ag ? 1 : 0;

    push(r.HomeTeam, {
      isHome: true, pts: hPts, gf: hGoalsAdj, ga: aGoalsAdj,
      xg: hXg, xga: aXg, shots: hs, sot: hst, shotsAgainst: as,
      corners: hc, cornersAgainst: ac, fouls: hf, yellows: hy, reds: hr,
      secondHalfGf: Math.max(0, hg - hthg), secondHalfGa: Math.max(0, ag - htag)
    });

    push(r.AwayTeam, {
      isHome: false, pts: aPts, gf: aGoalsAdj, ga: hGoalsAdj,
      xg: aXg, xga: hXg, shots: as, sot: ast, shotsAgainst: hs,
      corners: ac, cornersAgainst: hc, fouls: af, yellows: ay, reds: ar,
      secondHalfGf: Math.max(0, ag - htag), secondHalfGa: Math.max(0, hg - hthg)
    });
  }
  return map;
}

/**
 * Son 10 Mac: Ilk 5 (%30) + Son 5 (%70) Agirlikli Hesaplama
 */
function weightedLast10(records) {
  const last10 = records.slice(-10);
  if (last10.length === 0) return null;

  const avg = (arr, key) => arr.reduce((s, x) => s + x[key], 0) / arr.length;
  const calc = (key) => {
    if (last10.length <= 5) return avg(last10, key);
    const recent5 = last10.slice(-5);
    const prevBlock = last10.slice(0, last10.length - 5);
    return avg(prevBlock, key) * 0.30 + avg(recent5, key) * 0.70;
  };

  const xg = Number(calc('xg').toFixed(2));
  const xga = Number(calc('xga').toFixed(2));
  const gf = Number(calc('gf').toFixed(2));
  const ga = Number(calc('ga').toFixed(2));
  const shots = Number(calc('shots').toFixed(1));
  const sot = Number(calc('sot').toFixed(1));
  const shotsAgainst = Number(calc('shotsAgainst').toFixed(1));
  const corners = Number(calc('corners').toFixed(1));
  const cornersAgainst = Number(calc('cornersAgainst').toFixed(1));
  const fouls = Number(calc('fouls').toFixed(1));
  const yellows = Number(calc('yellows').toFixed(2));
  const reds = Number(calc('reds').toFixed(2));
  const ptsWeighted = Number((calc('pts') * 10).toFixed(1));

  const finishingEff = Number(clamp(gf / Math.max(0.55, xg), 0.78, 1.25).toFixed(2));
  const gkDelta = Number(clamp(xga - ga, -0.45, 0.45).toFixed(2));

  const shotShare = shots / Math.max(1, shots + shotsAgainst);
  const cornerShare = corners / Math.max(1, corners + cornersAgainst);
  const controlIndex = shotShare * 0.65 + cornerShare * 0.35;

  const possession = Math.round(clamp(32 + controlIndex * 36, 36, 67));
  // Gercekci PPDA kalibrasyonu (baskin takimlar 8.0-10.2, orta blok 10.3-12.5, kati savunma 12.6+)
  const pressRaw = controlIndex * 0.55 + clamp((14 - shotsAgainst) / 10, -0.3, 0.5) * 0.30 + clamp((fouls - 10) / 10, -0.2, 0.4) * 0.15;
  const ppda = Number(clamp(15.4 - pressRaw * 9.8, 7.6, 16.4).toFixed(1));

  const highRecoveryPct = Math.round(clamp(39 - ppda * 1.65, 11, 34));
  const dangerousTurnoverRisk = Number(clamp((possession > 53 ? 0.54 : 0.40) + (xga / 3.6), 0.25, 0.84).toFixed(2));
  const lateNet = calc('secondHalfGf') - calc('secondHalfGa');
  const lateStamina = Number(clamp(1.0 + lateNet * 0.08, 0.84, 1.16).toFixed(2));

  return {
    formWeighted30: ptsWeighted,
    xg, xga, gf, ga, finishingEff, gkDelta,
    shots, sot, shotsAgainst, corners, fouls, yellows, reds,
    possession, ppda,
    _controlIndex: controlIndex,
    _pressRaw: pressRaw,
    highRecoveryPct, dangerousTurnoverRisk, lateStamina,
    matchesCount: last10.length
  };
}

/**
 * Lig ici goreceli siralama ile Cift Eksenli Dogal Oyun Tarzi (Topsuz + Toplu)
 * Boylece baskin takimlar (GS, FB, BJK, City, Arsenal vb.) ayni anda Onde Pres + Topa Sahip Olma alabilir.
 */
function assignLeagueRelativeTactics(teamEntries) {
  if (!teamEntries.length) return;
  const n = teamEntries.length;

  const byControl = [...teamEntries].sort((a, b) => b.stats._controlIndex - a.stats._controlIndex);
  const byPress = [...teamEntries].sort((a, b) => a.stats.ppda - b.stats.ppda);

  const controlRank = new Map(byControl.map((x, idx) => [x.teamName, idx / Math.max(1, n - 1)]));
  const pressRank = new Map(byPress.map((x, idx) => [x.teamName, idx / Math.max(1, n - 1)]));

  for (const item of teamEntries) {
    const cPct = controlRank.get(item.teamName) ?? 0.5; // 0 = en yuksek topa sahip olma
    const pPct = pressRank.get(item.teamName) ?? 0.5;   // 0 = en yogun onde pres

    // Toplu Oyun (On-Ball)
    let naturalOnBall = 'balanced';
    if (cPct <= 0.36 || item.stats.possession >= 55) naturalOnBall = 'possession';
    else if (cPct >= 0.68 || item.stats.possession <= 45) naturalOnBall = 'counter';

    // Topsuz Oyun (Off-Ball)
    let naturalOffBall = 'midblock';
    if (pPct <= 0.36 || item.stats.ppda <= 10.0) naturalOffBall = 'press';
    else if (pPct >= 0.70 || item.stats.ppda >= 13.0) naturalOffBall = 'lowblock';

    item.stats.naturalOffBall = naturalOffBall;
    item.stats.naturalOnBall = naturalOnBall;
    // Geriye donuk uyumluluk
    item.stats.naturalTactic = naturalOffBall === 'press' ? 'press'
      : naturalOnBall === 'possession' ? 'possession'
      : naturalOffBall === 'lowblock' ? 'lowblock' : 'counter';

    delete item.stats._controlIndex;
    delete item.stats._pressRaw;
  }
}

/**
 * football-data.org resmi ucretsiz API ile TAM KADRO ve gercek yas cekme (14 oyuncu siniri kaldirildi)
 */
async function fetchOfficialSquads(apiKey) {
  if (!apiKey) {
    console.log('[INFO] FOOTBALL_DATA_API_KEY tanimli degil; mevcut kadro/yas verileri korunuyor.');
    return new Map();
  }
  const squadMap = new Map();
  const targetLeagues = LEAGUES.filter(l => l.fdCode);
  const posOrder = { GK: 0, DF: 1, MF: 2, FW: 3 };

  for (const lg of targetLeagues) {
    try {
      const res = await fetch(`https://api.football-data.org/v4/competitions/${lg.fdCode}/teams`, {
        headers: { 'X-Auth-Token': apiKey }
      });
      if (!res.ok) continue;
      const json = await res.json();
      for (const t of (json.teams || [])) {
        if (!Array.isArray(t.squad) || t.squad.length === 0) continue;
        let fwRank = 0;
        let mfRank = 0;
        const players = t.squad.map((p) => {
          const birthYear = p.dateOfBirth ? Number(p.dateOfBirth.slice(0, 4)) : 1998;
          const age = clamp(new Date().getFullYear() - birthYear, 16, 42);
          const posRaw = (p.position || '').toLowerCase();
          const pos = posRaw.includes('goal') ? 'GK'
            : posRaw.includes('def') || posRaw.includes('back') ? 'DF'
            : posRaw.includes('off') || posRaw.includes('forw') || posRaw.includes('wing') || posRaw.includes('strik') ? 'FW' : 'MF';

          let goalWeight = 3;
          let impact = 1.0;
          if (pos === 'FW') {
            fwRank++;
            goalWeight = fwRank <= 2 ? 26 : fwRank <= 4 ? 15 : 8;
            impact = fwRank <= 2 ? 1.5 : 1.0;
          } else if (pos === 'MF') {
            mfRank++;
            goalWeight = mfRank <= 3 ? 10 : 5;
            impact = mfRank <= 3 ? 1.3 : 0.9;
          } else if (pos === 'DF') {
            goalWeight = 3;
            impact = 1.1;
          } else {
            goalWeight = 0;
            impact = 1.4;
          }
          return {
            name: p.name,
            pos,
            age,
            goalWeight,
            impact,
            penRate: pos === 'FW' ? 0.80 : pos === 'GK' ? 0.24 : 0.74
          };
        }).sort((a, b) => (posOrder[a.pos] - posOrder[b.pos]) || (b.goalWeight - a.goalWeight));

        squadMap.set(normalizeName(t.shortName || t.name), players);
        squadMap.set(normalizeName(t.name), players);
      }
      await new Promise(r => setTimeout(r, 6500));
    } catch (err) {
      console.warn(`[WARN] Squad API (${lg.fdCode}):`, err.message);
    }
  }
  return squadMap;
}

function makeDefaultSquad(teamName) {
  return [
    { name: `${teamName} As Kaleci`, pos: 'GK', age: 29, goalWeight: 0, impact: 1.5, penRate: 0.24 },
    { name: `${teamName} Yedek Kaleci`, pos: 'GK', age: 24, goalWeight: 0, impact: 0.7, penRate: 0.20 },
    { name: `${teamName} Stoper #4`, pos: 'DF', age: 28, goalWeight: 4, impact: 1.3, penRate: 0.65 },
    { name: `${teamName} Stoper #5`, pos: 'DF', age: 27, goalWeight: 3, impact: 1.2, penRate: 0.64 },
    { name: `${teamName} Sağ Bek #2`, pos: 'DF', age: 25, goalWeight: 3, impact: 1.1, penRate: 0.68 },
    { name: `${teamName} Sol Bek #3`, pos: 'DF', age: 26, goalWeight: 3, impact: 1.1, penRate: 0.68 },
    { name: `${teamName} Rotasyon Defans #15`, pos: 'DF', age: 23, goalWeight: 2, impact: 0.8, penRate: 0.62 },
    { name: `${teamName} Ön Libero #6`, pos: 'MF', age: 28, goalWeight: 5, impact: 1.3, penRate: 0.72 },
    { name: `${teamName} Merkez Orta Saha #8`, pos: 'MF', age: 26, goalWeight: 9, impact: 1.3, penRate: 0.75 },
    { name: `${teamName} On Numara #10`, pos: 'MF', age: 27, goalWeight: 14, impact: 1.4, penRate: 0.80 },
    { name: `${teamName} Rotasyon Orta Saha #14`, pos: 'MF', age: 23, goalWeight: 6, impact: 0.9, penRate: 0.72 },
    { name: `${teamName} Sağ Kanat #7`, pos: 'FW', age: 25, goalWeight: 18, impact: 1.3, penRate: 0.77 },
    { name: `${teamName} Sol Kanat #11`, pos: 'FW', age: 24, goalWeight: 19, impact: 1.3, penRate: 0.77 },
    { name: `${teamName} Santrfor #9`, pos: 'FW', age: 27, goalWeight: 32, impact: 1.6, penRate: 0.82 },
    { name: `${teamName} Yedek Santrfor #19`, pos: 'FW', age: 22, goalWeight: 12, impact: 0.9, penRate: 0.76 }
  ];
}

async function main() {
  const existing = fs.existsSync(DATA_PATH)
    ? JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'))
    : { updatedAt: null, leagues: LEAGUES, teams: [] };

  const existingByNorm = new Map();
  for (const t of (existing.teams || [])) {
    existingByNorm.set(`${t.leagueId}:${normalizeName(t.name)}`, t);
  }

  const officialSquads = await fetchOfficialSquads(process.env.FOOTBALL_DATA_API_KEY);
  const updatedTeams = [...(existing.teams || [])];
  const updatedIndex = new Map(updatedTeams.map((t, i) => [`${t.leagueId}:${normalizeName(t.name)}`, i]));

  for (const league of LEAGUES) {
    const fetched = await fetchLeagueCSV(league);
    if (!fetched) continue;

    const matchRecords = buildTeamMatchRecords(fetched.rows);
    const leagueEntries = [];
    for (const [teamName, recs] of matchRecords.entries()) {
      const stats = weightedLast10(recs);
      if (stats) leagueEntries.push({ teamName, stats });
    }

    // Lig ici goreceli olarak Topsuz + Toplu dogal taktikleri ata
    assignLeagueRelativeTactics(leagueEntries);

    for (const { teamName, stats } of leagueEntries) {
      const norm = normalizeName(teamName);
      const key = `${league.id}:${norm}`;
      const existingTeam = existingByNorm.get(key);
      const apiPlayers = officialSquads.get(norm);

      const merged = existingTeam ? {
        ...existingTeam,
        ...stats,
        leagueCoeff: league.coeff,
        players: apiPlayers || existingTeam.players
      } : {
        id: `${league.id}_${norm.slice(0, 10)}`,
        code: teamName.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'CLB',
        name: teamName,
        leagueId: league.id,
        uefaCup: null,
        leagueCoeff: league.coeff,
        clubCoeff: Number((league.coeff - 0.04).toFixed(2)),
        colors: ['#1e293b', '#38bdf8'],
        pattern: 'solid',
        corridors: { left: 33, center: 34, right: 33 },
        penWonRate: 0.20,
        penConcededRate: 0.18,
        gkPenaltySaveRate: 0.23,
        players: apiPlayers || makeDefaultSquad(teamName),
        ...stats
      };

      if (updatedIndex.has(key)) {
        updatedTeams[updatedIndex.get(key)] = merged;
      } else {
        updatedIndex.set(key, updatedTeams.length);
        updatedTeams.push(merged);
      }
    }
  }

  const output = {
    updatedAt: new Date().toISOString(),
    sourceNote: 'Football-Data.co.uk Open CSV (30/70 Son 10 Mac + %50 Kirmizi/Penalti + Cift Eksenli Taktik)',
    leagues: LEAGUES.map(({ id, name, country, coeff }) => ({ id, name, country, coeff })),
    teams: updatedTeams
  };

  fs.writeFileSync(DATA_PATH, JSON.stringify(output, null, 2), 'utf-8');
  console.log(`[DONE] ${updatedTeams.length} takim basariyla data/teams.json dosyasina yazildi.`);
}

main().catch(err => {
  console.error('[FATAL]', err);
  process.exit(1);
});
