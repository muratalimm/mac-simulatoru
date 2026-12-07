/**
 * Bot Korumasiz Otomatik Veri Cekme ve Analiz Motoru (v3)
 * - 10 Avrupa Ligi mac verileri: football-data.co.uk acik CSV (Cloudflare/bot engeli yok)
 * - Tam kadro (25-35 oyuncu) + gercek yas + Resmi 36 UCL takimi: football-data.org ucretsiz API
 * - Isim kisaltma birlestirici (Man City / Paris SG / Buyuksehyr / Ein Frankfurt ciftlenmelerini temizler)
 * - 30/70 Son 10 Mac + %50 Kirmizi Kart/Penalti Filtresi + Lig Ici Goreceli Cift Eksenli Taktik
 */

import fs from 'node:fs';
import path from 'node:path';

const DATA_PATH = path.resolve('data/teams.json');

const LEAGUES = [
  { id: 'TR', name: 'Süper Lig', country: 'Türkiye', csvCode: 'T1', coeff: 0.82, fdCode: null, uclSlots: 2, uelSlots: 2, ueclSlots: 1 },
  { id: 'EN', name: 'Premier League', country: 'İngiltere', csvCode: 'E0', coeff: 1.00, fdCode: 'PL', uclSlots: 4, uelSlots: 2, ueclSlots: 1 },
  { id: 'IT', name: 'Serie A', country: 'İtalya', csvCode: 'I1', coeff: 0.95, fdCode: 'SA', uclSlots: 4, uelSlots: 2, ueclSlots: 1 },
  { id: 'ES', name: 'La Liga', country: 'İspanya', csvCode: 'SP1', coeff: 0.94, fdCode: 'PD', uclSlots: 4, uelSlots: 2, ueclSlots: 1 },
  { id: 'DE', name: 'Bundesliga', country: 'Almanya', csvCode: 'D1', coeff: 0.93, fdCode: 'BL1', uclSlots: 4, uelSlots: 2, ueclSlots: 1 },
  { id: 'FR', name: 'Ligue 1', country: 'Fransa', csvCode: 'F1', coeff: 0.89, fdCode: 'FL1', uclSlots: 3, uelSlots: 2, ueclSlots: 1 },
  { id: 'PT', name: 'Primeira Liga', country: 'Portekiz', csvCode: 'P1', coeff: 0.86, fdCode: 'PPL', uclSlots: 2, uelSlots: 2, ueclSlots: 1 },
  { id: 'BE', name: 'Pro League', country: 'Belçika', csvCode: 'B1', coeff: 0.84, fdCode: null, uclSlots: 2, uelSlots: 2, ueclSlots: 1 },
  { id: 'NL', name: 'Eredivisie', country: 'Hollanda', csvCode: 'N1', coeff: 0.83, fdCode: 'DED', uclSlots: 2, uelSlots: 2, ueclSlots: 1 },
  { id: 'GR', name: 'Super League', country: 'Yunanistan', csvCode: 'G1', coeff: 0.79, fdCode: null, uclSlots: 1, uelSlots: 2, ueclSlots: 2 }
];

const SEASON_CODES = ['2627', '2526'];

