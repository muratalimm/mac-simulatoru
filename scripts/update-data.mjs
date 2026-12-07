/**
 * Bot Korumasiz, API Anahtarsiz Otomatik Veri & Tam Kadro Motoru (v4)
 * - 10 Avrupa Ligi mac verileri: football-data.co.uk acik CSV
 * - 10 Ligin TAMAMINA (Super Lig, Belcika, Yunanistan dahil) gercek tam kadro + yas + sezon gol/mac istatistigi: ESPN Acik JSON API
 * - 3 UEFA Kupasi (UCL, UEL, UECL - 36'sar takim) resmi liste + diger liglerden gelen Avrupa takimlari: ESPN Standings & Roster API
 * - Motor Kurallari:
 *   1) Son 10 Mac: Ilk 5 (%30) + Son 5 (%70) agirlik
 *   2) Kirmizi kart & penalti %50 sonumleme (1e1 penalti ayri moduldur)
 *   3) Lig ici goreceli Cift Eksenli Dogal Taktik (Topsuz + Toplu)
 *   4) Lig ici akilli isim eslestirici (kisaltma/yazim farki yuzunden kopya veya bos kadro birakmaz)
 */

import fs from 'node:fs';
import path from 'node:path';

const DATA_PATH = path.resolve('data/teams.json');

const LEAGUES = [
  { id: 'TR', name: 'Süper Lig',      country: 'Türkiye',    csvCode: 'T1',  espnSlug: 'tur.1', coeff: 0.82 },
  { id: 'EN', name: 'Premier League', country: 'İngiltere',  csvCode: 'E0',  espnSlug: 'eng.1', coeff: 1.00 },
  { id: 'IT', name: 'Serie A',        country: 'İtalya',     csvCode: 'I1',  espnSlug: 'ita.1', coeff: 0.95 },
  { id: 'ES', name: 'La Liga',        country: 'İspanya',    csvCode: 'SP1', espnSlug: 'esp.1', coeff: 0.94 },
  { id: 'DE', name: 'Bundesliga',     country: 'Almanya',    csvCode: 'D1',  espnSlug: 'ger.1', coeff: 0.93 },
  { id: 'FR', name: 'Ligue 1',        country: 'Fransa',     csvCode: 'F1',  espnSlug: 'fra.1', coeff: 0.89 },
  { id: 'PT', name: 'Primeira Liga',  country: 'Portekiz',   csvCode: 'P1',  espnSlug: 'por.1', coeff: 0.86 },
  { id: 'BE', name: 'Pro League',     country: 'Belçika',    csvCode: 'B1',  espnSlug: 'bel.1', coeff: 0.84 },
  { id: 'NL', name: 'Eredivisie',     country: 'Hollanda',   csvCode: 'N1',  espnSlug: 'ned.1', coeff: 0.83 },
  { id: 'GR', name: 'Super League',   country: 'Yunanistan', csvCode: 'G1',  espnSlug: 'gre.1', coeff: 0.79 }
];

const UEFA_CUPS = [
  { code: 'UCL',  espnSlug: 'uefa.champions',   defaultCoeff: 0.80 },
  { code: 'UEL',  espnSlug: 'uefa.europa',      defaultCoeff: 0.76 },
  { code: 'UECL', espnSlug: 'uefa.europa.conf', defaultCoeff: 0.72 }
];

const SEASON_CODES = ['2627', '2526'];

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; MacSimulatoruBot/4.0)',
  'Accept': 'application/json, text/plain, */*'
};

