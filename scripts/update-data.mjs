/**
 * Hibrit Otomatik Veri & Tam Kadro Motoru (v5)
 *
 * Katman 1 (Mac Istatistikleri): football-data.co.uk acik CSV (10 ligin tamami, 1.150+ mac)
 * Katman 2 (Resmi Tam Kadro & 36 UCL): football-data.org v4 API (PL, SA, PD, BL1, FL1, PPL, DED, CL)
 * Katman 3 (Super Lig, Belcika, Yunanistan + UEL/UECL + Sezon Gol Agirligi):
 *          ESPN Acik JSON (temiz tarayici basligiyla, 'Bot' ibaresiz + site.web.api.espn.com destegi)
 * Katman 4 (Garantili Yedek): ESPN engellenirse bile 7 buyuk lig + 36 UCL gercek tam kadroyla dolar,
 *          mevcut gercek kadrolar asla silinmez ve UEL/UECL lig puan siralamasindan otomatik dolar.
 */

import fs from 'node:fs';
import path from 'node:path';

const DATA_PATH = path.resolve('data/teams.json');

const LEAGUES = [
  { id: 'TR', name: 'Süper Lig',      country: 'Türkiye',    csvCode: 'T1',  fdCode: null,  espnSlug: 'tur.1', coeff: 0.82, uclSlots: 2, uelSlots: 2, ueclSlots: 1 },
  { id: 'EN', name: 'Premier League', country: 'İngiltere',  csvCode: 'E0',  fdCode: 'PL',  espnSlug: 'eng.1', coeff: 1.00, uclSlots: 4, uelSlots: 2, ueclSlots: 1 },
  { id: 'IT', name: 'Serie A',        country: 'İtalya',     csvCode: 'I1',  fdCode: 'SA',  espnSlug: 'ita.1', coeff: 0.95, uclSlots: 4, uelSlots: 2, ueclSlots: 1 },
  { id: 'ES', name: 'La Liga',        country: 'İspanya',    csvCode: 'SP1', fdCode: 'PD',  espnSlug: 'esp.1', coeff: 0.94, uclSlots: 4, uelSlots: 2, ueclSlots: 1 },
  { id: 'DE', name: 'Bundesliga',     country: 'Almanya',    csvCode: 'D1',  fdCode: 'BL1', espnSlug: 'ger.1', coeff: 0.93, uclSlots: 4, uelSlots: 2, ueclSlots: 1 },
  { id: 'FR', name: 'Ligue 1',        country: 'Fransa',     csvCode: 'F1',  fdCode: 'FL1', espnSlug: 'fra.1', coeff: 0.89, uclSlots: 3, uelSlots: 2, ueclSlots: 1 },
  { id: 'PT', name: 'Primeira Liga',  country: 'Portekiz',   csvCode: 'P1',  fdCode: 'PPL', espnSlug: 'por.1', coeff: 0.86, uclSlots: 2, uelSlots: 2, ueclSlots: 1 },
  { id: 'BE', name: 'Pro League',     country: 'Belçika',    csvCode: 'B1',  fdCode: null,  espnSlug: 'bel.1', coeff: 0.84, uclSlots: 2, uelSlots: 2, ueclSlots: 1 },
  { id: 'NL', name: 'Eredivisie',     country: 'Hollanda',   csvCode: 'N1',  fdCode: 'DED', espnSlug: 'ned.1', coeff: 0.83, uclSlots: 2, uelSlots: 2, ueclSlots: 1 },
  { id: 'GR', name: 'Super League',   country: 'Yunanistan', csvCode: 'G1',  fdCode: null,  espnSlug: 'gre.1', coeff: 0.79, uclSlots: 1, uelSlots: 2, ueclSlots: 2 }
];

const UEFA_CUPS = [
  { code: 'UCL',  espnSlug: 'uefa.champions',   defaultCoeff: 0.80 },
  { code: 'UEL',  espnSlug: 'uefa.europa',      defaultCoeff: 0.76 },
  { code: 'UECL', espnSlug: 'uefa.europa.conf', defaultCoeff: 0.72 }
];

const SEASON_CODES = ['2627', '2526'];

// Temiz tarayici basligi (Akamai/ESPN "Bot" iceren basliklari 403 ile engeller)
const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'Accept-Language': 'en-US,en;q=0.9'
};

