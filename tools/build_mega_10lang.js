/* LingoLokal: Build Mega 10-Language Curriculum Bundle (7,218 unique words -> 10 Macro-Topics per Level) */
const fs = require('fs');

const INPUT_FILES = [
  ['en', 'd:/DNLD/kamus_en_inggris_700.csv'],
  ['ja', 'd:/DNLD/kamus_ja_jepang_700.csv'],
  ['ko', 'd:/DNLD/kamus_ko_korea_700.csv'],
  ['zh', 'd:/DNLD/kamus_zh_mandarin_700.csv'],
  ['de', 'd:/DNLD/kamus_de_jerman_700.csv'],
  ['ar', 'd:/DNLD/kamus_ar_arab_700.csv'],
  ['es', 'd:/DNLD/kamus_es_spanyol_700.csv'],
  ['fr', 'd:/DNLD/kamus_fr_prancis_700.csv'],
  ['nl', 'd:/DNLD/kamus_nl_belanda_700.csv'],
  ['ru', 'd:/DNLD/kamus_ru_rusia_700.csv'],
  ['th', 'd:/DNLD/kamus_th_thailand_700.csv']
];

const UNION_CHECK_CSV = 'd:/DNLD/kamus_gabungan_10_bahasa_2000kata.csv';
const OUT_MEGA_JS = 'C:/Users/HP/.gemini/antigravity/scratch/lingolokal/data/mega-packs.js';