// CSV ve ESPN arasindaki meshur kisaltmalari tek anahtarda toplar
const NAME_ALIASES = {
  // Turkiye
  'buyuksehyr': 'basaksehir',
  'istanbulbasaksehir': 'basaksehir',
  'basaksehir': 'basaksehir',
  'amed': 'amed',
  'amedsportif': 'amed',
  'karagumruk': 'fatihkaragumruk',
  'gaziantep': 'gaziantep',
  'gaziantepbb': 'gaziantep',
  'eyup': 'eyupspor',
  'eyupspor': 'eyupspor',
  'goztepe': 'goztepe',
  'samsun': 'samsunspor',
  'samsunspor': 'samsunspor',
  'kasimpasa': 'kasimpasa',
  'kayseri': 'kayserispor',
  'kayserispor': 'kayserispor',
  'konya': 'konyaspor',
  'konyaspor': 'konyaspor',
  'rize': 'rizespor',
  'caykurrize': 'rizespor',
  'caykurrizespor': 'rizespor',
  'rizespor': 'rizespor',
  'alanya': 'alanyaspor',
  'alanyaspor': 'alanyaspor',
  'antalya': 'antalyaspor',
  'antalyaspor': 'antalyaspor',
  'kocaeli': 'kocaelispor',
  'kocaelispor': 'kocaelispor',
  'genclerbirligi': 'genclerbirligi',
  'bodrum': 'bodrum',
  'hatay': 'hatayspor',
  'sivas': 'sivasspor',
  'adanademir': 'adanademirspor',
  // Ingiltere
  'mancity': 'manchestercity',
  'manchestercity': 'manchestercity',
  'manunited': 'manchesterunited',
  'manutd': 'manchesterunited',
  'manchesterunited': 'manchesterunited',
  'nottmforest': 'nottinghamforest',
  'nottingham': 'nottinghamforest',
  'nottinghamforest': 'nottinghamforest',
  'spurs': 'tottenham',
  'tottenhamhotspur': 'tottenham',
  'wolves': 'wolverhampton',
  'wolverhamptonwanderers': 'wolverhampton',
  'newcastleunited': 'newcastle',
  'westhamunited': 'westham',
  'brightonhovealbion': 'brighton',
  'brightonandhovealbion': 'brighton',
  'leicestercity': 'leicester',
  'leedsunited': 'leeds',
  'ipswichtown': 'ipswich',
  // Ispanya
  'betis': 'realbetis',
  'realbetisbalompie': 'realbetis',
  'athmadrid': 'atleticomadrid',
  'atleticodemadrid': 'atleticomadrid',
  'atletico': 'atleticomadrid',
  'athbilbao': 'athleticclub',
  'athleticbilbao': 'athleticclub',
  'athleticclub': 'athleticclub',
  'sociedad': 'realsociedad',
  'vallecano': 'rayovallecano',
  'celta': 'celtavigo',
  'espanol': 'espanyol',
  'alaves': 'deportivoalaves',
  // Almanya
  'bayernmunich': 'bayernmunih',
  'bayernmunchen': 'bayernmunih',
  'bayernmunih': 'bayernmunih',
  'einfrankfurt': 'eintrachtfrankfurt',
  'frankfurt': 'eintrachtfrankfurt',
  'dortmund': 'borussiadortmund',
  'mgladbach': 'borussiamonchengladbach',
  'monchengladbach': 'borussiamonchengladbach',
  'leverkusen': 'bayerleverkusen',
  'bayer04leverkusen': 'bayerleverkusen',
  'rbleipzig': 'leipzig',
  'fsvmainz05': 'mainz',
  'mainz05': 'mainz',
  'fckoln': 'koln',
  'cologne': 'koln',
  'stpauli': 'stpauli',
  'werderbremen': 'werderbremen',
  'bremen': 'werderbremen',
  'hamburg': 'hamburger',
  'hsv': 'hamburger',
  // Fransa
  'parissg': 'parissaintgermain',
  'psg': 'parissaintgermain',
  'parissaintgermain': 'parissaintgermain',
  'staderennais': 'rennes',
  'olympiquemarseille': 'marseille',
  'olympiquelyonnais': 'lyon',
  'losclille': 'lille',
  'asmonaco': 'monaco',
  'ogcnice': 'nice',
  'stadebrestois': 'brest',
  'brestois': 'brest',
  'stadedereims': 'reims',
  'saintetienne': 'stetienne',
  // Italya
  'internazionale': 'inter',
  'intermilan': 'inter',
  'acmilan': 'milan',
  'hellasverona': 'verona',
  'asroma': 'roma',
  'sslazio': 'lazio',
  'sscnapoli': 'napoli',
  // Portekiz, Hollanda, Belcika, Yunanistan
  'splisbon': 'sportingcp',
  'sportingcp': 'sportingcp',
  'sportinglisbon': 'sportingcp',
  'spbraga': 'braga',
  'vitoriaguimaraes': 'guimaraes',
  'guimaraes': 'guimaraes',
  'estreladaamadora': 'estrela',
  'estrelaamadora': 'estrela',
  'psv': 'psveindhoven',
  'psveindhoven': 'psveindhoven',
  'azalkmaar': 'az',
  'az': 'az',
  'feyenoordrotterdam': 'feyenoord',
  'ajaxamsterdam': 'ajax',
  'gowaheadeagles': 'goaheadeagles',
  'goaheadeagles': 'goaheadeagles',
  'fortsittard': 'fortunasittard',
  'unionsaintgilloise': 'unionsg',
  'royaleunionsaintgilloise': 'unionsg',
  'stgillois': 'unionsg',
  'sttruiden': 'sinttruiden',
  'sinttruidense': 'sinttruiden',
  'standard': 'standardliege',
  'olympiacos': 'olympiakos',
  'olympiakos': 'olympiakos',
  'paokthessaloniki': 'paok',
  'paoksalonika': 'paok',
  'aekathens': 'aek',
  'oficrete': 'ofi',
  'asterastripolis': 'asterastripolis',
  'asteras': 'asterastripolis',
  'panserraikos': 'panserraikos',
  'atromitosathens': 'atromitos',
  'volosnfc': 'volos'
};