// CSV ve API arasindaki kisaltma/yazim farklarini tek anahtarda birlestirir
const NAME_ALIASES = {
  // Turkiye
  'buyuksehyr': 'basaksehir',
  'istanbulbasaksehir': 'basaksehir',
  'basaksehir': 'basaksehir',
  'amed': 'amed',
  'amedsportif': 'amed',
  'amedfaaliyetler': 'amed',
  'karagumruk': 'fatihkaragumruk',
  'gaziantep': 'gaziantep',
  'gaziantepbb': 'gaziantep',
  'eyup': 'eyupspor',
  'goztepe': 'goztepe',
  'samsun': 'samsunspor',
  'kasimpasa': 'kasimpasa',
  'kayseri': 'kayserispor',
  'konya': 'konyaspor',
  'rize': 'rizespor',
  'caykurrize': 'rizespor',
  'alanya': 'alanyaspor',
  'antalya': 'antalyaspor',
  'kocaeli': 'kocaelispor',
  'genclerbirligi': 'genclerbirligi',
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
  'leicestercity': 'leicester',
  'leedsunited': 'leeds',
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
  'stpauli': 'stpauli',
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
  'psv': 'psveindhoven',
  'psveindhoven': 'psveindhoven',
  'azalkmaar': 'az',
  'az': 'az',
  'feyenoordrotterdam': 'feyenoord',
  'ajaxamsterdam': 'ajax',
  'unionsaintgilloise': 'unionsg',
  'stgillois': 'unionsg',
  'sttruiden': 'sinttruiden',
  'olympiacos': 'olympiakos',
  'olympiakos': 'olympiakos',
  'paokthessaloniki': 'paok',
  'aekathens': 'aek'
};

const DISPLAY_NAMES = {
  'manchestercity': 'Manchester City',
  'manchesterunited': 'Manchester United',
  'tottenham': 'Tottenham',
  'nottinghamforest': 'Nottingham Forest',
  'wolverhampton': 'Wolverhampton',
  'bayernmunih': 'Bayern Münih',
  'eintrachtfrankfurt': 'Eintracht Frankfurt',
  'borussiadortmund': 'Borussia Dortmund',
  'bayerleverkusen': 'Bayer Leverkusen',
  'parissaintgermain': 'Paris Saint-Germain',
  'atleticomadrid': 'Atlético Madrid',
  'athleticclub': 'Athletic Bilbao',
  'realbetis': 'Real Betis',
  'realsociedad': 'Real Sociedad',
  'basaksehir': 'Başakşehir',
  'besiktas': 'Beşiktaş',
  'fenerbahce': 'Fenerbahçe',
  'amed': 'Amed Sportif',
  'psveindhoven': 'PSV Eindhoven',
  'sportingcp': 'Sporting CP',
  'olympiakos': 'Olympiakos'
};

const CLUB_PALETTES = {
  'galatasaray': ['#A90432', '#FDB912', 'halved'],
  'fenerbahce': ['#0F2C59', '#FACC15', 'striped'],
  'besiktas': ['#111827', '#F8FAFC', 'striped'],
  'trabzonspor': ['#811331', '#38BDF8', 'striped'],
  'basaksehir': ['#EA580C', '#1E3A8A', 'solid'],
  'arsenal': ['#EF0107', '#FFFFFF', 'solid'],
  'manchestercity': ['#6CABDD', '#1C2C5B', 'solid'],
  'manchesterunited': ['#DA291C', '#111111', 'solid'],
  'liverpool': ['#C8102E', '#F6EB61', 'solid'],
  'chelsea': ['#034694', '#FFFFFF', 'solid'],
  'tottenham': ['#F8FAFC', '#132257', 'solid'],
  'newcastle': ['#111827', '#FFFFFF', 'striped'],
  'realmadrid': ['#F8FAFC', '#D4AF37', 'solid'],
  'barcelona': ['#004D98', '#A50044', 'striped'],
  'atleticomadrid': ['#CB3524', '#FFFFFF', 'striped'],
  'inter': ['#010E80', '#000000', 'striped'],
  'milan': ['#FB090B', '#000000', 'striped'],
  'juventus': ['#111827', '#FFFFFF', 'striped'],
  'napoli': ['#12A0D7', '#FFFFFF', 'solid'],
  'roma': ['#8E1F2F', '#F0BC42', 'solid'],
  'bayernmunih': ['#DC052D', '#FFFFFF', 'solid'],
  'borussiadortmund': ['#FDE100', '#111111', 'solid'],
  'bayerleverkusen': ['#E32221', '#111111', 'solid'],
  'parissaintgermain': ['#004170', '#DA291C', 'solid'],
  'marseille': ['#FFFFFF', '#2FAEE0', 'solid'],
  'benfica': ['#E83030', '#FFFFFF', 'solid'],
  'porto': ['#00428C', '#FFFFFF', 'striped'],
  'sportingcp': ['#008057', '#FFFFFF', 'striped'],
  'ajax': ['#FFFFFF', '#D2122E', 'solid'],
  'psveindhoven': ['#ED1C24', '#FFFFFF', 'striped'],
  'feyenoord': ['#EE1C25', '#FFFFFF', 'halved']
};

