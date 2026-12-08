/**
 * Hibrit Veri, Lig & Avrupa Kupasi Puan Siralamasi, Oyuncu Sure & Rol Metrikleri Motoru (v13)
 * - 10 Avrupa Ligi mac verileri: football-data.co.uk acik CSV (Lig puan siralamasi + Ic/Dis saha profilleri)
 * - Avrupa Kupalari (UCL, UEL, UECL): ESPN standings API uzerinden gercek puan/averaj/sira (cupRank, cupPoints, cupGd)
 * - Kadro, alt-mevki, son maclarda alinan sure (mins10, starts10): ESPN Acik JSON + football-data.org v4 API
 */

import fs from 'node:fs';
import path from 'node:path';

const DATA_PATH = path.resolve('data/teams.json');

const LEAGUES = [
  { id: 'TR', name: 'Süper Lig',      country: 'Türkiye',    csvCode: 'T1',  fdCode: null,  espnSlug: 'tur.1', coeff: 0.82 },
  { id: 'EN', name: 'Premier League', country: 'İngiltere',  csvCode: 'E0',  fdCode: 'PL',  espnSlug: 'eng.1', coeff: 1.00 },
  { id: 'IT', name: 'Serie A',        country: 'İtalya',     csvCode: 'I1',  fdCode: 'SA',  espnSlug: 'ita.1', coeff: 0.95 },
  { id: 'ES', name: 'La Liga',        country: 'İspanya',    csvCode: 'SP1', fdCode: 'PD',  espnSlug: 'esp.1', coeff: 0.94 },
  { id: 'DE', name: 'Bundesliga',     country: 'Almanya',    csvCode: 'D1',  fdCode: 'BL1', espnSlug: 'ger.1', coeff: 0.93 },
  { id: 'FR', name: 'Ligue 1',        country: 'Fransa',     csvCode: 'F1',  fdCode: 'FL1', espnSlug: 'fra.1', coeff: 0.89 },
  { id: 'PT', name: 'Primeira Liga',  country: 'Portekiz',   csvCode: 'P1',  fdCode: 'PPL', espnSlug: 'por.1', coeff: 0.86 },
  { id: 'BE', name: 'Pro League',     country: 'Belçika',    csvCode: 'B1',  fdCode: null,  espnSlug: 'bel.1', coeff: 0.84 },
  { id: 'NL', name: 'Eredivisie',     country: 'Hollanda',   csvCode: 'N1',  fdCode: 'DED', espnSlug: 'ned.1', coeff: 0.83 },
  { id: 'GR', name: 'Super League',   country: 'Yunanistan', csvCode: 'G1',  fdCode: null,  espnSlug: 'gre.1', coeff: 0.79 }
];

const UEFA_CUPS = [
  { code: 'UCL',  espnSlug: 'uefa.champions',   defaultCoeff: 0.80 },
  { code: 'UEL',  espnSlug: 'uefa.europa',      defaultCoeff: 0.76 },
  { code: 'UECL', espnSlug: 'uefa.europa.conf', defaultCoeff: 0.72 }
];

const SEASON_CODES = ['2627', '2526'];

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'Accept-Language': 'en-US,en;q=0.9'
};

const EXACT_PRE_ALIASES = {
  'parisfc': 'parisfc',
  'parissg': 'parissaintgermain',
  'parissaintgermain': 'parissaintgermain',
  'parissaintgermainfc': 'parissaintgermain',
  'psg': 'parissaintgermain',
  'acmilan': 'milan',
  'fcinternazionalemilano': 'inter',
  'internazionale': 'inter',
  'intermilan': 'inter',
  'nec': 'necnijmegen',
  'necnijmegen': 'necnijmegen',
  'nijmegen': 'necnijmegen',
  'az': 'azalkmaar',
  'azalkmaar': 'azalkmaar',
  'psv': 'psveindhoven',
  'psveindhoven': 'psveindhoven'
};