const DISPLAY_OVERRIDES = {
  'besiktas': 'Beşiktaş',
  'fenerbahce': 'Fenerbahçe',
  'galatasaray': 'Galatasaray',
  'trabzonspor': 'Trabzonspor',
  'basaksehir': 'Başakşehir',
  'bayernmunih': 'Bayern Münih',
  'manchestercity': 'Manchester City',
  'manchesterunited': 'Manchester United',
  'parissaintgermain': 'Paris Saint-Germain',
  'olympiakos': 'Olympiakos'
};

const FALLBACK_COLORS = [
  ['#1d4ed8', '#f8fafc'], ['#b91c1c', '#f8fafc'], ['#047857', '#f8fafc'],
  ['#7c3aed', '#f8fafc'], ['#c2410c', '#1e293b'], ['#0f766e', '#fde047'],
  ['#be123c', '#111827'], ['#334155', '#38bdf8'], ['#991b1b', '#facc15']
];

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function normalizeWords(name) {
  return (name || '')
    .toLowerCase()
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ç/g, 'c').replace(/ö/g, 'o').replace(/ü/g, 'u')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w && !['fc','fk','sk','jk','ac','as','sc','cf','afc','rc','rcd','ud','cd','sd','sv','vfl','vfb','tsg','bsc','fsv','ssc','ss','us','uc','ogc','aj','osc','sl','gd','krc','kv','kvc','kaa','pae','as','de','la','le','el','di','da','do','and','the','club','futbol','kulubu','sportif','a','s'].includes(w));
}

function canonicalKey(name) {
  const joined = normalizeWords(name).join('');
  return NAME_ALIASES[joined] || joined;
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const v0 = Array.from({ length: b.length + 1 }, (_, i) => i);
  const v1 = new Array(b.length + 1);
  for (let i = 0; i < a.length; i++) {
    v1[0] = i + 1;
    for (let j = 0; j < b.length; j++) {
      const cost = a[i] === b[j] ? 0 : 1;
      v1[j + 1] = Math.min(v1[j] + 1, v0[j + 1] + 1, v0[j] + cost);
    }
    for (let j = 0; j <= b.length; j++) v0[j] = v1[j];
  }
  return v0[b.length];
}

function similarityScore(nameA, nameB) {
  const kA = canonicalKey(nameA);
  const kB = canonicalKey(nameB);
  if (!kA || !kB) return 0;
  if (kA === kB) return 1.0;
  if (kA.length >= 4 && kB.length >= 4 && (kA.includes(kB) || kB.includes(kA))) {
    return 0.88;
  }
  const wA = new Set(normalizeWords(nameA));
  const wB = new Set(normalizeWords(nameB));
  let inter = 0;
  for (const w of wA) {
    if (wB.has(w)) inter++;
    else {
      for (const wb of wB) {
        if (w.length >= 4 && wb.length >= 4 && (w.startsWith(wb) || wb.startsWith(w))) {
          inter += 0.85;
          break;
        }
      }
    }
  }
  const jaccard = inter / Math.max(1, Math.max(wA.size, wB.size));
  const levSim = 1 - levenshtein(kA, kB) / Math.max(kA.length, kB.length);
  return Math.max(jaccard * 0.92, levSim);
}

function findBestEspnTeam(csvTeamName, espnTeams, usedIds = null) {
  let best = null;
  let bestScore = 0;
  for (const et of espnTeams) {
    if (usedIds && usedIds.has(et.id)) continue;
    const s1 = similarityScore(csvTeamName, et.displayName);
    const s2 = similarityScore(csvTeamName, et.shortDisplayName);
    const s3 = similarityScore(csvTeamName, et.name);
    const sc = Math.max(s1, s2, s3);
    if (sc > bestScore) {
      bestScore = sc;
      best = et;
    }
  }
  return bestScore >= 0.56 ? best : null;
}

function formatHex(hex, fallback) {
  if (!hex || typeof hex !== 'string') return fallback;
  const clean = hex.replace(/^#/, '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean}`;
  return fallback;
}

function hashColor(key) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return FALLBACK_COLORS[h % FALLBACK_COLORS.length];
}

async function fetchJsonSafe(url, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS });
      if (res.ok) return await res.json();
      if (res.status === 404) return null;
    } catch (_) {}
    if (attempt < retries) await sleep(500 * (attempt + 1));
  }
  return null;
}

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