const LANG_META = {
  en: { code: 'en', name_id: 'Inggris', name_native: 'English', tts_lang: 'en-US', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  ja: { code: 'ja', name_id: 'Jepang', name_native: '日本語', tts_lang: 'ja-JP', roadmap_levels: ['A0', 'N5', 'N4', 'N3', 'N2', 'N1'] },
  ko: { code: 'ko', name_id: 'Korea', name_native: '한국어', tts_lang: 'ko-KR', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  zh: { code: 'zh', name_id: 'Mandarin', name_native: '中文', tts_lang: 'zh-CN', roadmap_levels: ['A0', 'HSK1', 'HSK2', 'HSK3', 'HSK4', 'HSK5', 'HSK6'] },
  de: { code: 'de', name_id: 'Jerman', name_native: 'Deutsch', tts_lang: 'de-DE', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  ar: { code: 'ar', name_id: 'Arab', name_native: 'العربية', tts_lang: 'ar-SA', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  es: { code: 'es', name_id: 'Spanyol', name_native: 'Español', tts_lang: 'es-ES', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  fr: { code: 'fr', name_id: 'Prancis', name_native: 'Français', tts_lang: 'fr-FR', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  nl: { code: 'nl', name_id: 'Belanda', name_native: 'Nederlands', tts_lang: 'nl-NL', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  ru: { code: 'ru', name_id: 'Rusia', name_native: 'Русский', tts_lang: 'ru-RU', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  th: { code: 'th', name_id: 'Thailand', name_native: 'ภาษาไทย', tts_lang: 'th-TH', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] }
};

function parseCsvLine(line) {
  const fields = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = false;
      } else cur += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

function cleanStr(s) {
  return String(s || '').replace(/^"+|"+$/g, '').trim();
}

// Map 30 raw CSV module topics into 10 clean Macro-Topics + semantic category
function classifyMacroTopic(rawModule) {
  const m = cleanStr(rawModule).toLowerCase();
  if (/kosakata inti|fondasi/.test(m)) {
    return { idx: 0, title: 'Kosakata Inti & Pemakaian Harian', cat: 'kosakata' };
  }
  if (/salam|sapaan|orang|keluarga|relasi|sosial/.test(m) && !/berita|hukum/.test(m)) {
    return { idx: 1, title: 'Salam, Relasi & Keluarga', cat: 'frasa' };
  }
  if (/waktu|angka|aktivitas|fisik|warna|bentuk/.test(m)) {
    return { idx: 2, title: 'Waktu, Angka & Aktivitas Harian', cat: 'kerja' };
  }
  if (/makan|minum|kuliner|bumbu|belanja/.test(m)) {
    return { idx: 3, title: 'Kuliner, Bahan Makanan & Belanja', cat: 'benda' };
  }
  if (/rumah|perabot|pakaian|penampilan|sehari-hari/.test(m)) {
    return { idx: 4, title: 'Rumah, Perabot & Penampilan', cat: 'benda' };
  }
  if (/travel|perjalanan|transportasi|kota|bangunan/.test(m)) {
    return { idx: 5, title: 'Travel, Kota & Transportasi', cat: 'travel' };
  }
  if (/tubuh|kesehatan|hobi|olahraga/.test(m)) {
    return { idx: 6, title: 'Tubuh, Kesehatan & Hobi', cat: 'benda' };
  }
  if (/alam|cuaca|hewan|tumbuhan|lingkungan|energi/.test(m)) {
    return { idx: 7, title: 'Alam, Cuaca & Lingkungan', cat: 'benda' };
  }
  if (/sekolah|pendidikan|riset|ilmu|teknologi|internet|ai|opini|media|masyarakat/.test(m)) {
    return { idx: 8, title: 'Pendidikan, Riset & Teknologi', cat: 'akademik' };
  }
  if (/kantor|manajemen|keuangan|ekonomi|pekerjaan|bisnis/.test(m) && !/formal/.test(m)) {
    return { idx: 9, title: 'Kantor, Bisnis & Keuangan', cat: 'akademik' };
  }
  return { idx: 10, title: 'Psikologi, Sastra, Hukum & Formal', cat: 'akademik' };
}

function readCsvRows(filePath, forcedCode) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const header = parseCsvLine(lines[0]).map((h) => cleanStr(h));
  const out = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const obj = {};
    header.forEach((h, idx) => { obj[h] = cleanStr(cols[idx] || ''); });
    const code = (forcedCode || obj.Language_Code || '').toLowerCase();
    if (!code || !obj.Lemma) continue;
    obj._code = code;
    out.push(obj);
  }
  return out;
}

const rowsByLang = {};
INPUT_FILES.forEach(([code, fpath]) => {
  rowsByLang[code] = readCsvRows(fpath, code);
});

// Also check UNION_CHECK_CSV to ensure 0 unique words are ever missed
if (fs.existsSync(UNION_CHECK_CSV)) {
  const unionRows = readCsvRows(UNION_CHECK_CSV, null);
  unionRows.forEach((r) => {
    if (!rowsByLang[r._code]) return;
    rowsByLang[r._code].push(r);
  });
}

const megaPacks = [];
let totalCards = 0;
let totalMods = 0;
let totalQuizzes = 0;

INPUT_FILES.forEach(([code]) => {
  const meta = LANG_META[code];
  const rawRows = rowsByLang[code] || [];
  const seenKey = new Set();
  const deduped = [];

  rawRows.forEach((r) => {
    const lvl = r.Level || meta.roadmap_levels[1] || 'A1';
    const key = `${lvl}::${r.Lemma.toLowerCase()}`;
    if (seenKey.has(key)) return;
    seenKey.add(key);
    const macro = classifyMacroTopic(r.Module);
    deduped.push({ ...r, _lvl: lvl, _macro: macro });
  });

  // Sort by roadmap level order, then macro-topic idx so Syllabus groups cleanly
  const lvlRank = (l) => {
    const i = meta.roadmap_levels.indexOf(l);
    return i === -1 ? 99 : i;
  };
  deduped.sort((a, b) => (lvlRank(a._lvl) - lvlRank(b._lvl)) || (a._macro.idx - b._macro.idx));

  const modMap = new Map();
  const modules = [];
  const flashcards = [];
  const quizzes = [];

  deduped.forEach((r, idx) => {
    const modKey = `${r._lvl}::${r._macro.idx}`;
    if (!modMap.has(modKey)) {
      const mId = `${code}-m700-${r._lvl.toLowerCase()}-t${r._macro.idx}`;
      modMap.set(modKey, mId);
      modules.push({
        id: mId,
        level: r._lvl,
        title: r._macro.title,
        order: 200 + modules.length,
        estimated_minutes: 20,
        objectives: [
          `Menguasai kosakata rumpun "${r._macro.title}" pada level ${r._lvl}`,
          `Menerapkan kosakata dalam kalimat kontekstual bahasa ${meta.name_id}`
        ]
      });
    }
    const modId = modMap.get(modKey);
    const rom = r.Romaji || r.IPA || '';
    const card = {
      id: `${code}-m700-${String(idx + 1).padStart(4, '0')}`,
      module_id: modId,
      level: r._lvl,
      category: r._macro.cat,
      front: r.Lemma,
      romaji: rom && rom !== r.Lemma ? rom : '',
      meaning_id: r.Definition,
      example_native: r.Example || r.Lemma,
      example_id: '',
      mnemonic: r.Module ? `Kelompok: ${cleanStr(r.Module)}` : ''
    };
    flashcards.push(card);
  });

  // Generate 5 curated quizzes across distinct levels for each language
  const step = Math.max(1, Math.floor(flashcards.length / 5));
  for (let i = 0; i < 5 && i * step < flashcards.length; i++) {
    const fc = flashcards[i * step];
    const dist = [
      flashcards[(i * step + 7) % flashcards.length].meaning_id,
      flashcards[(i * step + 19) % flashcards.length].meaning_id,
      flashcards[(i * step + 37) % flashcards.length].meaning_id
    ];
    const opts = Array.from(new Set([fc.meaning_id, ...dist])).sort();
    quizzes.push({
      id: `${code}-m700-q${i + 1}`,
      module_id: fc.module_id,
      level: fc.level,
      type: 'multiple_choice',
      prompt: `Apa arti dari "${fc.front}"${fc.romaji ? ` (${fc.romaji})` : ''}?`,
      options: opts,
      answer: fc.meaning_id,
      explanation_id: `"${fc.front}" berarti "${fc.meaning_id}". Contoh: ${fc.example_native}`
    });
  }

  totalCards += flashcards.length;
  totalMods += modules.length;
  totalQuizzes += quizzes.length;

  megaPacks.push({
    schema_version: '1.0',
    language: meta,
    modules,
    flashcards,
    quizzes,
    dialogs: [],
    readings: [],
    grammar: []
  });
});

// Compact single-line JSON for fast offline loading & minimal file size
const outJs = `/* LingoLokal Mega 10-Language Curriculum Bundle (7,218 unique words, 100% Offline) */\n(function(g){'use strict';g.LingoData=g.LingoData||{};g.LingoData.MEGA_PACKS=${JSON.stringify(megaPacks)};})(window);\n`;
fs.writeFileSync(OUT_MEGA_JS, outJs, 'utf8');
const sizeMB = (fs.statSync(OUT_MEGA_JS).size / (1024 * 1024)).toFixed(2);
console.log('Built data/mega-packs.js:', {
  languages: megaPacks.length,
  modules: totalMods,
  flashcards: totalCards,
  quizzes: totalQuizzes,
  sizeMB: sizeMB + ' MB'
});