// Ham ad (ekler atilmadan once) ozel eslesmeleri (ornegin Paris FC vs Paris SG karismasin)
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
  // Turkiye
  'buyuksehyr': 'basaksehir',
  'istanbulbasaksehir': 'basaksehir',
  'basaksehir': 'basaksehir',
  'goztep': 'goztepe',
  'goztepe': 'goztepe',
  'corum': 'corum',
  'amedspor': 'amed',
  'amedsportif': 'amed',
  'amed': 'amed',
  'erzurumspor': 'erzurumspor',
  'erzurum': 'erzurumspor',
  'gaziantep': 'gaziantep',
  'gaziantepbb': 'gaziantep',
  'caykurrizespor': 'rizespor',
  'caykurrize': 'rizespor',
  'rize': 'rizespor',
  'rizespor': 'rizespor',
  'eyup': 'eyupspor',
  'eyupspor': 'eyupspor',
  'samsun': 'samsunspor',
  'samsunspor': 'samsunspor',
  'kocaeli': 'kocaelispor',
  'kocaelispor': 'kocaelispor',
  'alanya': 'alanyaspor',
  'alanyaspor': 'alanyaspor',
  'antalya': 'antalyaspor',
  'antalyaspor': 'antalyaspor',
  'konya': 'konyaspor',
  'konyaspor': 'konyaspor',
  'kayseri': 'kayserispor',
  'kayserispor': 'kayserispor',
  'kasimpasa': 'kasimpasa',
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
  'brightonandhovealbion': 'brighton',
  'coventry': 'coventrycity',
  'coventrycity': 'coventrycity',
  'hull': 'hullcity',
  'hullcity': 'hullcity',
  'ipswich': 'ipswichtown',
  'ipswichtown': 'ipswichtown',
  'leeds': 'leedsunited',
  'leedsunited': 'leedsunited',
  'leicester': 'leicestercity',
  'leicestercity': 'leicestercity',
  'sunderland': 'sunderland',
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
  'realsociedadfutbol': 'realsociedad',
  'vallecano': 'rayovallecano',
  'rayovallecanomadrid': 'rayovallecano',
  'celta': 'celtavigo',
  'celtadevigo': 'celtavigo',
  'espanol': 'espanyol',
  'espanyolbarcelona': 'espanyol',
  'alaves': 'deportivoalaves',
  'santander': 'racingsantander',
  'realracing': 'racingsantander',
  'racing': 'racingsantander',
  'lacoruna': 'deportivolacoruna',
  'deportivo': 'deportivolacoruna',
  'deportivolacoruna': 'deportivolacoruna',
  // Almanya
  'bayernmunich': 'bayernmunih',
  'bayernmunchen': 'bayernmunih',
  'bayernmunih': 'bayernmunih',
  'einfrankfurt': 'eintrachtfrankfurt',
  'frankfurt': 'eintrachtfrankfurt',
  'dortmund': 'borussiadortmund',
  'mgladbach': 'borussiamonchengladbach',
  'monchengladbach': 'borussiamonchengladbach',
  'borussiamgladbach': 'borussiamonchengladbach',
  'leverkusen': 'bayerleverkusen',
  'bayer04leverkusen': 'bayerleverkusen',
  'rbleipzig': 'leipzig',
  'rasenballsportleipzig': 'leipzig',
  'mainz': 'mainz05',
  'mainz05': 'mainz05',
  '1mainz05': 'mainz05',
  'koln': 'koln',
  '1koln': 'koln',
  'cologne': 'koln',
  'paderborn': 'paderborn07',
  'paderborn07': 'paderborn07',
  'hamburg': 'hamburgersv',
  'hamburger': 'hamburgersv',
  'hsv': 'hamburgersv',
  'schalke': 'schalke04',
  'schalke04': 'schalke04',
  'werderbremen': 'werderbremen',
  'bremen': 'werderbremen',
  'stpauli1910': 'stpauli',
  // Fransa
  'parissg': 'parissaintgermain',
  'staderennais': 'rennes',
  'staderennais1901': 'rennes',
  'olympiquemarseille': 'marseille',
  'olympiquelyonnais': 'lyon',
  'losclille': 'lille',
  'stadebrestois29': 'brest',
  'stadebrestois': 'brest',
  'estactroyes': 'troyes',
  'angerssco': 'angers',
  'strasbourgalsace': 'strasbourg',
  // Italya
  'intermilan': 'inter',
  'internazionale': 'inter',
  'hellasverona': 'verona',
  'como1907': 'como',
  'parmacalcio1913': 'parma',
  'parmacalcio': 'parma',
  'bologna1909': 'bologna',
  'sassuolocalcio': 'sassuolo',
  'frosinonecalcio': 'frosinone',
  // Portekiz
  'splisbon': 'sportingcp',
  'sportingcp': 'sportingcp',
  'sportinglisbon': 'sportingcp',
  'sportingportugal': 'sportingcp',
  'spbraga': 'braga',
  'sportingbraga': 'braga',
  'guimaraes': 'vitoriaguimaraes',
  'vitoria': 'vitoriaguimaraes',
  'vitoriaguimaraes': 'vitoriaguimaraes',
  'estrela': 'estrelaamadora',
  'estrelaamadora': 'estrelaamadora',
  'academicoviseu': 'academicoviseu',
  // Hollanda
  'nijmegen': 'necnijmegen',
  'nec': 'necnijmegen',
  'forsittard': 'fortunasittard',
  'denhaag': 'adodenhaag',
  'zwolle': 'peczwolle',
  'psv': 'psveindhoven',
  'psveindhoven': 'psveindhoven',
  'az': 'azalkmaar',
  'azalkmaar': 'azalkmaar',
  'feyenoordrotterdam': 'feyenoord',
  'ajaxamsterdam': 'ajax',
  'willem2': 'willemii',
  // Belcika
  'stgilloise': 'unionsg',
  'stgillois': 'unionsg',
  'unionsaintgilloise': 'unionsg',
  'royaleunionsaintgilloise': 'unionsg',
  'sttruiden': 'sinttruiden',
  'sinttruidense': 'sinttruiden',
  'standard': 'standardliege',
  'royalstandardliege': 'standardliege',
  'oudheverleeleuven': 'ohleuven',
  'waregem': 'zultewaregem',
  'raallalouviere': 'lalouviere',
  'beveren': 'skbeveren',
  // Yunanistan
  'olympiacos': 'olympiakos',
  'olympiacospiraeus': 'olympiakos',
  'olympiakos': 'olympiakos',
  'paokthessaloniki': 'paok',
  'aekathens': 'aek',
  'oficrete': 'ofi',
  'volosnfc': 'volos',
  'asterastripolis': 'asterastripolis'
};