async function fetchLeagueCSV(league) {
  for (const season of SEASON_CODES) {
    const url = `https://www.football-data.co.uk/mmz4281/${season}/${league.csvCode}.csv`;
    try {
      const res = await fetch(url, { headers: HEADERS });
      if (res.ok) {
        const txt = await res.text();
        const rows = parseCSV(txt);
        if (rows.length >= 10) {
          console.log(`[OK] CSV ${league.name} (${season}): ${rows.length} mac.`);
          return { season, rows };
        }
      }
    } catch (err) {
      console.warn(`[WARN] CSV ${league.name} (${season}):`, err.message);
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

    let hXg = hst * 0.27 + Math.max(0, hs - hst) * 0.045 + hc * 0.035;
    let aXg = ast * 0.27 + Math.max(0, as - ast) * 0.045 + ac * 0.035;

    // Kirmizi kart %50 sonumleme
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

    // Penalti %50 sonumleme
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
      isHome: true, pts: hPts, gfRaw: hg, gaRaw: ag, gf: hGoalsAdj, ga: aGoalsAdj,
      xg: hXg, xga: aXg, shots: hs, sot: hst, shotsAgainst: as,
      corners: hc, cornersAgainst: ac, fouls: hf, yellows: hy, reds: hr,
      secondHalfGf: Math.max(0, hg - hthg), secondHalfGa: Math.max(0, ag - htag)
    });

    push(r.AwayTeam, {
      isHome: false, pts: aPts, gfRaw: ag, gaRaw: hg, gf: aGoalsAdj, ga: hGoalsAdj,
      xg: aXg, xga: hXg, shots: as, sot: ast, shotsAgainst: hs,
      corners: ac, cornersAgainst: hc, fouls: af, yellows: ay, reds: ar,
      secondHalfGf: Math.max(0, ag - htag), secondHalfGa: Math.max(0, hg - hthg)
    });
  }
  return map;
}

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

  const seasonPpg = avg(records, 'pts');
  const seasonGd = records.reduce((s, x) => s + (x.gfRaw - x.gaRaw), 0);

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
    _seasonPpg: seasonPpg,
    _seasonGd: seasonGd,
    highRecoveryPct, dangerousTurnoverRisk, lateStamina,
    matchesCount: last10.length
  };
}

function assignLeagueRelativeTactics(teamEntries) {
  if (!teamEntries.length) return;
  const n = teamEntries.length;

  const byControl = [...teamEntries].sort((a, b) => b.stats._controlIndex - a.stats._controlIndex);
  const byPress = [...teamEntries].sort((a, b) => a.stats.ppda - b.stats.ppda);
  const byStanding = [...teamEntries].sort((a, b) => (b.stats._seasonPpg - a.stats._seasonPpg) || (b.stats._seasonGd - a.stats._seasonGd));

  const controlRank = new Map(byControl.map((x, idx) => [x.teamName, idx / Math.max(1, n - 1)]));
  const pressRank = new Map(byPress.map((x, idx) => [x.teamName, idx / Math.max(1, n - 1)]));
  const standingRank = new Map(byStanding.map((x, idx) => [x.teamName, idx]));

  for (const item of teamEntries) {
    const cPct = controlRank.get(item.teamName) ?? 0.5;
    const pPct = pressRank.get(item.teamName) ?? 0.5;

    let naturalOnBall = 'balanced';
    if (cPct <= 0.36 || item.stats.possession >= 55) naturalOnBall = 'possession';
    else if (cPct >= 0.68 || item.stats.possession <= 45) naturalOnBall = 'counter';

    let naturalOffBall = 'midblock';
    if (pPct <= 0.36 || item.stats.ppda <= 10.0) naturalOffBall = 'press';
    else if (pPct >= 0.70 || item.stats.ppda >= 13.0) naturalOffBall = 'lowblock';

    item.stats.naturalOffBall = naturalOffBall;
    item.stats.naturalOnBall = naturalOnBall;
    item.stats.naturalTactic = naturalOffBall === 'press' ? 'press'
      : naturalOnBall === 'possession' ? 'possession'
      : naturalOffBall === 'lowblock' ? 'lowblock' : 'counter';
    item.standingIdx = standingRank.get(item.teamName) ?? 99;

    delete item.stats._controlIndex;
    delete item.stats._seasonPpg;
    delete item.stats._seasonGd;
  }
}

/**
 * ESPN: Ligdeki tum takimlari cek
 */
async function fetchEspnLeagueTeams(espnSlug) {
  const json = await fetchJsonSafe(`https://site.api.espn.com/apis/site/v2/sports/soccer/${espnSlug}/teams?limit=100`);
  const rawTeams = json?.sports?.[0]?.leagues?.[0]?.teams || [];
  return rawTeams.map(entry => {
    const t = entry.team || entry;
    return {
      id: String(t.id),
      displayName: t.displayName || t.name || '',
      shortDisplayName: t.shortDisplayName || t.displayName || t.name || '',
      name: t.name || t.displayName || '',
      abbreviation: (t.abbreviation || '').toUpperCase(),
      color: t.color || null,
      alternateColor: t.alternateColor || null
    };
  }).filter(t => t.id && t.displayName);
}

/**
 * ESPN: UEFA Kupasi (UCL/UEL/UECL) Lig Asamasi takimlari (Standings uzerinden kesin 36 takim + puan/gol)
 */