const NAME_ALIASES = {
  'buyuksehyr': 'basaksehir', 'istanbulbasaksehir': 'basaksehir', 'basaksehir': 'basaksehir',
  'goztep': 'goztepe', 'goztepe': 'goztepe', 'corum': 'corum',
  'amedspor': 'amed', 'amedsportif': 'amed', 'amed': 'amed',
  'erzurumspor': 'erzurumspor', 'erzurum': 'erzurumspor',
  'gaziantep': 'gaziantep', 'gaziantepbb': 'gaziantep',
  'caykurrizespor': 'rizespor', 'caykurrize': 'rizespor', 'rize': 'rizespor', 'rizespor': 'rizespor',
  'eyup': 'eyupspor', 'eyupspor': 'eyupspor',
  'samsun': 'samsunspor', 'samsunspor': 'samsunspor',
  'kocaeli': 'kocaelispor', 'kocaelispor': 'kocaelispor',
  'alanya': 'alanyaspor', 'alanyaspor': 'alanyaspor',
  'antalya': 'antalyaspor', 'antalyaspor': 'antalyaspor',
  'konya': 'konyaspor', 'konyaspor': 'konyaspor',
  'kayseri': 'kayserispor', 'kayserispor': 'kayserispor',
  'kasimpasa': 'kasimpasa', 'genclerbirligi': 'genclerbirligi',
  'mancity': 'manchestercity', 'manchestercity': 'manchestercity',
  'manunited': 'manchesterunited', 'manutd': 'manchesterunited', 'manchesterunited': 'manchesterunited',
  'nottmforest': 'nottinghamforest', 'nottingham': 'nottinghamforest', 'nottinghamforest': 'nottinghamforest',
  'spurs': 'tottenham', 'tottenhamhotspur': 'tottenham',
  'wolves': 'wolverhampton', 'wolverhamptonwanderers': 'wolverhampton',
  'newcastleunited': 'newcastle', 'westhamunited': 'westham',
  'brightonhovealbion': 'brighton', 'brightonandhovealbion': 'brighton',
  'coventry': 'coventrycity', 'coventrycity': 'coventrycity',
  'hull': 'hullcity', 'hullcity': 'hullcity',
  'ipswich': 'ipswichtown', 'ipswichtown': 'ipswichtown',
  'leeds': 'leedsunited', 'leedsunited': 'leedsunited',
  'leicester': 'leicestercity', 'leicestercity': 'leicestercity',
  'betis': 'realbetis', 'realbetisbalompie': 'realbetis',
  'athmadrid': 'atleticomadrid', 'atleticodemadrid': 'atleticomadrid', 'atletico': 'atleticomadrid',
  'athbilbao': 'athleticclub', 'athleticbilbao': 'athleticclub', 'athleticclub': 'athleticclub',
  'sociedad': 'realsociedad', 'realsociedadfutbol': 'realsociedad',
  'vallecano': 'rayovallecano', 'rayovallecanomadrid': 'rayovallecano',
  'celta': 'celtavigo', 'celtadevigo': 'celtavigo',
  'espanol': 'espanyol', 'espanyolbarcelona': 'espanyol',
  'alaves': 'deportivoalaves', 'santander': 'racingsantander', 'realracing': 'racingsantander', 'racing': 'racingsantander',
  'lacoruna': 'deportivolacoruna', 'deportivo': 'deportivolacoruna', 'deportivolacoruna': 'deportivolacoruna',
  'bayernmunich': 'bayernmunih', 'bayernmunchen': 'bayernmunih', 'bayernmunih': 'bayernmunih',
  'einfrankfurt': 'eintrachtfrankfurt', 'frankfurt': 'eintrachtfrankfurt',
  'dortmund': 'borussiadortmund',
  'mgladbach': 'borussiamonchengladbach', 'monchengladbach': 'borussiamonchengladbach', 'borussiamgladbach': 'borussiamonchengladbach',
  'leverkusen': 'bayerleverkusen', 'bayer04leverkusen': 'bayerleverkusen',
  'rbleipzig': 'leipzig', 'rasenballsportleipzig': 'leipzig',
  'mainz': 'mainz05', 'mainz05': 'mainz05', '1mainz05': 'mainz05',
  'koln': 'koln', '1koln': 'koln', 'cologne': 'koln',
  'paderborn': 'paderborn07', 'paderborn07': 'paderborn07',
  'hamburg': 'hamburgersv', 'hamburger': 'hamburgersv', 'hsv': 'hamburgersv',
  'schalke': 'schalke04', 'schalke04': 'schalke04',
  'werderbremen': 'werderbremen', 'bremen': 'werderbremen', 'stpauli1910': 'stpauli',
  'parissg': 'parissaintgermain',
  'staderennais': 'rennes', 'staderennais1901': 'rennes',
  'olympiquemarseille': 'marseille', 'olympiquelyonnais': 'lyon',
  'losclille': 'lille', 'stadebrestois29': 'brest', 'stadebrestois': 'brest',
  'estactroyes': 'troyes', 'angerssco': 'angers', 'strasbourgalsace': 'strasbourg',
  'intermilan': 'inter', 'internazionale': 'inter',
  'hellasverona': 'verona', 'como1907': 'como',
  'parmacalcio1913': 'parma', 'parmacalcio': 'parma',
  'bologna1909': 'bologna', 'sassuolocalcio': 'sassuolo', 'frosinonecalcio': 'frosinone',
  'splisbon': 'sportingcp', 'sportingcp': 'sportingcp', 'sportinglisbon': 'sportingcp', 'sportingportugal': 'sportingcp',
  'spbraga': 'braga', 'sportingbraga': 'braga',
  'guimaraes': 'vitoriaguimaraes', 'vitoria': 'vitoriaguimaraes', 'vitoriaguimaraes': 'vitoriaguimaraes',
  'estrela': 'estrelaamadora', 'estrelaamadora': 'estrelaamadora',
  'nijmegen': 'necnijmegen', 'nec': 'necnijmegen',
  'forsittard': 'fortunasittard', 'denhaag': 'adodenhaag', 'zwolle': 'peczwolle',
  'psv': 'psveindhoven', 'psveindhoven': 'psveindhoven',
  'az': 'azalkmaar', 'azalkmaar': 'azalkmaar',
  'feyenoordrotterdam': 'feyenoord', 'ajaxamsterdam': 'ajax', 'willem2': 'willemii',
  'stgilloise': 'unionsg', 'stgillois': 'unionsg', 'unionsaintgilloise': 'unionsg', 'royaleunionsaintgilloise': 'unionsg',
  'sttruiden': 'sinttruiden', 'sinttruidense': 'sinttruiden',
  'standard': 'standardliege', 'royalstandardliege': 'standardliege',
  'oudheverleeleuven': 'ohleuven', 'waregem': 'zultewaregem',
  'raallalouviere': 'lalouviere', 'beveren': 'skbeveren',
  'olympiacos': 'olympiakos', 'olympiacospiraeus': 'olympiakos', 'olympiakos': 'olympiakos',
  'paokthessaloniki': 'paok', 'aekathens': 'aek', 'oficrete': 'ofi',
  'volosnfc': 'volos', 'asterastripolis': 'asterastripolis'
};

const DISPLAY_OVERRIDES = {
  'besiktas': 'Beşiktaş', 'fenerbahce': 'Fenerbahçe', 'galatasaray': 'Galatasaray',
  'trabzonspor': 'Trabzonspor', 'basaksehir': 'Başakşehir', 'goztepe': 'Göztepe',
  'eyupspor': 'Eyüpspor', 'genclerbirligi': 'Gençlerbirliği', 'kasimpasa': 'Kasımpaşa',
  'corum': 'Çorum FK', 'amed': 'Amedspor', 'bayernmunih': 'Bayern Münih',
  'manchestercity': 'Manchester City', 'manchesterunited': 'Manchester United',
  'nottinghamforest': 'Nottingham Forest', 'parissaintgermain': 'Paris Saint-Germain',
  'parisfc': 'Paris FC', 'atleticomadrid': 'Atlético Madrid', 'athleticclub': 'Athletic Bilbao',
  'realbetis': 'Real Betis', 'realsociedad': 'Real Sociedad',
  'borussiadortmund': 'Borussia Dortmund', 'borussiamonchengladbach': 'B. Mönchengladbach',
  'bayerleverkusen': 'Bayer Leverkusen', 'eintrachtfrankfurt': 'Eintracht Frankfurt',
  'sportingcp': 'Sporting CP', 'psveindhoven': 'PSV Eindhoven', 'azalkmaar': 'AZ Alkmaar',
  'necnijmegen': 'NEC Nijmegen', 'unionsg': 'Union Saint-Gilloise', 'olympiakos': 'Olympiakos'
};