const DISPLAY_OVERRIDES = {
  'besiktas': 'Beşiktaş',
  'fenerbahce': 'Fenerbahçe',
  'galatasaray': 'Galatasaray',
  'trabzonspor': 'Trabzonspor',
  'basaksehir': 'Başakşehir',
  'goztepe': 'Göztepe',
  'eyupspor': 'Eyüpspor',
  'genclerbirligi': 'Gençlerbirliği',
  'kasimpasa': 'Kasımpaşa',
  'corum': 'Çorum FK',
  'amed': 'Amedspor',
  'bayernmunih': 'Bayern Münih',
  'manchestercity': 'Manchester City',
  'manchesterunited': 'Manchester United',
  'nottinghamforest': 'Nottingham Forest',
  'parissaintgermain': 'Paris Saint-Germain',
  'parisfc': 'Paris FC',
  'atleticomadrid': 'Atlético Madrid',
  'athleticclub': 'Athletic Bilbao',
  'realbetis': 'Real Betis',
  'realsociedad': 'Real Sociedad',
  'borussiadortmund': 'Borussia Dortmund',
  'borussiamonchengladbach': 'B. Mönchengladbach',
  'bayerleverkusen': 'Bayer Leverkusen',
  'eintrachtfrankfurt': 'Eintracht Frankfurt',
  'sportingcp': 'Sporting CP',
  'psveindhoven': 'PSV Eindhoven',
  'azalkmaar': 'AZ Alkmaar',
  'necnijmegen': 'NEC Nijmegen',
  'unionsg': 'Union Saint-Gilloise',
  'olympiakos': 'Olympiakos'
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
  // Paris FC ile Paris SG cakismasin
  if ((kA === 'parisfc' && kB === 'parissaintgermain') || (kB === 'parisfc' && kA === 'parissaintgermain')) return 0;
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

/* ============================================================================
 * KATMAN 2: FOOTBALL-DATA.ORG RESMI API (7 Buyuk Lig + Resmi 36 UCL Takimi)
 * ========================================================================== */

function mapFdPosition(posRaw) {
  const s = (posRaw || '').toLowerCase();
  if (s.includes('goal')) return 'GK';
  if (s.includes('def') || s.includes('back')) return 'DF';
  if (s.includes('off') || s.includes('forw') || s.includes('wing') || s.includes('strik')) return 'FW';
  return 'MF';
}

function mapFdSquad(squad) {
  const posOrder = { GK: 0, DF: 1, MF: 2, FW: 3 };
  let fwRank = 0, mfRank = 0, gkRank = 0;
  const players = squad.map((p) => {
    let age = 25;
    if (p.dateOfBirth) {
      const dob = new Date(p.dateOfBirth);
      if (!Number.isNaN(dob.getTime())) {
        age = Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000));
      }
    }
    age = clamp(age, 16, 43);
    const pos = mapFdPosition(p.position);
    let goalWeight = 3, impact = 1.0;
    if (pos === 'FW') {
      fwRank++;
      goalWeight = fwRank <= 2 ? 25 : fwRank <= 5 ? 14 : 7;
      impact = fwRank <= 3 ? 1.45 : 1.0;
    } else if (pos === 'MF') {
      mfRank++;
      goalWeight = mfRank <= 3 ? 10 : 5;
      impact = mfRank <= 3 ? 1.3 : 0.95;
    } else if (pos === 'DF') {
      goalWeight = 3;
      impact = 1.1;
    } else {
      gkRank++;
      goalWeight = 0;
      impact = gkRank === 1 ? 1.5 : 0.85;
    }
    return { name: p.name, pos, age, goalWeight, impact, penRate: pos === 'FW' ? 0.81 : pos === 'GK' ? 0.24 : 0.74 };
  });
  players.sort((a, b) => (posOrder[a.pos] - posOrder[b.pos]) || (b.goalWeight - a.goalWeight));
  return players;
}