async function fetchEspnUefaCupTeams(cup) {
  const stJson = await fetchJsonSafe(`https://site.api.espn.com/apis/v2/sports/soccer/${cup.espnSlug}/standings`);
  const entries = [];
  const collectEntries = (node) => {
    if (!node) return;
    if (Array.isArray(node.standings?.entries)) {
      entries.push(...node.standings.entries);
    }
    if (Array.isArray(node.children)) {
      node.children.forEach(collectEntries);
    }
  };
  collectEntries(stJson);

  const byId = new Map();
  for (const e of entries) {
    const t = e.team;
    if (!t || !t.id) continue;
    const statsArr = e.stats || [];
    const getSt = (names) => {
      for (const nm of names) {
        const found = statsArr.find(s => s.name === nm || s.abbreviation === nm);
        if (found && Number.isFinite(Number(found.value))) return Number(found.value);
      }
      return 0;
    };
    const gp = Math.max(1, getSt(['gamesPlayed', 'GP']));
    const pts = getSt(['points', 'P', 'PTS']);
    const gf = getSt(['pointsFor', 'F', 'GF']);
    const ga = getSt(['pointsAgainst', 'A', 'GA']);

    byId.set(String(t.id), {
      id: String(t.id),
      displayName: t.displayName || t.name || '',
      shortDisplayName: t.shortDisplayName || t.displayName || '',
      name: t.name || t.displayName || '',
      abbreviation: (t.abbreviation || '').toUpperCase(),
      color: t.color || null,
      alternateColor: t.alternateColor || null,
      cupSlug: cup.espnSlug,
      cupCode: cup.code,
      gp, pts, gf, ga
    });
  }

  // Standings bos donerse /teams ucuna dus
  if (byId.size < 16) {
    const fallbackTeams = await fetchEspnLeagueTeams(cup.espnSlug);
    for (const t of fallbackTeams) {
      if (!byId.has(t.id)) {
        byId.set(t.id, { ...t, cupSlug: cup.espnSlug, cupCode: cup.code, gp: 5, pts: 7, gf: 7, ga: 7 });
      }
    }
  }

  console.log(`[OK] ESPN ${cup.code}: ${byId.size} takim cekildi.`);
  return [...byId.values()];
}

function mapEspnPosition(posObj, groupLabel = '') {
  const raw = `${posObj?.abbreviation || ''} ${posObj?.name || ''} ${posObj?.displayName || ''} ${groupLabel}`.toLowerCase();
  if (raw.includes('goal') || /\bgk\b|\bg\b/.test(raw)) return 'GK';
  if (raw.includes('def') || raw.includes('back') || raw.includes('cb') || raw.includes('lb') || raw.includes('rb') || /\bdf\b|\bd\b/.test(raw)) return 'DF';
  if (raw.includes('forw') || raw.includes('strik') || raw.includes('wing') || raw.includes('attack') || /\bfw\b|\bf\b|\bst\b|\blw\b|\brw\b|\bcf\b/.test(raw)) return 'FW';
  return 'MF';
}

function extractAthleteStats(ath) {
  let appearances = 0;
  let starts = 0;
  let goals = 0;
  let assists = 0;

  const cats = ath?.statistics?.splits?.categories || ath?.statistics?.categories || [];
  for (const cat of cats) {
    for (const st of (cat.stats || [])) {
      const n = (st.name || '').toLowerCase();
      const v = Number(st.value);
      if (!Number.isFinite(v)) continue;
      if (n === 'appearances') appearances = Math.max(appearances, v);
      else if (n === 'starts' || n === 'gamesstarted') starts = Math.max(starts, v);
      else if (n === 'totalgoals' || n === 'goals') goals = Math.max(goals, v);
      else if (n === 'goalassists' || n === 'assists') assists = Math.max(assists, v);
    }
  }
  return { appearances, starts, goals, assists };
}

/**
 * ESPN: Bir takimin TAM KADROSUNU (yas, mevki, gercek mac/gol agirligi) cek
 */