const CLUB_PALETTES = {
  'galatasaray': ['#A90432', '#FDB912', 'halved'],
  'fenerbahce': ['#0F2C59', '#FACC15', 'striped'],
  'besiktas': ['#111827', '#F8FAFC', 'striped'],
  'trabzonspor': ['#811331', '#38BDF8', 'striped'],
  'basaksehir': ['#EA580C', '#1E3A8A', 'solid'],
  'goztepe': ['#EAB308', '#DC2626', 'halved'],
  'samsunspor': ['#DC2626', '#F8FAFC', 'striped'],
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
  'feyenoord': ['#EE1C25', '#FFFFFF', 'halved'],
  'olympiakos': ['#D91E2A', '#FFFFFF', 'striped'],
  'panathinaikos': ['#007A33', '#FFFFFF', 'solid']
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

function cleanAscii(name) {
  return (name || '')
    .toLowerCase()
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ç/g, 'c').replace(/ö/g, 'o').replace(/ü/g, 'u')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ');
}

function normalizeWords(name) {
  return cleanAscii(name)
    .split(/\s+/)
    .filter(w => w && !['fc','fk','sk','jk','ac','as','sc','cf','afc','rc','rcd','ud','cd','sd','sv','vfl','vfb','tsg','bsc','fsv','ssc','ss','us','uc','ogc','aj','osc','sl','gd','krc','kv','kvc','kaa','pae','bc','cfc','de','la','le','el','di','da','do','and','the','club','clube','futbol','kulubu','sportif','calcio','a','s','1'].includes(w));
}