async function fetchFootballDataOrg(apiKey) {
  const byLeague = new Map(); // leagueId -> array of fdTeam
  const allFdTeams = [];
  const uclTeams = [];

  if (!apiKey) {
    console.log('[INFO] FOOTBALL_DATA_API_KEY bos; resmi API atlandi.');
    return { byLeague, allFdTeams, uclTeams };
  }

  const targets = [
    ...LEAGUES.filter(l => l.fdCode).map(l => ({ leagueId: l.id, code: l.fdCode })),
    { leagueId: 'CL', code: 'CL' }
  ];

  for (const t of targets) {
    let data = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`https://api.football-data.org/v4/competitions/${t.code}/teams`, {
          headers: { 'X-Auth-Token': apiKey }
        });
        if (res.ok) {
          data = await res.json();
          break;
        }
        if (res.status === 429) {
          console.warn(`[WAIT] football-data.org ${t.code} rate limit (429), 15 sn bekleniyor...`);
          await sleep(15000);
          continue;
        }
        console.warn(`[WARN] football-data.org ${t.code}: HTTP ${res.status}`);
        break;
      } catch (err) {
        console.warn(`[WARN] football-data.org ${t.code} hata:`, err.message);
      }
    }

    if (data && Array.isArray(data.teams)) {
      const mapped = data.teams.map(item => ({
        id: `fd_${item.id}`,
        name: item.name || '',
        shortName: item.shortName || item.name || '',
        tla: (item.tla || '').toUpperCase(),
        players: Array.isArray(item.squad) && item.squad.length > 0 ? mapFdSquad(item.squad) : null
      }));
      console.log(`[OK] football-data.org ${t.code}: ${mapped.length} takim cekildi.`);

      if (t.code === 'CL') {
        uclTeams.push(...mapped);
      } else {
        byLeague.set(t.leagueId, mapped);
      }
      allFdTeams.push(...mapped);
    }
    await sleep(6500); // Ucretsiz API limiti: 10 istek/dakika
  }

  return { byLeague, allFdTeams, uclTeams };
}

/* ============================================================================
 * KATMAN 3: ESPN ACIK JSON (Temiz Tarayici Basligi + Hata Loglamali)
 * ========================================================================== */

async function fetchEspnJson(url, label) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { headers: BROWSER_HEADERS });
      if (res.ok) return await res.json();
      if (attempt === 1) console.warn(`[ESPN WARN] ${label}: HTTP ${res.status}`);
    } catch (err) {
      if (attempt === 1) console.warn(`[ESPN ERR] ${label}: ${err.message}`);
    }
    await sleep(400);
  }
  return null;
}

async function fetchEspnLeagueTeams(espnSlug) {
  const json = await fetchEspnJson(
    `https://site.api.espn.com/apis/site/v2/sports/soccer/${espnSlug}/teams?limit=100`,
    `teams/${espnSlug}`
  );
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

async function fetchEspnUefaCupTeams(cup) {
  // Hem site.web.api.espn.com hem site.api.espn.com dene
  let stJson = await fetchEspnJson(
    `https://site.web.api.espn.com/apis/v2/sports/soccer/${cup.espnSlug}/standings`,
    `standings-web/${cup.espnSlug}`
  );
  if (!stJson) {
    stJson = await fetchEspnJson(
      `https://site.api.espn.com/apis/v2/sports/soccer/${cup.espnSlug}/standings`,
      `standings-api/${cup.espnSlug}`
    );
  }

  const entries = [];
  const collect = (node) => {
    if (!node) return;
    if (Array.isArray(node.standings?.entries)) entries.push(...node.standings.entries);
    if (Array.isArray(node.children)) node.children.forEach(collect);
  };
  collect(stJson);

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
      gp: Math.max(1, getSt(['gamesPlayed', 'GP'])),
      pts: getSt(['points', 'P', 'PTS']),
      gf: getSt(['pointsFor', 'F', 'GF']),
      ga: getSt(['pointsAgainst', 'A', 'GA'])
    });
  }

  if (byId.size < 16) {
    const fallbackTeams = await fetchEspnLeagueTeams(cup.espnSlug);
    for (const t of fallbackTeams) {
      if (!byId.has(t.id)) {
        byId.set(t.id, { ...t, cupSlug: cup.espnSlug, cupCode: cup.code, gp: 5, pts: 7, gf: 7, ga: 7 });
      }
    }
  }

  console.log(`[INFO] ESPN ${cup.code}: ${byId.size} takim bulundu.`);
  return [...byId.values()];
}

function mapEspnPosition(posObj, groupLabel = '') {
  const raw = `${posObj?.abbreviation || ''} ${posObj?.name || ''} ${posObj?.displayName || ''} ${groupLabel}`.toLowerCase();
  if (raw.includes('goal') || /\bgk\b|\bg\b/.test(raw)) return 'GK';
  if (raw.includes('def') || raw.includes('back') || raw.includes('cb') || raw.includes('lb') || raw.includes('rb') || /\bdf\b|\bd\b/.test(raw)) return 'DF';
  if (raw.includes('forw') || raw.includes('strik') || raw.includes('wing') || raw.includes('attack') || /\bfw\b|\bf\b|\bst\b|\blw\b|\brw\b|\bcf\b/.test(raw)) return 'FW';
  return 'MF';
}

