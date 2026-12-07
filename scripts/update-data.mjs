/**
 * Bot Korumasiz Otomatik Veri Cekme ve Analiz Motoru (Sifir Dis Bagimlilik)
 * - 10 Avrupa Ligi mac verileri: football-data.co.uk acik CSV (Cloudflare/bot engeli yok)
 * - Opsiyonel kadro & dogum tarihi (yas) verileri: football-data.org resmi ucretsiz API
 * - Kurallar:
 *   1. Son 10 mac: Ilk 5 mac %30, Son 5 mac %70 agirlik
 *   2. Kirmizi kart olan maclarda pozitif & negatif etki %50 sonumlenir
 *   3. Penalti xG ve golleri akan oyun ortalamasina %50 yansir; penalti 1e1 orani ayri tutulur
 *   4. Lig Zorluk Katsayisi (%70 Lig + %30 Kulup) hibrit UEFA olcegi
 *   5. PPDA/topa sahip olma/baski verilerinden dogal oyun tarzi otomatik cikarilir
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

const SEASON_CODES = ['2627', '2526']; // Once 2026-27 denenir, henuz acilmadiysa 2025-26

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
        headers: { 'User-Agent': 'MacSimulatoru-OpenDataBot/1.0' }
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

/**
 * Tahmini xG + Kirmizi Kart %50 Sonumleme + Penalti %50 Dengeleme
 */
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

    // Ham tahmini xG (isabetli sut + isabetsiz sut + korner)
    let hXg = hst * 0.27 + Math.max(0, hs - hst) * 0.045 + hc * 0.035;
    let aXg = ast * 0.27 + Math.max(0, as - ast) * 0.045 + ac * 0.035;

    // Kirmizi kart kurali: 11'e 10 dengesizliginde (HR !== AR) uretilen ve verilen
    // farkin kirmizi sonrasi kismi ortalama %50 sonumlenir (hem pozitif hem negatif)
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

    // Penalti kurali: CSV'de penalti sayisi yoksa olasi penalti gurultusunu yumusat
    // (eger penalti sutunu varsa penalti xG 0.76 * 0.50 olarak uygulanir)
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
      corners: hc, fouls: hf, yellows: hy, reds: hr,
      secondHalfGf: Math.max(0, hg - hthg), secondHalfGa: Math.max(0, ag - htag)
    });

    push(r.AwayTeam, {
      isHome: false, pts: aPts, gf: aGoalsAdj, ga: hGoalsAdj,
      xg: aXg, xga: hXg, shots: as, sot: ast, shotsAgainst: hs,
      corners: ac, fouls: af, yellows: ay, reds: ar,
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
  const fouls = Number(calc('fouls').toFixed(1));
  const yellows = Number(calc('yellows').toFixed(2));
  const reds = Number(calc('reds').toFixed(2));
  const ptsWeighted = Number((calc('pts') * 10).toFixed(1)); // 0-30 olcegi

  // Bitiricilik verimi (Gol / xG)
  const finishingEff = Number(clamp(gf / Math.max(0.55, xg), 0.78, 1.25).toFixed(2));
  // Kaleci kurtaris deltasi (xGA - GA)
  const gkDelta = Number(clamp(xga - ga, -0.45, 0.45).toFixed(2));

  // Topla oynama, PPDA ve dogal taktik cikarimi
  const shotShare = shots / Math.max(1, shots + shotsAgainst);
  const possession = Math.round(clamp(36 + shotShare * 28, 37, 66));
  const ppda = Number(clamp(16.5 - shotShare * 7.5 - (fouls > 13 ? 0.9 : 0), 7.5, 16.5).toFixed(1));

  let naturalTactic = 'counter';
  if (ppda <= 9.8 && possession >= 50) naturalTactic = 'press';
  else if (possession >= 54) naturalTactic = 'possession';
  else if (ppda >= 13.5 && possession <= 45) naturalTactic = 'lowblock';
  else naturalTactic = 'counter';

  // 3 Bolge top kazanma ve kaybi profili (taktik/PPDA uyumlu)
  const highRecoveryPct = Math.round(clamp(38 - ppda * 1.6, 10, 34));
  const dangerousTurnoverRisk = Number(clamp((possession > 53 ? 0.55 : 0.40) + (xga / 3.5), 0.25, 0.85).toFixed(2));

  // Son 15 dk / ikinci yari kondisyon dengesi
  const lateNet = calc('secondHalfGf') - calc('secondHalfGa');
  const lateStamina = Number(clamp(1.0 + lateNet * 0.08, 0.84, 1.16).toFixed(2));

  return {
    formWeighted30: ptsWeighted,
    xg, xga, gf, ga, finishingEff, gkDelta,
    shots, sot, corners, fouls, yellows, reds,
    possession, ppda, naturalTactic,
    highRecoveryPct, dangerousTurnoverRisk, lateStamina,
    matchesCount: last10.length
  };
}

/**
 * Opsiyonel: football-data.org resmi ucretsiz API ile guncel kadro ve yas cekme (bot engeli SIFIR)
 */
async function fetchOfficialSquads(apiKey) {
  if (!apiKey) {
    console.log('[INFO] FOOTBALL_DATA_API_KEY tanimli degil; mevcut kadro/yas verileri korunuyor.');
    return new Map();
  }
  const squadMap = new Map();
  const targetLeagues = LEAGUES.filter(l => l.fdCode);
  for (const lg of targetLeagues) {
    try {
      const res = await fetch(`https://api.football-data.org/v4/competitions/${lg.fdCode}/teams`, {
        headers: { 'X-Auth-Token': apiKey }
      });
      if (!res.ok) continue;
      const json = await res.json();
      for (const t of (json.teams || [])) {
        if (!Array.isArray(t.squad) || t.squad.length === 0) continue;
        const players = t.squad.slice(0, 14).map((p, idx) => {
          const birthYear = p.dateOfBirth ? Number(p.dateOfBirth.slice(0, 4)) : 1998;
          const age = clamp(new Date().getFullYear() - birthYear, 17, 41);
          const posRaw = (p.position || '').toLowerCase();
          const pos = posRaw.includes('goal') ? 'GK'
            : posRaw.includes('def') || posRaw.includes('back') ? 'DF'
            : posRaw.includes('off') || posRaw.includes('forw') || posRaw.includes('wing') ? 'FW' : 'MF';
          const goalWeight = pos === 'FW' ? (idx < 3 ? 28 : 16) : pos === 'MF' ? 11 : pos === 'DF' ? 4 : 0;
          return { name: p.name, pos, age, goalWeight, penRate: pos === 'FW' ? 0.80 : 0.72 };
        });
        squadMap.set(normalizeName(t.shortName || t.name), players);
        squadMap.set(normalizeName(t.name), players);
      }
      // Ucretsiz API hiz limiti: dakikada 10 istek -> 6.5 sn bekleme
      await new Promise(r => setTimeout(r, 6500));
    } catch (err) {
      console.warn(`[WARN] Squad API (${lg.fdCode}):`, err.message);
    }
  }
  return squadMap;
}

function makeDefaultPlayers(teamName) {
  return [
    { name: `${teamName} #9 (Santrfor)`, pos: 'FW', age: 26, goalWeight: 32, penRate: 0.81 },
    { name: `${teamName} #11 (Kanat)`, pos: 'FW', age: 24, goalWeight: 22, penRate: 0.76 },
    { name: `${teamName} #7 (Kanat)`, pos: 'FW', age: 25, goalWeight: 18, penRate: 0.75 },
    { name: `${teamName} #10 (On Numara)`, pos: 'MF', age: 27, goalWeight: 14, penRate: 0.79 },
    { name: `${teamName} #8 (Merkez)`, pos: 'MF', age: 26, goalWeight: 8, penRate: 0.72 },
    { name: `${teamName} #4 (Stoper)`, pos: 'DF', age: 28, goalWeight: 4, penRate: 0.65 },
    { name: `${teamName} #1 (Kaleci)`, pos: 'GK', age: 29, goalWeight: 0, penRate: 0.24 }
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
    for (const [teamName, recs] of matchRecords.entries()) {
      const stats = weightedLast10(recs);
      if (!stats) continue;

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
        players: apiPlayers || makeDefaultPlayers(teamName),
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
    sourceNote: 'Football-Data.co.uk Open CSV (30/70 Son 10 Mac + %50 Kirmizi/Penalti Filtresi)',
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