async function fetchEspnRoster(espnSlug, teamId) {
  let json = await fetchJsonSafe(`https://site.api.espn.com/apis/site/v2/sports/soccer/${espnSlug}/teams/${teamId}/roster`, 2);
  let rawAthletes = json?.athletes;

  // Bazi takimlarda ?enable=roster ucu daha dolu doner
  if (!Array.isArray(rawAthletes) || rawAthletes.length === 0) {
    const alt = await fetchJsonSafe(`https://site.api.espn.com/apis/site/v2/sports/soccer/${espnSlug}/teams/${teamId}?enable=roster`, 1);
    rawAthletes = alt?.team?.athletes || alt?.athletes;
  }
  if (!Array.isArray(rawAthletes) || rawAthletes.length === 0) return null;

  // Duz liste veya mevkiye gore gruplanmis liste - ikisini de destekle
  const flat = [];
  for (const item of rawAthletes) {
    if (Array.isArray(item.items)) {
      for (const sub of item.items) flat.push({ ath: sub, groupLabel: item.position || item.displayName || '' });
    } else if (item.fullName || item.displayName) {
      flat.push({ ath: item, groupLabel: '' });
    }
  }

  const seenNames = new Set();
  const posOrder = { GK: 0, DF: 1, MF: 2, FW: 3 };
  const players = [];

  for (const { ath, groupLabel } of flat) {
    const name = (ath.displayName || ath.fullName || '').trim();
    if (!name || seenNames.has(name.toLowerCase())) continue;
    seenNames.add(name.toLowerCase());

    const pos = mapEspnPosition(ath.position, groupLabel);
    let age = num(ath.age, 0);
    if (!age && ath.dateOfBirth) {
      const dob = new Date(ath.dateOfBirth);
      if (!Number.isNaN(dob.getTime())) {
        age = Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000));
      }
    }
    age = clamp(age || 25, 16, 44);

    const st = extractAthleteStats(ath);
    const activeBonus = st.starts * 1.4 + st.appearances * 0.6;

    // Gercek sezon gol + mac sayisina gore dinamik gol agirligi ve etki puani
    let goalWeight = 2;
    let impact = 0.85;
    if (pos === 'GK') {
      goalWeight = 0;
      impact = st.appearances >= 5 ? 1.6 : st.appearances >= 1 ? 1.1 : 0.7;
    } else if (pos === 'FW') {
      goalWeight = Math.round(clamp(8 + st.goals * 6 + st.assists * 2 + activeBonus * 0.45, 6, 45));
      impact = Number(clamp(0.85 + st.goals * 0.08 + activeBonus * 0.03, 0.8, 1.7).toFixed(2));
    } else if (pos === 'MF') {
      goalWeight = Math.round(clamp(4 + st.goals * 5 + st.assists * 2 + activeBonus * 0.25, 3, 28));
      impact = Number(clamp(0.85 + st.goals * 0.06 + st.assists * 0.05 + activeBonus * 0.03, 0.8, 1.55).toFixed(2));
    } else {
      goalWeight = Math.round(clamp(2 + st.goals * 4 + activeBonus * 0.12, 1, 14));
      impact = Number(clamp(0.85 + activeBonus * 0.035, 0.8, 1.5).toFixed(2));
    }

    players.push({
      name,
      pos,
      age,
      goalWeight,
      impact,
      penRate: pos === 'FW' ? 0.81 : pos === 'GK' ? 0.24 : 0.74,
      _sortApps: st.starts * 2 + st.appearances + st.goals * 3
    });
  }

  // Kalecileri en cok oynayana gore (1. kaleci en uste), digerlerini mevki + katkiya gore sirala
  players.sort((a, b) => (posOrder[a.pos] - posOrder[b.pos]) || (b._sortApps - a._sortApps) || (b.goalWeight - a.goalWeight));
  players.forEach(p => { delete p._sortApps; });

  return players.length >= 8 ? players : null;
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await fn(items[idx], idx);
      await sleep(90);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