function canonicalKey(name) {
  const rawCompact = cleanAscii(name).replace(/\s+/g, '');
  if (EXACT_PRE_ALIASES[rawCompact]) return EXACT_PRE_ALIASES[rawCompact];
  const joined = normalizeWords(name).join('');
  return NAME_ALIASES[joined] || NAME_ALIASES[rawCompact] || joined;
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
  if ((kA === 'parisfc' && kB === 'parissaintgermain') || (kB === 'parisfc' && kA === 'parissaintgermain')) return 0;
  if (kA.length >= 4 && kB.length >= 4 && (kA.includes(kB) || kB.includes(kA))) return 0.88;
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

function findBestCandidate(targetName, candidates, nameGetter, usedSet = null) {
  let best = null;
  let bestScore = 0;
  for (const cand of candidates) {
    const uid = cand.id || cand.key || nameGetter(cand)[0];
    if (usedSet && usedSet.has(uid)) continue;
    const names = nameGetter(cand).filter(Boolean);
    let sc = 0;
    for (const nm of names) sc = Math.max(sc, similarityScore(targetName, nm));
    if (sc > bestScore) {
      bestScore = sc;
      best = cand;
    }
  }
  return bestScore >= 0.62 ? best : null;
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

function deterministicJitter(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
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
      const res = await fetch(url, { headers: BROWSER_HEADERS });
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

function computeProfileFromRecords(records, venueBias = 0) {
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

  const possession = Math.round(clamp(32 + controlIndex * 36 + venueBias * 1.5, 34, 69));
  const pressRaw = controlIndex * 0.55
    + clamp((14 - shotsAgainst) / 10, -0.35, 0.55) * 0.30
    + clamp((fouls - 10) / 10, -0.2, 0.4) * 0.15
    + venueBias * 0.06;
  const ppda = Number(clamp(15.4 - pressRaw * 9.8, 7.2, 16.8).toFixed(1));

  const highRecoveryPct = Math.round(clamp(39 - ppda * 1.65, 10, 36));
  const dangerousTurnoverRisk = Number(clamp((possession > 53 ? 0.54 : 0.40) + (xga / 3.6), 0.25, 0.85).toFixed(2));
  const lateNet = calc('secondHalfGf') - calc('secondHalfGa');
  const lateStamina = Number(clamp(1.0 + lateNet * 0.08, 0.84, 1.16).toFixed(2));

  const setPieceFor = Number(clamp(0.75 + (corners / 5.2) * 0.28, 0.72, 1.38).toFixed(2));
  const setPieceAgainst = Number(clamp(0.75 + (cornersAgainst / 5.2) * 0.28, 0.72, 1.38).toFixed(2));

  let naturalBuildUp = 'mixed';
  if (possession >= 56 && corners >= 5.2) naturalBuildUp = 'short_pass';
  else if (corners >= 5.8 && possession < 55) naturalBuildUp = 'wing_cross';
  else if (possession <= 45) naturalBuildUp = 'direct_long';

  return {
    formWeighted30: ptsWeighted,
    xg, xga, gf, ga, finishingEff, gkDelta,
    shots, sot, shotsAgainst, corners, cornersAgainst, fouls, yellows, reds,
    possession, ppda,
    highRecoveryPct, dangerousTurnoverRisk, lateStamina,
    setPieceFor, setPieceAgainst,
    naturalBuildUp,
    matchesCount: last10.length,
    _controlIndex: controlIndex
  };
}

function buildVenueProfiles(records) {
  const overall = computeProfileFromRecords(records, 0);
  if (!overall) return null;

  const homeRecs = records.filter(r => r.isHome);
  const awayRecs = records.filter(r => !r.isHome);

  const homeProfile = homeRecs.length >= 3
    ? computeProfileFromRecords(homeRecs, 0.4)
    : { ...overall, xg: Number((overall.xg * 1.12).toFixed(2)), xga: Number((overall.xga * 0.90).toFixed(2)), ppda: Number(clamp(overall.ppda - 0.9, 7.4, 16.2).toFixed(1)), possession: Math.min(67, overall.possession + 3) };

  const awayProfile = awayRecs.length >= 3
    ? computeProfileFromRecords(awayRecs, -0.4)
    : { ...overall, xg: Number((overall.xg * 0.88).toFixed(2)), xga: Number((overall.xga * 1.12).toFixed(2)), ppda: Number(clamp(overall.ppda + 1.1, 7.6, 16.6).toFixed(1)), possession: Math.max(35, overall.possession - 3) };

  const seasonPts = records.reduce((s, x) => s + x.pts, 0);
  const seasonPpg = seasonPts / records.length;
  const seasonGd = records.reduce((s, x) => s + (x.gfRaw - x.gaRaw), 0);
  const seasonGf = records.reduce((s, x) => s + x.gfRaw, 0);

  return { overall, homeProfile, awayProfile, seasonPts, seasonPpg, seasonGd, seasonGf };
}

function assignTacticsToProfileList(items, getter) {
  if (!items.length) return;
  const n = items.length;
  const valid = items.map(it => ({ it, p: getter(it) })).filter(x => x.p);
  const byControl = [...valid].sort((a, b) => (b.p._controlIndex ?? 0.5) - (a.p._controlIndex ?? 0.5));
  const byPress = [...valid].sort((a, b) => a.p.ppda - b.p.ppda);

  const cRank = new Map(byControl.map((x, idx) => [x.it.teamName, idx / Math.max(1, n - 1)]));
  const pRank = new Map(byPress.map((x, idx) => [x.it.teamName, idx / Math.max(1, n - 1)]));

  for (const { it, p } of valid) {
    const cPct = cRank.get(it.teamName) ?? 0.5;
    const pPct = pRank.get(it.teamName) ?? 0.5;

    let naturalOnBall = 'balanced';
    if (cPct <= 0.35 || p.possession >= 55) naturalOnBall = 'possession';
    else if (cPct >= 0.68 || p.possession <= 45) naturalOnBall = 'counter';

    let naturalOffBall = 'midblock';
    if (pPct <= 0.35 || p.ppda <= 10.1) naturalOffBall = 'press';
    else if (pPct >= 0.70 || p.ppda >= 12.9) naturalOffBall = 'lowblock';

    p.naturalOffBall = naturalOffBall;
    p.naturalOnBall = naturalOnBall;
    p.naturalTactic = naturalOffBall === 'press' ? 'press'
      : naturalOnBall === 'possession' ? 'possession'
      : naturalOffBall === 'lowblock' ? 'lowblock' : 'counter';
    delete p._controlIndex;
  }
}

function assignAllLeagueProfilesTactics(leagueEntries) {
  assignTacticsToProfileList(leagueEntries, x => x.bundle.overall);
  assignTacticsToProfileList(leagueEntries, x => x.bundle.homeProfile);
  assignTacticsToProfileList(leagueEntries, x => x.bundle.awayProfile);

  const byStanding = [...leagueEntries].sort((a, b) =>
    (b.bundle.seasonPts - a.bundle.seasonPts) ||
    (b.bundle.seasonGd - a.bundle.seasonGd) ||
    (b.bundle.seasonGf - a.bundle.seasonGf)
  );
  const standingRank = new Map(byStanding.map((x, idx) => [x.teamName, idx]));
  for (const item of leagueEntries) {
    item.standingIdx = standingRank.get(item.teamName) ?? 99;
    item.leagueRank = (standingRank.get(item.teamName) ?? 98) + 1;
    item.leaguePoints = item.bundle.seasonPts;
  }
}

function mapDetailedSubPos(posRaw, idxInPos = 0) {
  const s = (posRaw || '').toLowerCase();
  if (s.includes('goal') || /\bgk\b/.test(s)) return { pos: 'GK', subPos: 'GK' };
  if (s.includes('left-back') || s.includes('left back') || /\blb\b/.test(s)) return { pos: 'DF', subPos: 'LB' };
  if (s.includes('right-back') || s.includes('right back') || /\brb\b/.test(s)) return { pos: 'DF', subPos: 'RB' };
  if (s.includes('left wing-back') || /\blwb\b/.test(s)) return { pos: 'DF', subPos: 'LWB' };
  if (s.includes('right wing-back') || /\brwb\b/.test(s)) return { pos: 'DF', subPos: 'RWB' };
  if (s.includes('centre-back') || s.includes('center back') || s.includes('center-back') || /\bcb\b/.test(s)) return { pos: 'DF', subPos: 'CB' };
  if (s.includes('def') || s.includes('back')) {
    const cycle = ['CB', 'CB', 'LB', 'RB'];
    return { pos: 'DF', subPos: cycle[idxInPos % cycle.length] };
  }
  if (s.includes('defensive midfield') || /\bcdm\b|\bdm\b/.test(s)) return { pos: 'MF', subPos: 'CDM' };
  if (s.includes('attacking midfield') || /\bcam\b|\bam\b/.test(s)) return { pos: 'MF', subPos: 'CAM' };
  if (s.includes('left wing') || s.includes('left midfield') || /\blw\b|\blm\b/.test(s)) return { pos: 'FW', subPos: 'LW' };
  if (s.includes('right wing') || s.includes('right midfield') || /\brw\b|\brm\b/.test(s)) return { pos: 'FW', subPos: 'RW' };
  if (s.includes('centre-forward') || s.includes('center forward') || s.includes('striker') || /\bst\b|\bcf\b/.test(s)) return { pos: 'FW', subPos: 'ST' };
  if (s.includes('off') || s.includes('forw') || s.includes('wing') || s.includes('strik')) {
    const cycle = ['ST', 'LW', 'RW', 'ST'];
    return { pos: 'FW', subPos: cycle[idxInPos % cycle.length] };
  }
  const mfCycle = ['CM', 'CDM', 'CAM', 'CM'];
  return { pos: 'MF', subPos: mfCycle[idxInPos % mfCycle.length] };
}

function buildRoleAttributes(subPos, heightCm = 181, stats = {}, seedName = '') {
  const goals = stats.goals || 0;
  const assists = stats.assists || 0;
  const mins = stats.mins10 || 450;
  const longGoals = stats.longGoals || 0;
  const minFactor = clamp(0.86 + (mins / 900) * 0.24, 0.82, 1.15);
  const hBonus = clamp((heightCm - 180) * 1.6, -12, 22);
  const jit = (deterministicJitter(seedName || subPos) - 0.5) * 10;

  if (subPos === 'GK') {
    const gkLongShotSave = Math.round(clamp(72 + jit * 1.6 + (mins / 900) * 8, 52, 93));
    const gkCrossClaim   = Math.round(clamp(70 + hBonus * 0.8 + jit * 1.4, 52, 93));
    const gkOneOnOne     = Math.round(clamp(74 + jit * 1.5 + (mins / 900) * 7, 54, 94));
    const gkSweeper      = Math.round(clamp(68 + jit * 1.6, 50, 92));
    return {
      keyPass: 20, finishing: 10, aerial: gkCrossClaim, duelWin: 70, ballRecovery: 68, longPass: 68, crossing: 15,
      longShotThreat: 5, fkAcc: 12,
      gkLongShotSave, gkCrossClaim, gkOneOnOne, gkSweeper
    };
  }

  const profiles = {
    CB:  { kp: 44, fin: 36, aer: 78 + hBonus,       duel: 78, rec: 76, lp: 68, cr: 32, ls: 36, fk: 34 },
    LB:  { kp: 66, fin: 48, aer: 58 + hBonus * 0.7, duel: 72, rec: 74, lp: 64, cr: 78, ls: 48, fk: 56 },
    RB:  { kp: 66, fin: 48, aer: 58 + hBonus * 0.7, duel: 72, rec: 74, lp: 64, cr: 78, ls: 48, fk: 56 },
    LWB: { kp: 71, fin: 52, aer: 58 + hBonus * 0.7, duel: 71, rec: 73, lp: 65, cr: 82, ls: 52, fk: 58 },
    RWB: { kp: 71, fin: 52, aer: 58 + hBonus * 0.7, duel: 71, rec: 73, lp: 65, cr: 82, ls: 52, fk: 58 },
    CDM: { kp: 65, fin: 52, aer: 70 + hBonus * 0.8, duel: 80, rec: 82, lp: 77, cr: 52, ls: 68, fk: 55 },
    CM:  { kp: 75, fin: 63, aer: 62 + hBonus * 0.6, duel: 72, rec: 73, lp: 78, cr: 64, ls: 74, fk: 68 },
    CAM: { kp: 84, fin: 73, aer: 52 + hBonus * 0.5, duel: 60, rec: 60, lp: 76, cr: 75, ls: 78, fk: 79 },
    LW:  { kp: 78, fin: 75, aer: 54 + hBonus * 0.6, duel: 58, rec: 56, lp: 62, cr: 81, ls: 73, fk: 72 },
    RW:  { kp: 78, fin: 75, aer: 54 + hBonus * 0.6, duel: 58, rec: 56, lp: 62, cr: 81, ls: 73, fk: 72 },
    ST:  { kp: 64, fin: 83, aer: 75 + hBonus,       duel: 66, rec: 48, lp: 52, cr: 54, ls: 66, fk: 60 }
  };

  const b = profiles[subPos] || profiles.CM;
  return {
    keyPass:        Math.round(clamp((b.kp + assists * 4.5 + jit) * minFactor, 18, 97)),
    finishing:      Math.round(clamp((b.fin + goals * 4.0 + jit * 0.8) * minFactor, 15, 97)),
    aerial:         Math.round(clamp(b.aer * (0.93 + (minFactor - 0.85) * 0.4) + jit * 0.7, 25, 97)),
    duelWin:        Math.round(clamp((b.duel + jit * 0.8) * minFactor, 30, 96)),
    ballRecovery:   Math.round(clamp((b.rec + jit * 0.8) * minFactor, 25, 96)),
    longPass:       Math.round(clamp((b.lp + assists * 2.0 + jit) * minFactor, 25, 96)),
    crossing:       Math.round(clamp((b.cr + assists * 3.2 + jit) * minFactor, 15, 96)),
    longShotThreat: Math.round(clamp((b.ls + longGoals * 9 + goals * 1.6 + jit * 1.4) * minFactor, 20, 96)),
    fkAcc:          Math.round(clamp((b.fk + assists * 2.0 + jit * 1.3) * minFactor, 20, 96))
  };
}

function mapFdSquad(squad) {
  let fwRank = 0, mfRank = 0, dfRank = 0, gkRank = 0;
  return squad.map((p, idx) => {
    let age = 25;
    if (p.dateOfBirth) {
      const dob = new Date(p.dateOfBirth);
      if (!Number.isNaN(dob.getTime())) age = Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000));
    }
    age = clamp(age, 16, 43);
    const raw = (p.position || '').toLowerCase();
    const roughIdx = raw.includes('goal') ? gkRank++ : raw.includes('def') || raw.includes('back') ? dfRank++ : raw.includes('off') || raw.includes('forw') || raw.includes('wing') ? fwRank++ : mfRank++;
    const { pos, subPos } = mapDetailedSubPos(p.position, roughIdx);
    const estMins = Math.max(120, 820 - idx * 28);
    const attrs = buildRoleAttributes(subPos, 181, { mins10: estMins }, p.name);
    return {
      name: p.name, pos, subPos, age, heightCm: 181,
      starts10: Math.max(1, Math.min(10, Math.round(estMins / 85))),
      mins10: estMins,
      penRate: pos === 'FW' ? 0.81 : pos === 'GK' ? 0.24 : 0.74,
      ...attrs
    };
  });
}

async function fetchFootballDataOrg(apiKey) {
  const byLeague = new Map();
  const uclTeams = [];
  if (!apiKey) return { byLeague, uclTeams };

  const targets = [
    ...LEAGUES.filter(l => l.fdCode).map(l => ({ leagueId: l.id, code: l.fdCode })),
    { leagueId: 'CL', code: 'CL' }
  ];

  for (const t of targets) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`https://api.football-data.org/v4/competitions/${t.code}/teams`, {
          headers: { 'X-Auth-Token': apiKey }
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.teams)) {
            const mapped = data.teams.map(item => ({
              id: `fd_${item.id}`,
              name: item.name || '',
              shortName: item.shortName || item.name || '',
              tla: (item.tla || '').toUpperCase(),
              players: Array.isArray(item.squad) && item.squad.length > 0 ? mapFdSquad(item.squad) : null
            }));
            if (t.code === 'CL') uclTeams.push(...mapped);
            else byLeague.set(t.leagueId, mapped);
          }
          break;
        }
        if (res.status === 429) { await sleep(15000); continue; }
        break;
      } catch (_) {}
    }
    await sleep(6500);
  }
  return { byLeague, uclTeams };
}