function extractEspnStats(ath) {
  let appearances = 0, starts = 0, goals = 0, assists = 0;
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

async function fetchEspnRoster(espnSlug, teamId) {
  let json = await fetchEspnJson(
    `https://site.api.espn.com/apis/site/v2/sports/soccer/${espnSlug}/teams/${teamId}/roster`,
    `roster/${espnSlug}/${teamId}`
  );
  let rawAthletes = json?.athletes;
  if (!Array.isArray(rawAthletes) || rawAthletes.length === 0) {
    const alt = await fetchEspnJson(
      `https://site.api.espn.com/apis/site/v2/sports/soccer/${espnSlug}/teams/${teamId}?enable=roster`,
      `roster-alt/${espnSlug}/${teamId}`
    );
    rawAthletes = alt?.team?.athletes || alt?.athletes;
  }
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
  const posOrder = { GK: 0, DF: 1, MF: 2, FW: 3 };
  const players = [];

  for (const { ath, groupLabel } of flat) {
    const name = (ath.displayName || ath.fullName || '').trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());

    const pos = mapEspnPosition(ath.position, groupLabel);
    let age = num(ath.age, 0);
    if (!age && ath.dateOfBirth) {
      const dob = new Date(ath.dateOfBirth);
      if (!Number.isNaN(dob.getTime())) age = Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000));
    }
    age = clamp(age || 25, 16, 44);

    const st = extractEspnStats(ath);
    const activeBonus = st.starts * 1.4 + st.appearances * 0.6;

    let goalWeight = 2, impact = 0.85;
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
      name, pos, age, goalWeight, impact,
      penRate: pos === 'FW' ? 0.81 : pos === 'GK' ? 0.24 : 0.74,
      _sortApps: st.starts * 2 + st.appearances + st.goals * 3
    });
  }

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
      await sleep(80);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