function isRealSquad(players) {
  if (!Array.isArray(players) || players.length < 10) return false;
  return !players.some(p => /#(4|5|9|10|11)\b|As Kaleci|Stoper #/i.test(p.name || ''));
}

async function main() {
  const existing = fs.existsSync(DATA_PATH)
    ? JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'))
    : { updatedAt: null, leagues: LEAGUES, teams: [] };

  const existingByKey = new Map();
  for (const t of (existing.teams || [])) {
    const ck = canonicalKey(t.name);
    const mk = `${t.leagueId}:${ck}`;
    if (!existingByKey.has(mk) || isRealSquad(t.players)) {
      existingByKey.set(mk, t);
    }
  }

  // 1) 3 UEFA Kupasinin (UCL, UEL, UECL) kesin takim listelerini ESPN'den cek
  const uefaByEspnId = new Map();
  const uefaAllTeams = [];
  for (const cup of UEFA_CUPS) {
    const cupTeams = await fetchEspnUefaCupTeams(cup);
    for (const ct of cupTeams) {
      if (!uefaByEspnId.has(ct.id)) {
        uefaByEspnId.set(ct.id, ct);
        uefaAllTeams.push(ct);
      }
    }
  }

  const finalTeams = [];
  const addedEspnIds = new Set();
  const addedCanonicalGlobal = new Set();
  const rosterTasks = [];

  // 2) 10 Avrupa Ligini CSV + ESPN eslestirmesiyle isle
  for (const league of LEAGUES) {
    const [csvFetched, espnTeams] = await Promise.all([
      fetchLeagueCSV(league),
      fetchEspnLeagueTeams(league.espnSlug)
    ]);

    if (!csvFetched) {
      console.warn(`[WARN] ${league.name} CSV alinamadi, eski kayitlar korunuyor.`);
      for (const [mk, t] of existingByKey.entries()) {
        if (mk.startsWith(`${league.id}:`)) finalTeams.push(t);
      }
      continue;
    }

    const matchRecords = buildTeamMatchRecords(csvFetched.rows);
    const leagueEntries = [];
    for (const [teamName, recs] of matchRecords.entries()) {
      const stats = weightedLast10(recs);
      if (stats) leagueEntries.push({ teamName, stats });
    }
    assignLeagueRelativeTactics(leagueEntries);

    const usedEspnIds = new Set();
    let matchedCount = 0;

    for (const { teamName, stats, standingIdx } of leagueEntries) {
      const espnMatch = findBestEspnTeam(teamName, espnTeams, usedEspnIds);
      if (espnMatch) {
        usedEspnIds.add(espnMatch.id);
        matchedCount++;
      }

      const rawDisplay = espnMatch ? espnMatch.shortDisplayName : teamName;
      const ck = canonicalKey(rawDisplay);
      const displayName = DISPLAY_OVERRIDES[ck] || rawDisplay;
      const existingTeam = existingByKey.get(`${league.id}:${ck}`) || existingByKey.get(`${league.id}:${canonicalKey(teamName)}`);

      // UEFA Kupasi kontrolu (once ESPN ID, yoksa isim benzerligi)
      let uefaCup = null;
      if (espnMatch && uefaByEspnId.has(espnMatch.id)) {
        uefaCup = uefaByEspnId.get(espnMatch.id).cupCode;
      } else {
        const uefaNameMatch = findBestEspnTeam(displayName, uefaAllTeams);
        if (uefaNameMatch) uefaCup = uefaNameMatch.cupCode;
      }

      const fallbackCol = hashColor(ck);
      const c1 = formatHex(espnMatch?.color, existingTeam?.colors?.[0] || fallbackCol[0]);
      const c2 = formatHex(espnMatch?.alternateColor, existingTeam?.colors?.[1] || fallbackCol[1]);
      const code = (espnMatch?.abbreviation || displayName.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'CLB').slice(0, 3).toUpperCase();

      const clubCoeff = Number(clamp(
        league.coeff + (uefaCup === 'UCL' ? 0.05 : uefaCup === 'UEL' ? 0.02 : standingIdx <= 3 ? 0.03 : -0.04),
        0.68, 1.00
      ).toFixed(2));

      const teamObj = {
        id: `${league.id}_${ck.slice(0, 12)}`,
        espnId: espnMatch?.id || null,
        code,
        name: displayName,
        leagueId: league.id,
        uefaCup,
        leagueCoeff: league.coeff,
        clubCoeff,
        colors: [c1, c2 === c1 ? '#f8fafc' : c2],
        pattern: existingTeam?.pattern || 'solid',
        corridors: existingTeam?.corridors || { left: 33, center: 34, right: 33 },
        penWonRate: existingTeam?.penWonRate || 0.21,
        penConcededRate: existingTeam?.penConcededRate || 0.17,
        gkPenaltySaveRate: existingTeam?.gkPenaltySaveRate || 0.24,
        players: isRealSquad(existingTeam?.players) ? existingTeam.players : [],
        ...stats
      };

      finalTeams.push(teamObj);
      if (espnMatch) {
        addedEspnIds.add(espnMatch.id);
        rosterTasks.push({ teamObj, slug: league.espnSlug, espnId: espnMatch.id });
      } else {
        console.warn(`[UNMATCHED] ${league.id}: "${teamName}" ESPN listesinde eslesmedi.`);
      }
      addedCanonicalGlobal.add(ck);
    }
    console.log(`[MATCH] ${league.name}: ${matchedCount}/${leagueEntries.length} takim ESPN ile eslesti.`);
  }

  // 3) Ilk 10 lig disindan UCL / UEL / UECL'de oynayan tum Avrupa takimlarini ekle
  let extraCupCount = 0;
  for (const ct of uefaAllTeams) {
    const ck = canonicalKey(ct.shortDisplayName || ct.displayName);
    if (addedEspnIds.has(ct.id) || addedCanonicalGlobal.has(ck)) continue;

    const cupDef = UEFA_CUPS.find(c => c.code === ct.cupCode);
    const gp = Math.max(1, ct.gp || 5);
    const gfAvg = Number(clamp((ct.gf || gp * 1.4) / gp, 0.65, 2.65).toFixed(2));
    const gaAvg = Number(clamp((ct.ga || gp * 1.4) / gp, 0.55, 2.45).toFixed(2));
    const ppg = clamp((ct.pts || gp * 1.3) / gp, 0.4, 2.7);
    const fallbackCol = hashColor(ck);
    const c1 = formatHex(ct.color, fallbackCol[0]);
    const c2 = formatHex(ct.alternateColor, fallbackCol[1]);

    const teamObj = {
      id: `EU_${ck.slice(0, 12)}`,
      espnId: ct.id,
      code: (ct.abbreviation || ct.shortDisplayName.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'EUR').slice(0, 3).toUpperCase(),
      name: DISPLAY_OVERRIDES[ck] || ct.shortDisplayName || ct.displayName,
      leagueId: 'EU',
      uefaCup: ct.cupCode,
      leagueCoeff: cupDef?.defaultCoeff || 0.76,
      clubCoeff: Number(clamp((cupDef?.defaultCoeff || 0.76) + (ppg - 1.3) * 0.05, 0.68, 0.90).toFixed(2)),
      colors: [c1, c2 === c1 ? '#f8fafc' : c2],
      pattern: 'solid',
      corridors: { left: 33, center: 34, right: 33 },
      formWeighted30: Number((ppg * 10).toFixed(1)),
      xg: gfAvg, xga: gaAvg, gf: gfAvg, ga: gaAvg, finishingEff: 1.00, gkDelta: 0.02,
      shots: Number((10 + gfAvg * 2.6).toFixed(1)),
      sot: Number((3.4 + gfAvg * 1.2).toFixed(1)),
      shotsAgainst: Number((9.5 + gaAvg * 2.5).toFixed(1)),
      corners: 5.1, fouls: 12.2, yellows: 2.1, reds: 0.07,
      possession: Math.round(clamp(46 + (gfAvg - gaAvg) * 5, 40, 60)),
      ppda: Number(clamp(11.4 - (gfAvg - gaAvg) * 1.2, 8.6, 14.5).toFixed(1)),
      naturalOffBall: gfAvg - gaAvg >= 0.45 ? 'press' : gfAvg - gaAvg <= -0.45 ? 'lowblock' : 'midblock',
      naturalOnBall: gfAvg - gaAvg >= 0.45 ? 'possession' : gfAvg - gaAvg <= -0.35 ? 'counter' : 'balanced',
      naturalTactic: gfAvg - gaAvg >= 0.45 ? 'press' : 'counter',
      highRecoveryPct: 21, dangerousTurnoverRisk: 0.48, lateStamina: 1.01, matchesCount: gp,
      penWonRate: 0.20, penConcededRate: 0.18, gkPenaltySaveRate: 0.24,
      players: []
    };

    finalTeams.push(teamObj);
    addedEspnIds.add(ct.id);
    addedCanonicalGlobal.add(ck);
    rosterTasks.push({ teamObj, slug: ct.cupSlug, espnId: ct.id });
    extraCupCount++;
  }
  console.log(`[OK] Ilk 10 lig disindan ${extraCupCount} UEFA kupasi takimi eklendi.`);

  // 4) Tum takimlarin GERCEK TAM KADROLARINI paralel havuzda cek (8 eszamanli istek -> ~20 saniye)
  console.log(`[INFO] ${rosterTasks.length} takimin tam kadrosu ESPN'den cekiliyor...`);
  let rosterOk = 0;
  let totalPlayers = 0;

  await runPool(rosterTasks, 8, async (task) => {
    const players = await fetchEspnRoster(task.slug, task.espnId);
    if (players && players.length >= 8) {
      task.teamObj.players = players;
      rosterOk++;
      totalPlayers += players.length;
    }
  });

  // Hicbir sekilde bos kadro kalmasin (sadece erisilemeyen nadir istisnalarda)
  for (const t of finalTeams) {
    delete t.espnId;
    if (!Array.isArray(t.players) || t.players.length === 0) {
      t.players = [
        { name: `${t.name} Kaleci`, pos: 'GK', age: 27, goalWeight: 0, impact: 1.2, penRate: 0.23 },
        { name: `${t.name} Defans`, pos: 'DF', age: 26, goalWeight: 3, impact: 1.1, penRate: 0.65 },
        { name: `${t.name} Orta Saha`, pos: 'MF', age: 26, goalWeight: 10, impact: 1.1, penRate: 0.74 },
        { name: `${t.name} Forvet`, pos: 'FW', age: 26, goalWeight: 26, impact: 1.3, penRate: 0.80 }
      ];
    }
  }

  finalTeams.sort((a, b) => a.name.localeCompare(b.name, 'tr'));

  const uclCount = finalTeams.filter(t => t.uefaCup === 'UCL').length;
  const uelCount = finalTeams.filter(t => t.uefaCup === 'UEL').length;
  const ueclCount = finalTeams.filter(t => t.uefaCup === 'UECL').length;
  const trTeams = finalTeams.filter(t => t.leagueId === 'TR');
  const trAvgSquad = trTeams.length ? Math.round(trTeams.reduce((s, t) => s + t.players.length, 0) / trTeams.length) : 0;

  const output = {
    updatedAt: new Date().toISOString(),
    sourceNote: 'Football-Data.co.uk CSV + ESPN Acik Tam Kadro & 3 UEFA Kupasi (API Anahtarsiz)',
    leagues: LEAGUES.map(({ id, name, country, coeff }) => ({ id, name, country, coeff })),
    teams: finalTeams
  };

  fs.writeFileSync(DATA_PATH, JSON.stringify(output, null, 2), 'utf-8');
  console.log(`[DONE] ${finalTeams.length} takim yazildi | Tam kadro cekilen: ${rosterOk}/${rosterTasks.length} (Toplam ${totalPlayers} gercek oyuncu)`);
  console.log(`[DONE] Super Lig: ${trTeams.length} takim (Ort. ${trAvgSquad} oyuncu) | UCL: ${uclCount} | UEL: ${uelCount} | UECL: ${ueclCount}`);
}

main().catch(err => {
  console.error('[FATAL]', err);
  process.exit(1);
});