async function fetchEspnJson(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { headers: BROWSER_HEADERS });
      if (res.ok) return await res.json();
    } catch (_) {}
    await sleep(300);
  }
  return null;
}

async function fetchEspnLeagueTeams(espnSlug) {
  const json = await fetchEspnJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/${espnSlug}/teams?limit=100`);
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
 * UEFA Kupalari (UCL, UEL, UECL) puan tablosunu ve gercek 1-36 siralamasini ceker.
 */
async function fetchEspnUefaCupTeams(cup) {
  let stJson = await fetchEspnJson(`https://site.web.api.espn.com/apis/v2/sports/soccer/${cup.espnSlug}/standings`);
  if (!stJson) stJson = await fetchEspnJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/${cup.espnSlug}/standings`);

  const entries = [];
  const collect = (node) => {
    if (!node) return;
    if (Array.isArray(node.standings?.entries)) entries.push(...node.standings.entries);
    if (Array.isArray(node.children)) node.children.forEach(collect);
  };
  collect(stJson);

  const getStat = (statsArr, names, fallback = 0) => {
    for (const nm of names) {
      const found = (statsArr || []).find(s => s.name === nm || s.abbreviation === nm || s.shortDisplayName === nm);
      if (found && Number.isFinite(Number(found.value))) return Number(found.value);
    }
    return fallback;
  };

  const parsed = [];
  entries.forEach((e, idx) => {
    const t = e.team;
    if (!t || !t.id) return;
    const statsArr = e.stats || [];
    const pts = getStat(statsArr, ['points', 'PTS', 'P'], 0);
    const gd = getStat(statsArr, ['pointDifferential', 'GD', 'DIFF'], 0);
    const gf = getStat(statsArr, ['pointsFor', 'GF', 'F'], 0);
    const ga = getStat(statsArr, ['pointsAgainst', 'GA', 'A'], 0);
    const gp = getStat(statsArr, ['gamesPlayed', 'GP', 'MP'], 0);
    const rawRank = getStat(statsArr, ['rank', 'RK'], idx + 1);

    parsed.push({
      id: String(t.id),
      displayName: t.displayName || t.name || '',
      shortDisplayName: t.shortDisplayName || t.displayName || t.name || '',
      name: t.name || t.displayName || '',
      abbreviation: (t.abbreviation || '').toUpperCase(),
      color: t.color || null,
      alternateColor: t.alternateColor || null,
      cupSlug: cup.espnSlug,
      cupCode: cup.code,
      cupPts: pts,
      cupGd: gd,
      cupGf: gf,
      cupGa: ga,
      cupGp: gp,
      rawRank
    });
  });

  // Gercek UEFA puan tablosuna gore sirala (Puan -> Averaj -> Atilan Gol -> ESPN Rank)
  parsed.sort((a, b) =>
    (b.cupPts - a.cupPts) ||
    (b.cupGd - a.cupGd) ||
    (b.cupGf - a.cupGf) ||
    (a.rawRank - b.rawRank)
  );

  const byId = new Map();
  parsed.forEach((item, idx) => {
    if (!byId.has(item.id)) {
      byId.set(item.id, { ...item, cupRank: idx + 1 });
    }
  });
  return [...byId.values()];
}

function parseHeightCm(ath) {
  if (Number.isFinite(Number(ath.height)) && Number(ath.height) > 100) return Math.round(Number(ath.height));
  if (Number.isFinite(Number(ath.height)) && Number(ath.height) > 50 && Number(ath.height) < 90) return Math.round(Number(ath.height) * 2.54);
  const mCm = String(ath.displayHeight || '').match(/(\d{3})\s*cm/i);
  if (mCm) return Number(mCm[1]);
  return 181;
}

function extractEspnStats(ath) {
  let appearances = 0, starts = 0, goals = 0, assists = 0, minutes = 0;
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
      else if (n === 'minutesplayed' || n === 'minutes') minutes = Math.max(minutes, v);
    }
  }
  return { appearances, starts, goals, assists, minutes };
}

async function fetchEspnRoster(espnSlug, teamId) {
  const json = await fetchEspnJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/${espnSlug}/teams/${teamId}/roster`);
  const rawAthletes = json?.athletes;
  if (!Array.isArray(rawAthletes) || rawAthletes.length === 0) return null;

  const flat = [];
  for (const item of rawAthletes) {
    if (Array.isArray(item.items)) {
      for (const sub of item.items) flat.push({ ath: sub, groupLabel: item.position || item.displayName || '' });
    } else if (item.fullName || item.displayName) {
      flat.push({ ath: item, groupLabel: '' });
    }
  }

  const seen = new Set();
  const players = [];
  let idxCounter = 0;

  for (const { ath, groupLabel } of flat) {
    const name = (ath.displayName || ath.fullName || '').trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());

    const rawPosStr = `${ath.position?.abbreviation || ''} ${ath.position?.name || ''} ${ath.position?.displayName || ''} ${groupLabel}`;
    const { pos, subPos } = mapDetailedSubPos(rawPosStr, idxCounter++);
    let age = num(ath.age, 0);
    if (!age && ath.dateOfBirth) {
      const dob = new Date(ath.dateOfBirth);
      if (!Number.isNaN(dob.getTime())) age = Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000));
    }
    age = clamp(age || 25, 16, 44);
    const heightCm = parseHeightCm(ath);
    const st = extractEspnStats(ath);
    const mins10 = st.minutes > 0
      ? Math.min(900, st.minutes)
      : Math.min(900, st.starts * 78 + Math.max(0, st.appearances - st.starts) * 24);
    const starts10 = Math.min(10, st.starts);
    const attrs = buildRoleAttributes(subPos, heightCm, { goals: st.goals, assists: st.assists, mins10 }, name);

    players.push({
      name, pos, subPos, age, heightCm,
      starts10,
      mins10,
      penRate: pos === 'FW' ? 0.81 : pos === 'GK' ? 0.24 : 0.74,
      ...attrs
    });
  }
  return players.length >= 8 ? players : null;
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await fn(items[idx], idx);
      await sleep(60);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