function isNonPlaceholderSquad(players) {
  if (!Array.isArray(players) || players.length < 5) return false;
  const fakeCount = players.filter(p => /#(4|5|9|10|11)\b|As Kaleci|Stoper #|Kaleci$|Defans$|Orta Saha$|Forvet$/i.test(p.name || '')).length;
  return fakeCount < players.length / 2;
}

async function main() {
  const existing = fs.existsSync(DATA_PATH)
    ? JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'))
    : { updatedAt: null, leagues: LEAGUES, teams: [] };

  const existingByKey = new Map();
  for (const t of (existing.teams || [])) {
    const ck = canonicalKey(t.name);
    const mk = `${t.leagueId}:${ck}`;
    const prev = existingByKey.get(mk);
    if (!prev || (isNonPlaceholderSquad(t.players) && (!isNonPlaceholderSquad(prev.players) || t.players.length > prev.players.length))) {
      existingByKey.set(mk, t);
    }
  }

  // 1) Katman 2 (football-data.org resmi API) ve Katman 3 (ESPN UEFA Kupalari) cek
  const [fdData, espnUefaLists] = await Promise.all([
    fetchFootballDataOrg(process.env.FOOTBALL_DATA_API_KEY),
    Promise.all(UEFA_CUPS.map(cup => fetchEspnUefaCupTeams(cup)))
  ]);

  const espnUefaAll = [];
  const espnUefaById = new Map();
  for (const list of espnUefaLists) {
    for (const t of list) {
      if (!espnUefaById.has(t.id)) {
        espnUefaById.set(t.id, t);
        espnUefaAll.push(t);
      }
    }
  }

  const hasOfficialFdUcl = fdData.uclTeams.length >= 20;
  const hasEspnUel = espnUefaAll.filter(t => t.cupCode === 'UEL').length >= 16;
  const hasEspnUecl = espnUefaAll.filter(t => t.cupCode === 'UECL').length >= 16;

  const finalTeams = [];
  const addedKeysGlobal = new Set();
  const addedEspnIds = new Set();
  const rosterTasks = [];
  let fdMatchedTotal = 0;
  let espnMatchedTotal = 0;

  // 2) 10 Avrupa Ligini isle
  for (const league of LEAGUES) {
    const [csvFetched, espnLeagueTeams] = await Promise.all([
      fetchLeagueCSV(league),
      fetchEspnLeagueTeams(league.espnSlug)
    ]);

    if (!csvFetched) {
      for (const [mk, t] of existingByKey.entries()) {
        if (mk.startsWith(`${league.id}:`)) {
          finalTeams.push(t);
          addedKeysGlobal.add(canonicalKey(t.name));
        }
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

    const fdLeaguePool = fdData.byLeague.get(league.id) || [];
    const usedFdIds = new Set();
    const usedEspnIds = new Set();
    let lgFdOk = 0;
    let lgEspnOk = 0;

    for (const { teamName, stats, standingIdx } of leagueEntries) {
      const csvCk = canonicalKey(teamName);

      // A) football-data.org eslesmesi (once kendi ligi, sonra UCL havuzu - ornegin GS/FB/Brugge/Olympiakos icin!)
      let fdMatch = findBestCandidate(teamName, fdLeaguePool, x => [x.shortName, x.name], usedFdIds);
      if (!fdMatch && fdData.uclTeams.length > 0) {
        fdMatch = findBestCandidate(teamName, fdData.uclTeams, x => [x.shortName, x.name]);
      }
      if (fdMatch) {
        usedFdIds.add(fdMatch.id);
        lgFdOk++;
        fdMatchedTotal++;
      }

      // B) ESPN eslesmesi
      const espnMatch = findBestCandidate(
        fdMatch?.shortName || teamName,
        espnLeagueTeams,
        x => [x.shortDisplayName, x.displayName, x.name],
        usedEspnIds
      );
      if (espnMatch) {
        usedEspnIds.add(espnMatch.id);
        lgEspnOk++;
        espnMatchedTotal++;
      }

      const baseDisplay = espnMatch?.shortDisplayName || fdMatch?.shortName || teamName;
      const ck = canonicalKey(baseDisplay) || csvCk;
      const displayName = DISPLAY_OVERRIDES[ck] || DISPLAY_OVERRIDES[csvCk] || baseDisplay;
      const existingTeam = existingByKey.get(`${league.id}:${ck}`) || existingByKey.get(`${league.id}:${csvCk}`);

      // C) UEFA Kupasi etiketi (Kesin oncelik: Resmi UCL API -> ESPN UCL/UEL/UECL -> Lig Siralamasi Yedegi)
      let uefaCup = null;
      if (hasOfficialFdUcl && findBestCandidate(displayName, fdData.uclTeams, x => [x.shortName, x.name])) {
        uefaCup = 'UCL';
      } else if (espnMatch && espnUefaById.has(espnMatch.id)) {
        uefaCup = espnUefaById.get(espnMatch.id).cupCode;
      } else if (espnUefaAll.length > 0) {
        const uMatch = findBestCandidate(displayName, espnUefaAll, x => [x.shortDisplayName, x.displayName, x.name]);
        if (uMatch) uefaCup = uMatch.cupCode;
      }

      // Eger ESPN UEL/UECL bos donduyse (veya UCL API yoksa) lig puan tablosundan kontenjan ata
      if (!uefaCup) {
        if (!hasOfficialFdUcl && espnUefaAll.length === 0 && standingIdx < league.uclSlots) uefaCup = 'UCL';
        else if (!hasEspnUel && standingIdx >= league.uclSlots && standingIdx < league.uclSlots + league.uelSlots) uefaCup = 'UEL';
        else if (!hasEspnUecl && standingIdx >= league.uclSlots + league.uelSlots && standingIdx < league.uclSlots + league.uelSlots + league.ueclSlots) uefaCup = 'UECL';
      }

      const palette = CLUB_PALETTES[ck] || CLUB_PALETTES[csvCk];
      const fallbackCol = hashColor(ck);
      const c1 = palette ? palette[0] : formatHex(espnMatch?.color, existingTeam?.colors?.[0] || fallbackCol[0]);
      const c2 = palette ? palette[1] : formatHex(espnMatch?.alternateColor, existingTeam?.colors?.[1] || fallbackCol[1]);
      const pattern = palette ? palette[2] : (existingTeam?.pattern || 'solid');
      const code = (fdMatch?.tla || espnMatch?.abbreviation || displayName.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'CLB').slice(0, 3).toUpperCase();

      const clubCoeff = Number(clamp(
        league.coeff + (uefaCup === 'UCL' ? 0.05 : uefaCup === 'UEL' ? 0.02 : standingIdx <= 3 ? 0.03 : -0.04),
        0.68, 1.00
      ).toFixed(2));

      // Kadro onceligi: football-data.org resmi tam kadro -> (ESPN sonra ustune gercek gol agirlikli yazacak) -> mevcut gercek kadro
      const initialPlayers = fdMatch?.players
        || (isNonPlaceholderSquad(existingTeam?.players) ? existingTeam.players : []);

      const teamObj = {
        id: `${league.id}_${ck.slice(0, 12)}`,
        code,
        name: displayName,
        leagueId: league.id,
        uefaCup,
        leagueCoeff: league.coeff,
        clubCoeff,
        colors: [c1, c2 === c1 ? '#f8fafc' : c2],
        pattern,
        corridors: existingTeam?.corridors || { left: 33, center: 34, right: 33 },
        penWonRate: existingTeam?.penWonRate || 0.21,
        penConcededRate: existingTeam?.penConcededRate || 0.17,
        gkPenaltySaveRate: existingTeam?.gkPenaltySaveRate || 0.24,
        players: initialPlayers,
        _squadSource: fdMatch?.players ? 'fd' : (initialPlayers.length ? 'existing' : 'none'),
        ...stats
      };

      finalTeams.push(teamObj);
      addedKeysGlobal.add(ck);
      addedKeysGlobal.add(csvCk);
      if (espnMatch) {
        addedEspnIds.add(espnMatch.id);
        rosterTasks.push({ teamObj, slug: league.espnSlug, espnId: espnMatch.id });
      }
    }

    console.log(`[MATCH] ${league.name}: ${leagueEntries.length} takim | football-data.org: ${lgFdOk} | ESPN: ${lgEspnOk}`);
  }

  // 3A) Ilk 10 lig disindan resmi UCL (football-data.org) takimlarini ekle (Celtic, Salzburg, Shakhtar vb.)
  let extraFdUcl = 0;
  for (const uclT of fdData.uclTeams) {
    const ck = canonicalKey(uclT.shortName || uclT.name);
    if (addedKeysGlobal.has(ck) || findBestCandidate(uclT.shortName || uclT.name, finalTeams, x => [x.name])) continue;
    const palette = CLUB_PALETTES[ck];
    const fallbackCol = hashColor(ck);
    finalTeams.push({
      id: `EU_${ck.slice(0, 12)}`,
      code: (uclT.tla || (uclT.shortName || uclT.name).replace(/[^A-Za-z]/g, '').slice(0, 3) || 'UCL').slice(0, 3).toUpperCase(),
      name: DISPLAY_OVERRIDES[ck] || uclT.shortName || uclT.name,
      leagueId: 'EU',
      uefaCup: 'UCL',
      leagueCoeff: 0.78,
      clubCoeff: 0.83,
      colors: palette ? [palette[0], palette[1]] : fallbackCol,
      pattern: palette ? palette[2] : 'solid',
      corridors: { left: 33, center: 34, right: 33 },
      formWeighted30: 20.2, xg: 1.72, xga: 1.24, gf: 1.78, ga: 1.20, finishingEff: 1.02, gkDelta: 0.04,
      shots: 13.6, sot: 4.9, shotsAgainst: 11.4, corners: 5.3, fouls: 12.1, yellows: 2.0, reds: 0.07,
      possession: 52, ppda: 10.7, naturalOffBall: 'midblock', naturalOnBall: 'balanced', naturalTactic: 'counter',
      highRecoveryPct: 21, dangerousTurnoverRisk: 0.47, lateStamina: 1.02, matchesCount: 10,
      penWonRate: 0.21, penConcededRate: 0.17, gkPenaltySaveRate: 0.24,
      players: uclT.players || [],
      _squadSource: uclT.players ? 'fd' : 'none'
    });
    addedKeysGlobal.add(ck);
    extraFdUcl++;
  }
  if (extraFdUcl > 0) console.log(`[OK] Ilk 10 lig disindan ${extraFdUcl} resmi UCL takimi eklendi.`);

  // 3B) Ilk 10 lig disindan ESPN UEFA kupasi takimlarini ekle (UEL / UECL)
  let extraEspnCup = 0;
  for (const ct of espnUefaAll) {
    const ck = canonicalKey(ct.shortDisplayName || ct.displayName);
    if (addedEspnIds.has(ct.id) || addedKeysGlobal.has(ck) || findBestCandidate(ct.shortDisplayName || ct.displayName, finalTeams, x => [x.name])) continue;
    const cupDef = UEFA_CUPS.find(c => c.code === ct.cupCode);
    const gp = Math.max(1, ct.gp || 5);
    const gfAvg = Number(clamp((ct.gf || gp * 1.4) / gp, 0.65, 2.65).toFixed(2));
    const gaAvg = Number(clamp((ct.ga || gp * 1.4) / gp, 0.55, 2.45).toFixed(2));
    const ppg = clamp((ct.pts || gp * 1.3) / gp, 0.4, 2.7);
    const fallbackCol = hashColor(ck);
    const teamObj = {
      id: `EU_${ck.slice(0, 12)}`,
      code: (ct.abbreviation || ct.shortDisplayName.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'EUR').slice(0, 3).toUpperCase(),
      name: DISPLAY_OVERRIDES[ck] || ct.shortDisplayName || ct.displayName,
      leagueId: 'EU',
      uefaCup: ct.cupCode,
      leagueCoeff: cupDef?.defaultCoeff || 0.76,
      clubCoeff: Number(clamp((cupDef?.defaultCoeff || 0.76) + (ppg - 1.3) * 0.05, 0.68, 0.90).toFixed(2)),
      colors: [formatHex(ct.color, fallbackCol[0]), formatHex(ct.alternateColor, fallbackCol[1])],
      pattern: 'solid',
      corridors: { left: 33, center: 34, right: 33 },
      formWeighted30: Number((ppg * 10).toFixed(1)),
      xg: gfAvg, xga: gaAvg, gf: gfAvg, ga: gaAvg, finishingEff: 1.00, gkDelta: 0.02,
      shots: Number((10 + gfAvg * 2.6).toFixed(1)), sot: Number((3.4 + gfAvg * 1.2).toFixed(1)),
      shotsAgainst: Number((9.5 + gaAvg * 2.5).toFixed(1)), corners: 5.1, fouls: 12.2, yellows: 2.1, reds: 0.07,
      possession: Math.round(clamp(46 + (gfAvg - gaAvg) * 5, 40, 60)),
      ppda: Number(clamp(11.4 - (gfAvg - gaAvg) * 1.2, 8.6, 14.5).toFixed(1)),
      naturalOffBall: gfAvg - gaAvg >= 0.45 ? 'press' : gfAvg - gaAvg <= -0.45 ? 'lowblock' : 'midblock',
      naturalOnBall: gfAvg - gaAvg >= 0.45 ? 'possession' : gfAvg - gaAvg <= -0.35 ? 'counter' : 'balanced',
      naturalTactic: gfAvg - gaAvg >= 0.45 ? 'press' : 'counter',
      highRecoveryPct: 21, dangerousTurnoverRisk: 0.48, lateStamina: 1.01, matchesCount: gp,
      penWonRate: 0.20, penConcededRate: 0.18, gkPenaltySaveRate: 0.24,
      players: [],
      _squadSource: 'none'
    };
    finalTeams.push(teamObj);
    addedEspnIds.add(ct.id);
    addedKeysGlobal.add(ck);
    rosterTasks.push({ teamObj, slug: ct.cupSlug, espnId: ct.id });
    extraEspnCup++;
  }
  if (extraEspnCup > 0) console.log(`[OK] Ilk 10 lig disindan ${extraEspnCup} ESPN UEFA takimi eklendi.`);

  // 4) ESPN tam kadrolarini cek (ozellikle Super Lig, Belcika, Yunanistan ve gercek sezon gol agirliklari icin)
  let espnRosterOk = 0;
  if (rosterTasks.length > 0) {
    console.log(`[INFO] ${rosterTasks.length} takim icin ESPN tam kadro + sezon istatistigi cekiliyor...`);
    await runPool(rosterTasks, 8, async (task) => {
      const espnPlayers = await fetchEspnRoster(task.slug, task.espnId);
      if (espnPlayers && espnPlayers.length >= 10) {
        // ESPN'de gercek sezon mac/gol verisi oldugu icin futbolcu siralama/agirligi daha isabetli;
        // ancak fd'de daha fazla oyuncu varsa sadece kadro bos veya ESPN gercekten zenginse uygula
        if (task.teamObj._squadSource !== 'fd' || espnPlayers.length >= 18) {
          task.teamObj.players = espnPlayers;
          task.teamObj._squadSource = 'espn';
        }
        espnRosterOk++;
      }
    });
  }

  // 5) Son temizlik ve ozet
  let countFd = 0, countEspn = 0, countExisting = 0, countFallback = 0, totalPlayers = 0;
  for (const t of finalTeams) {
    const src = t._squadSource;
    delete t._squadSource;
    if (!Array.isArray(t.players) || t.players.length === 0) {
      t.players = [
        { name: `${t.name} As Kaleci`, pos: 'GK', age: 28, goalWeight: 0, impact: 1.4, penRate: 0.24 },
        { name: `${t.name} Stoper #4`, pos: 'DF', age: 27, goalWeight: 3, impact: 1.2, penRate: 0.65 },
        { name: `${t.name} Stoper #5`, pos: 'DF', age: 26, goalWeight: 3, impact: 1.1, penRate: 0.64 },
        { name: `${t.name} Sağ Bek #2`, pos: 'DF', age: 25, goalWeight: 2, impact: 1.0, penRate: 0.68 },
        { name: `${t.name} Sol Bek #3`, pos: 'DF', age: 26, goalWeight: 2, impact: 1.0, penRate: 0.68 },
        { name: `${t.name} Orta Saha #6`, pos: 'MF', age: 27, goalWeight: 6, impact: 1.2, penRate: 0.72 },
        { name: `${t.name} Orta Saha #8`, pos: 'MF', age: 26, goalWeight: 10, impact: 1.2, penRate: 0.75 },
        { name: `${t.name} On Numara #10`, pos: 'MF', age: 27, goalWeight: 14, impact: 1.3, penRate: 0.79 },
        { name: `${t.name} Kanat #7`, pos: 'FW', age: 25, goalWeight: 18, impact: 1.3, penRate: 0.77 },
        { name: `${t.name} Kanat #11`, pos: 'FW', age: 24, goalWeight: 18, impact: 1.3, penRate: 0.77 },
        { name: `${t.name} Santrfor #9`, pos: 'FW', age: 27, goalWeight: 30, impact: 1.5, penRate: 0.82 }
      ];
      countFallback++;
    } else if (src === 'espn') countEspn++;
    else if (src === 'fd') countFd++;
    else countExisting++;
    totalPlayers += t.players.length;
  }

  finalTeams.sort((a, b) => a.name.localeCompare(b.name, 'tr'));

  const uclCount = finalTeams.filter(t => t.uefaCup === 'UCL').length;
  const uelCount = finalTeams.filter(t => t.uefaCup === 'UEL').length;
  const ueclCount = finalTeams.filter(t => t.uefaCup === 'UECL').length;
  const trTeams = finalTeams.filter(t => t.leagueId === 'TR');
  const trAvgSquad = trTeams.length ? Math.round(trTeams.reduce((s, t) => s + t.players.length, 0) / trTeams.length) : 0;

  const output = {
    updatedAt: new Date().toISOString(),
    sourceNote: 'Hibrit v5: Football-Data.co.uk CSV + Football-Data.org Resmi API + ESPN Tam Kadro',
    leagues: LEAGUES.map(({ id, name, country, coeff }) => ({ id, name, country, coeff })),
    teams: finalTeams
  };

  fs.writeFileSync(DATA_PATH, JSON.stringify(output, null, 2), 'utf-8');
  console.log(`[DONE] ${finalTeams.length} takim | Toplam ${totalPlayers} oyuncu (ESPN: ${countEspn} takim, Resmi API: ${countFd} takim, Korunan: ${countExisting}, Sablon: ${countFallback})`);
  console.log(`[DONE] Super Lig: ${trTeams.length} takim (Ort. ${trAvgSquad} oyuncu) | UCL: ${uclCount} | UEL: ${uelCount} | UECL: ${ueclCount}`);
}

main().catch(err => {
  console.error('[FATAL]', err);
  process.exit(1);
});