const FALLBACK_COLORS = [
  ['#1d4ed8', '#f8fafc'], ['#b91c1c', '#f8fafc'], ['#047857', '#f8fafc'],
  ['#7c3aed', '#f8fafc'], ['#c2410c', '#1e293b'], ['#0f766e', '#fde047'],
  ['#be123c', '#111827'], ['#334155', '#38bdf8'], ['#991b1b', '#facc15']
];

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

function canonicalKey(name) {
  const base = (name || '')
    .toLowerCase()
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ç/g, 'c').replace(/ö/g, 'o').replace(/ü/g, 'u')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(fc|fk|sk|jk|ac|as|sc|cf|afc|rc|rcd|ud|cd|sd|sv|vfl|vfb|tsg|bsc|fsv|ssc|ss|us|uc|ogc|aj|osc|sl|gd|krc|kv|kvc|kaa|pae|spor|kulubu|sportif|fk)\b/g, '')
    .replace(/[^a-z0-9]/g, '');
  return NAME_ALIASES[base] || base;
}

function hashColor(key) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return FALLBACK_COLORS[h % FALLBACK_COLORS.length];
}

async function fetchLeagueCSV(league) {
  for (const season of SEASON_CODES) {
    const url = `https://www.football-data.co.uk/mmz4281/${season}/${league.csvCode}.csv`;
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'MacSimulatoru-OpenDataBot/3.0' }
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

/**
 * Son 10 Mac: Ilk 5 (%30) + Son 5 (%70) Agirlikli Hesaplama + Sezon Puan Ortalamasi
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

function mapApiSquad(squad) {
  const posOrder = { GK: 0, DF: 1, MF: 2, FW: 3 };
  let fwRank = 0;
  let mfRank = 0;
  return squad.map((p) => {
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
}

/**
 * football-data.org resmi ucretsiz API ile:
 * 1) 7 buyuk ligin TAM KADROLARI (25-35 oyuncu)
 * 2) Sampiyonlar Ligi (CL) resmi 36 takimi + tam kadrolari
 */
async function fetchOfficialApiData(apiKey) {
  const squadMap = new Map();
  const officialUclKeys = new Set();
  const extraUclTeams = [];

  if (!apiKey) {
    console.log('[INFO] FOOTBALL_DATA_API_KEY tanimli degil; tam kadro ve resmi 36 UCL listesi icin secret ekleyin.');
    return { squadMap, officialUclKeys, extraUclTeams };
  }

  const codes = [...LEAGUES.filter(l => l.fdCode).map(l => l.fdCode), 'CL'];
  for (const code of codes) {
    try {
      const res = await fetch(`https://api.football-data.org/v4/competitions/${code}/teams`, {
        headers: { 'X-Auth-Token': apiKey }
      });
      if (!res.ok) {
        console.warn(`[WARN] API ${code} HTTP ${res.status}`);
        continue;
      }
      const json = await res.json();
      const teams = json.teams || [];
      console.log(`[OK] API ${code}: ${teams.length} takimin tam kadrosu cekildi.`);

      for (const t of teams) {
        const k1 = canonicalKey(t.shortName || t.name);
        const k2 = canonicalKey(t.name);
        const players = Array.isArray(t.squad) && t.squad.length > 0 ? mapApiSquad(t.squad) : null;

        if (players) {
          squadMap.set(k1, players);
          squadMap.set(k2, players);
        }
        if (code === 'CL') {
          officialUclKeys.add(k1);
          officialUclKeys.add(k2);
          extraUclTeams.push({
            key: k1,
            name: DISPLAY_NAMES[k1] || t.shortName || t.name,
            code: (t.tla || (t.shortName || t.name).replace(/[^A-Za-z]/g, '').slice(0, 3)).toUpperCase(),
            players
          });
        }
      }
      await new Promise(r => setTimeout(r, 6500)); // Ucretsiz API limiti: 10 istek/dk
    } catch (err) {
      console.warn(`[WARN] Squad API (${code}):`, err.message);
    }
  }
  return { squadMap, officialUclKeys, extraUclTeams };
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

  // Mevcut takimlari kanonik anahtar ile haritala (eski kopya/hayalet kayitlari temizler)
  const existingByKey = new Map();
  for (const t of (existing.teams || [])) {
    const ck = canonicalKey(t.name);
    const mapKey = `${t.leagueId}:${ck}`;
    const prev = existingByKey.get(mapKey);
    // Daha fazla gercek oyuncusu olan kaydi koru
    if (!prev || (t.players?.length || 0) > (prev.players?.length || 0)) {
      existingByKey.set(mapKey, t);
    }
  }

  const { squadMap, officialUclKeys, extraUclTeams } = await fetchOfficialApiData(process.env.FOOTBALL_DATA_API_KEY);
  const hasOfficialUcl = officialUclKeys.size >= 20;

  const finalTeams = [];
  const addedKeysGlobal = new Set();

  for (const league of LEAGUES) {
    const fetched = await fetchLeagueCSV(league);
    if (!fetched) {
      // CSV gecici olarak erisilemezse mevcut lig takimlarini koru
      for (const [mk, t] of existingByKey.entries()) {
        if (mk.startsWith(`${league.id}:`)) {
          finalTeams.push(t);
          addedKeysGlobal.add(canonicalKey(t.name));
        }
      }
      continue;
    }

    const matchRecords = buildTeamMatchRecords(fetched.rows);
    const leagueEntries = [];
    for (const [teamName, recs] of matchRecords.entries()) {
      const stats = weightedLast10(recs);
      if (stats) leagueEntries.push({ teamName, stats });
    }

    assignLeagueRelativeTactics(leagueEntries);

    for (const { teamName, stats, standingIdx } of leagueEntries) {
      const ck = canonicalKey(teamName);
      const mapKey = `${league.id}:${ck}`;
      const existingTeam = existingByKey.get(mapKey);
      const apiPlayers = squadMap.get(ck);
      const palette = CLUB_PALETTES[ck];
      const fallbackPalette = hashColor(ck);
      const displayName = existingTeam?.name || DISPLAY_NAMES[ck] || teamName;

      // Avrupa kupasi etiketi:
      // 1) Resmi CL API varsa UCL kesin olarak oradan gelir
      // 2) Yoksa veya UEL/UECL icin mevcut ozel etiket korunur, bos olan ust sira takimlari lig kontenjanina gore doldurulur
      let uefaCup = existingTeam?.uefaCup || null;
      if (hasOfficialUcl) {
        if (officialUclKeys.has(ck)) uefaCup = 'UCL';
        else if (uefaCup === 'UCL') uefaCup = 'UEL';
      }
      if (!uefaCup) {
        if (!hasOfficialUcl && standingIdx < league.uclSlots) uefaCup = 'UCL';
        else if (standingIdx < league.uclSlots + league.uelSlots) uefaCup = 'UEL';
        else if (standingIdx < league.uclSlots + league.uelSlots + league.ueclSlots) uefaCup = 'UECL';
      }

      const clubCoeff = existingTeam?.clubCoeff || Number(clamp(
        league.coeff + (standingIdx <= 2 ? 0.05 : standingIdx <= 5 ? 0.01 : -0.05),
        0.68, 1.00
      ).toFixed(2));

      const merged = existingTeam ? {
        ...existingTeam,
        name: displayName,
        ...stats,
        uefaCup,
        leagueCoeff: league.coeff,
        clubCoeff,
        colors: palette ? [palette[0], palette[1]] : existingTeam.colors,
        pattern: palette ? palette[2] : existingTeam.pattern,
        players: apiPlayers || existingTeam.players
      } : {
        id: `${league.id}_${ck.slice(0, 10)}`,
        code: displayName.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'CLB',
        name: displayName,
        leagueId: league.id,
        uefaCup,
        leagueCoeff: league.coeff,
        clubCoeff,
        colors: palette ? [palette[0], palette[1]] : fallbackPalette,
        pattern: palette ? palette[2] : 'solid',
        corridors: { left: 33, center: 34, right: 33 },
        penWonRate: 0.21,
        penConcededRate: 0.17,
        gkPenaltySaveRate: 0.24,
        players: apiPlayers || makeDefaultSquad(displayName),
        ...stats
      };

      finalTeams.push(merged);
      addedKeysGlobal.add(ck);
    }
  }

  // Ilk 10 lig disindan Sampiyonlar Ligine katilan kulüpleri (Celtic, Salzburg, Shakhtar vb.) ekle
  for (const uclT of extraUclTeams) {
    if (addedKeysGlobal.has(uclT.key)) continue;
    const palette = CLUB_PALETTES[uclT.key];
    finalTeams.push({
      id: `EU_${uclT.key.slice(0, 10)}`,
      code: uclT.code.slice(0, 3),
      name: uclT.name,
      leagueId: 'EU',
      uefaCup: 'UCL',
      leagueCoeff: 0.77,
      clubCoeff: 0.82,
      colors: palette ? [palette[0], palette[1]] : hashColor(uclT.key),
      pattern: palette ? palette[2] : 'solid',
      corridors: { left: 33, center: 34, right: 33 },
      formWeighted30: 20.0, xg: 1.75, xga: 1.25, gf: 1.80, ga: 1.22, finishingEff: 1.02, gkDelta: 0.05,
      shots: 13.8, sot: 5.0, shotsAgainst: 11.5, corners: 5.4, fouls: 12.0, yellows: 2.0, reds: 0.07,
      possession: 52, ppda: 10.8, naturalOffBall: 'midblock', naturalOnBall: 'balanced', naturalTactic: 'counter',
      highRecoveryPct: 21, dangerousTurnoverRisk: 0.47, lateStamina: 1.02, matchesCount: 10,
      penWonRate: 0.21, penConcededRate: 0.17, gkPenaltySaveRate: 0.24,
      players: uclT.players || makeDefaultSquad(uclT.name)
    });
    addedKeysGlobal.add(uclT.key);
  }

  // Alfabetik sirala (lig icinde rahat bulunsun)
  finalTeams.sort((a, b) => a.name.localeCompare(b.name, 'tr'));

  const uclCount = finalTeams.filter(t => t.uefaCup === 'UCL').length;
  const uelCount = finalTeams.filter(t => t.uefaCup === 'UEL').length;
  const ueclCount = finalTeams.filter(t => t.uefaCup === 'UECL').length;

  const output = {
    updatedAt: new Date().toISOString(),
    sourceNote: 'Football-Data.co.uk Open CSV + Official Squad API (30/70 Son 10 Mac + Cift Eksenli Taktik)',
    leagues: LEAGUES.map(({ id, name, country, coeff }) => ({ id, name, country, coeff })),
    teams: finalTeams
  };

  fs.writeFileSync(DATA_PATH, JSON.stringify(output, null, 2), 'utf-8');
  console.log(`[DONE] ${finalTeams.length} benzersiz takim yazildi. (UCL: ${uclCount}, UEL: ${uelCount}, UECL: ${ueclCount})`);
}

main().catch(err => {
  console.error('[FATAL]', err);
  process.exit(1);
});