async function main() {
  const existing = fs.existsSync(DATA_PATH)
    ? JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'))
    : { updatedAt: null, leagues: LEAGUES, teams: [] };

  const existingByKey = new Map();
  for (const t of (existing.teams || [])) {
    existingByKey.set(`${t.leagueId}:${canonicalKey(t.name)}`, t);
  }

  const [fdData, espnUefaLists] = await Promise.all([
    fetchFootballDataOrg(process.env.FOOTBALL_DATA_API_KEY),
    Promise.all(UEFA_CUPS.map(cup => fetchEspnUefaCupTeams(cup)))
  ]);

  const espnUefaById = new Map();
  const espnUefaAll = [];
  for (const list of espnUefaLists) {
    for (const t of list) {
      if (!espnUefaById.has(t.id)) {
        espnUefaById.set(t.id, t);
        espnUefaAll.push(t);
      }
    }
  }

  const finalTeams = [];
  const addedEspnIds = new Set();
  const addedKeysGlobal = new Set();
  const rosterTasks = [];

  for (const league of LEAGUES) {
    const [csvFetched, espnLeagueTeams] = await Promise.all([
      fetchLeagueCSV(league),
      fetchEspnLeagueTeams(league.espnSlug)
    ]);
    if (!csvFetched) continue;

    const matchRecords = buildTeamMatchRecords(csvFetched.rows);
    const leagueEntries = [];
    for (const [teamName, recs] of matchRecords.entries()) {
      const bundle = buildVenueProfiles(recs);
      if (bundle) leagueEntries.push({ teamName, bundle });
    }
    assignAllLeagueProfilesTactics(leagueEntries);

    const fdLeaguePool = fdData.byLeague.get(league.id) || [];
    const usedFd = new Set();
    const usedEspn = new Set();

    for (const { teamName, bundle, leagueRank, leaguePoints } of leagueEntries) {
      const csvCk = canonicalKey(teamName);
      const fdMatch = findBestCandidate(teamName, fdLeaguePool, x => [x.shortName, x.name], usedFd);
      if (fdMatch) usedFd.add(fdMatch.id);
      const espnMatch = findBestCandidate(fdMatch?.shortName || teamName, espnLeagueTeams, x => [x.shortDisplayName, x.displayName, x.name], usedEspn);
      if (espnMatch) usedEspn.add(espnMatch.id);

      const baseDisplay = espnMatch?.shortDisplayName || fdMatch?.shortName || teamName;
      const ck = canonicalKey(baseDisplay) || csvCk;
      const displayName = DISPLAY_OVERRIDES[ck] || DISPLAY_OVERRIDES[csvCk] || baseDisplay;
      const prev = existingByKey.get(`${league.id}:${ck}`) || existingByKey.get(`${league.id}:${csvCk}`);

      let uefaCup = null;
      let cupRank = null;
      let cupPoints = null;
      let cupGd = null;

      if (espnMatch && espnUefaById.has(espnMatch.id)) {
        const u = espnUefaById.get(espnMatch.id);
        uefaCup = u.cupCode;
        cupRank = u.cupRank;
        cupPoints = u.cupPts;
        cupGd = u.cupGd;
      } else {
        const um = findBestCandidate(displayName, espnUefaAll, x => [x.shortDisplayName, x.displayName, x.name]);
        if (um) {
          uefaCup = um.cupCode;
          cupRank = um.cupRank;
          cupPoints = um.cupPts;
          cupGd = um.cupGd;
        } else if (findBestCandidate(displayName, fdData.uclTeams, x => [x.shortName, x.name])) {
          uefaCup = 'UCL';
        }
      }

      const palette = CLUB_PALETTES[ck] || CLUB_PALETTES[csvCk];
      const fallbackCol = hashColor(ck);
      const teamObj = {
        id: `${league.id}_${ck.slice(0, 12)}`,
        code: (fdMatch?.tla || espnMatch?.abbreviation || displayName.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'CLB').slice(0, 3).toUpperCase(),
        name: displayName,
        leagueId: league.id,
        leagueRank,
        leaguePoints,
        uefaCup,
        cupRank,
        cupPoints,
        cupGd,
        leagueCoeff: league.coeff,
        clubCoeff: league.coeff,
        colors: palette ? [palette[0], palette[1]] : [formatHex(espnMatch?.color, fallbackCol[0]), formatHex(espnMatch?.alternateColor, fallbackCol[1])],
        pattern: palette ? palette[2] : 'solid',
        ...bundle.overall,
        homeProfile: bundle.homeProfile,
        awayProfile: bundle.awayProfile,
        players: fdMatch?.players || prev?.players || [],
        _espnId: espnMatch?.id || null,
        _slug: league.espnSlug
      };

      finalTeams.push(teamObj);
      addedKeysGlobal.add(ck);
      addedKeysGlobal.add(csvCk);
      if (espnMatch) {
        addedEspnIds.add(espnMatch.id);
        rosterTasks.push({ teamObj, slug: league.espnSlug, espnId: espnMatch.id });
      }
    }
  }

  // Ilk 10 lig disindan Avrupa Kupalarinda yer alan takimlari da kendi cupRank sirasiyla ekle
  for (const ct of espnUefaAll) {
    const ck = canonicalKey(ct.shortDisplayName || ct.displayName);
    if (addedEspnIds.has(ct.id) || addedKeysGlobal.has(ck) || findBestCandidate(ct.shortDisplayName || ct.displayName, finalTeams, x => [x.name])) continue;
    const cupDef = UEFA_CUPS.find(c => c.code === ct.cupCode);
    const gp = Math.max(1, ct.cupGp || 5);
    const gfAvg = Number(clamp((ct.cupGf || gp * 1.4) / gp, 0.65, 2.65).toFixed(2));
    const gaAvg = Number(clamp((ct.cupGa || gp * 1.4) / gp, 0.55, 2.45).toFixed(2));
    const fallbackCol = hashColor(ck);
    const baseProf = {
      formWeighted30: Number(((ct.cupPts / gp) * 10).toFixed(1)),
      xg: gfAvg, xga: gaAvg, gf: gfAvg, ga: gaAvg, finishingEff: 1.00, gkDelta: 0.02,
      shots: 11.5, sot: 4.2, shotsAgainst: 11.0, corners: 5.0, cornersAgainst: 4.9, fouls: 12.0, yellows: 2.0, reds: 0.07,
      possession: 50, ppda: 11.2, naturalOffBall: 'midblock', naturalOnBall: 'balanced', naturalBuildUp: 'mixed',
      setPieceFor: 1.02, setPieceAgainst: 1.00
    };
    const teamObj = {
      id: `EU_${ck.slice(0, 12)}`,
      code: (ct.abbreviation || ct.shortDisplayName.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'EUR').slice(0, 3).toUpperCase(),
      name: DISPLAY_OVERRIDES[ck] || ct.shortDisplayName || ct.displayName,
      leagueId: 'EU',
      leagueRank: 99,
      leaguePoints: 0,
      uefaCup: ct.cupCode,
      cupRank: ct.cupRank,
      cupPoints: ct.cupPts,
      cupGd: ct.cupGd,
      leagueCoeff: cupDef?.defaultCoeff || 0.76,
      clubCoeff: cupDef?.defaultCoeff || 0.76,
      colors: [formatHex(ct.color, fallbackCol[0]), formatHex(ct.alternateColor, fallbackCol[1])],
      pattern: 'solid',
      ...baseProf,
      homeProfile: { ...baseProf, xg: Number((gfAvg * 1.12).toFixed(2)), xga: Number((gaAvg * 0.90).toFixed(2)) },
      awayProfile: { ...baseProf, xg: Number((gfAvg * 0.88).toFixed(2)), xga: Number((gaAvg * 1.12).toFixed(2)) },
      players: [],
      _espnId: ct.id,
      _slug: ct.cupSlug
    };
    finalTeams.push(teamObj);
    addedEspnIds.add(ct.id);
    addedKeysGlobal.add(ck);
    rosterTasks.push({ teamObj, slug: ct.cupSlug, espnId: ct.id });
  }

  await runPool(rosterTasks, 8, async (task) => {
    const p = await fetchEspnRoster(task.slug, task.espnId);
    if (p && p.length >= 10) task.teamObj.players = p;
  });

  for (const t of finalTeams) {
    delete t._espnId;
    delete t._slug;
    if (!Array.isArray(t.players) || t.players.length === 0) {
      t.players = [
        { name: `${t.name} Kaleci`, pos: 'GK', subPos: 'GK', age: 28, starts10: 9, mins10: 810 },
        { name: `${t.name} Stoper 1`, pos: 'DF', subPos: 'CB', age: 27, starts10: 9, mins10: 800 },
        { name: `${t.name} Stoper 2`, pos: 'DF', subPos: 'CB', age: 26, starts10: 8, mins10: 740 },
        { name: `${t.name} Sol Bek`, pos: 'DF', subPos: 'LB', age: 25, starts10: 8, mins10: 720 },
        { name: `${t.name} Sağ Bek`, pos: 'DF', subPos: 'RB', age: 26, starts10: 8, mins10: 720 },
        { name: `${t.name} Ön Libero`, pos: 'MF', subPos: 'CDM', age: 27, starts10: 8, mins10: 710 },
        { name: `${t.name} Merkez OS`, pos: 'MF', subPos: 'CM', age: 26, starts10: 8, mins10: 700 },
        { name: `${t.name} On Numara`, pos: 'MF', subPos: 'CAM', age: 27, starts10: 8, mins10: 690 },
        { name: `${t.name} Sol Kanat`, pos: 'FW', subPos: 'LW', age: 25, starts10: 8, mins10: 680 },
        { name: `${t.name} Sağ Kanat`, pos: 'FW', subPos: 'RW', age: 25, starts10: 8, mins10: 680 },
        { name: `${t.name} Santrfor`, pos: 'FW', subPos: 'ST', age: 27, starts10: 9, mins10: 780 }
      ];
    }
  }

  finalTeams.sort((a, b) => (a.leagueRank ?? 99) - (b.leagueRank ?? 99) || (b.leaguePoints ?? 0) - (a.leaguePoints ?? 0) || a.name.localeCompare(b.name, 'tr'));
  fs.mkdirSync(path.dirname(DATA_PATH), { recursive: true });
  fs.writeFileSync(DATA_PATH, JSON.stringify({
    updatedAt: new Date().toISOString(),
    leagues: LEAGUES,
    teams: finalTeams
  }, null, 2), 'utf-8');
  console.log(`[DONE] ${finalTeams.length} takim lig ve Avrupa kupasi siralamasiyla yazildi.`);
}

main().catch(err => {
  console.error('[FATAL]', err);
  process.exit(1);
});
