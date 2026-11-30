/* LingoLokal: Universal Module Content Engine (100% Offline, Deterministic) */
(function (global) {
  'use strict';

  function cleanModuleTitle(mod) {
    if (!mod || !mod.title) return '';
    const lvl = String(mod.level || '').trim();
    let out = String(mod.title).trim();
    if (lvl) {
      const escLvl = lvl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out.replace(new RegExp(`^${escLvl}\\s*[:·\\-]\\s*`, 'i'), '').trim();
    }
    out = out.replace(/\s*\(\d+\s*kata\)\s*$/i, '').trim();
    return out || String(mod.title).trim();
  }

  function hashStr(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function makeRng(seedStr) {
    let a = hashStr(seedStr) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    const out = arr.slice();
    const rand = typeof rng === 'function' ? rng : Math.random;
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function uniqueStrings(list) {
    const seen = new Set();
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const val = String(list[i] || '').trim();
      if (!val) continue;
      const key = val.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(val);
      }
    }
    return out;
  }

  function pickDistractors(targetVal, candidatePool, count, rng) {
    const tKey = String(targetVal || '').trim().toLowerCase();
    const uniq = uniqueStrings(candidatePool).filter((v) => v.toLowerCase() !== tKey);
    return shuffle(uniq, rng).slice(0, count);
  }

  function escapeRegex(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function getDistractorPool(pack, mod) {
    const all = (pack && Array.isArray(pack.flashcards)) ? pack.flashcards : [];
    const sameMod = all.filter((c) => mod && c.module_id === mod.id);
    const sameLevel = all.filter((c) => mod && c.level === mod.level && c.module_id !== mod.id);
    const rest = all.filter((c) => !mod || (c.module_id !== mod.id && c.level !== mod.level));
    return sameMod.concat(sameLevel, rest);
  }

  function buildClozeQuestion(card, distractorCards, rng, idPrefix) {
    const front = String(card.front || '').trim();
    const ex = String(card.example_native || '').trim();
    if (!front || !ex || front.length < 2 || ex.length <= front.length) return null;

    // Strip trailing punctuation on front for cleaner matching
    const cleanFront = front.replace(/[?!.,。？！…]+$/g, '').trim();
    if (!cleanFront || cleanFront.length < 2) return null;

    const rx = new RegExp(escapeRegex(cleanFront), 'i');
    if (!rx.test(ex)) return null;

    const blanked = ex.replace(rx, '___');
    if (blanked === ex) return null;

    const distractors = pickDistractors(
      cleanFront,
      distractorCards.map((c) => String(c.front || '').replace(/[?!.,。？！…]+$/g, '').trim()),
      3,
      rng
    );
    if (distractors.length < 3) return null;

    const opts = shuffle([cleanFront, ...distractors], rng);
    return {
      id: `${idPrefix}-cloze-${card.id}`,
      module_id: card.module_id,
      level: card.level,
      type: 'fill_blank',
      prompt: `Lengkapi kalimat berikut: ${blanked}${card.example_id ? ` ("${card.example_id}")` : ''}`,
      options: opts,
      answer: cleanFront,
      explanation_id: `Kalimat lengkap: ${ex}${card.example_id ? ` (${card.example_id})` : ''}. "${cleanFront}" berarti "${card.meaning_id}".`
    };
  }

  function buildMeaningMc(card, distractorCards, rng, idPrefix) {
    const distractors = pickDistractors(
      card.meaning_id,
      distractorCards.map((c) => c.meaning_id),
      3,
      rng
    );
    if (distractors.length < 2) return null;
    const opts = shuffle([card.meaning_id, ...distractors], rng);
    const showRom = card.romaji && String(card.romaji).trim() !== String(card.front).trim();
    return {
      id: `${idPrefix}-meaning-${card.id}`,
      module_id: card.module_id,
      level: card.level,
      type: 'multiple_choice',
      prompt: `Apa arti dari "${card.front}"${showRom ? ` (${card.romaji})` : ''}?`,
      options: opts,
      answer: card.meaning_id,
      explanation_id: `"${card.front}"${showRom ? ` (${card.romaji})` : ''} berarti "${card.meaning_id}".`
    };
  }

  function buildReverseMc(card, distractorCards, langName, rng, idPrefix) {
    const distractors = pickDistractors(
      card.front,
      distractorCards.map((c) => c.front),
      3,
      rng
    );
    if (distractors.length < 2) return null;
    const opts = shuffle([card.front, ...distractors], rng);
    return {
      id: `${idPrefix}-rev-${card.id}`,
      module_id: card.module_id,
      level: card.level,
      type: 'multiple_choice',
      prompt: `Pilih ungkapan ${langName} yang berarti "${card.meaning_id}":`,
      options: opts,
      answer: card.front,
      explanation_id: `"${card.meaning_id}" dalam bahasa ${langName} adalah "${card.front}".`
    };
  }

  function buildMatchingQuiz(modCards, distractorCards, modId, level, rng, idPrefix) {
    const pool = modCards.slice();
    if (pool.length < 4) {
      const ids = new Set(pool.map((c) => c.id));
      for (let i = 0; i < distractorCards.length && pool.length < 4; i++) {
        if (!ids.has(distractorCards[i].id)) {
          ids.add(distractorCards[i].id);
          pool.push(distractorCards[i]);
        }
      }
    }
    const picked = shuffle(pool, rng).slice(0, 4);
    if (picked.length < 3) return null;
    return {
      id: `${idPrefix}-match-${modId}`,
      module_id: modId,
      level: level,
      type: 'matching',
      prompt: 'Pasangkan kosakata modul ini dengan artinya:',
      pairs: picked.map((c) => ({ left: c.front, right: c.meaning_id })),
      explanation_id: 'Semua pasangan kosakata modul cocok dengan tepat.'
    };
  }

  /**
   * Synthesize full varied quiz set (multiple_choice, fill_blank, word_order, translation, matching)
   * for a specific module, preserving curated quizzes first and guaranteeing at least `minCount` items.
   */
  function synthesizeModuleQuizzes(pack, modId, minCount, rngFn) {
    if (!pack || !Array.isArray(pack.modules)) return [];
    const mod = pack.modules.find((m) => m.id === modId);
    if (!mod) return [];

    const targetCount = Math.max(4, minCount || 8);
    const rng = typeof rngFn === 'function' ? rngFn : makeRng(`${pack.language && pack.language.code}|${mod.id}|qz`);
    const langName = (pack.language && pack.language.name_id) || 'asing';

    const curated = (pack.quizzes || []).filter((q) => q.module_id === mod.id);
    const out = curated.slice();
    const seenPrompts = new Set(out.map((q) => String(q.prompt || '').trim().toLowerCase()));

    const pushUnique = (q) => {
      if (!q) return false;
      const key = String(q.prompt || '').trim().toLowerCase();
      if (seenPrompts.has(key)) return false;
      seenPrompts.add(key);
      out.push(q);
      return true;
    };

    const modCards = (pack.flashcards || []).filter((c) => c.module_id === mod.id);
    const distractorCards = getDistractorPool(pack, mod);
    const orderedCards = shuffle(modCards, rng);

    // 1. Add up to 2 Cloze (fill_blank) questions from example_native
    let clozeAdded = 0;
    for (let i = 0; i < orderedCards.length && out.length < targetCount && clozeAdded < 2; i++) {
      const q = buildClozeQuestion(orderedCards[i], distractorCards, rng, 'syn');
      if (pushUnique(q)) clozeAdded++;
    }

    // 2. Add 1 Matching question if module doesn't already have one
    if (out.length < targetCount && !out.some((q) => q.type === 'matching')) {
      const mq = buildMatchingQuiz(modCards, distractorCards, mod.id, mod.level, rng, 'syn');
      pushUnique(mq);
    }

    // 3. Add Meaning MC questions from module cards
    for (let i = 0; i < orderedCards.length && out.length < targetCount; i++) {
      pushUnique(buildMeaningMc(orderedCards[i], distractorCards, rng, 'syn'));
    }

    // 4. Add Reverse MC questions from module cards
    for (let i = 0; i < orderedCards.length && out.length < targetCount; i++) {
      pushUnique(buildReverseMc(orderedCards[i], distractorCards, langName, rng, 'syn'));
    }

    // 5. If a small module (e.g. 2-3 cards) still needs more, pad with same-level or pack cards
    if (out.length < targetCount) {
      const sameLevelExtras = shuffle(
        (pack.flashcards || []).filter((c) => c.module_id !== mod.id && c.level === mod.level),
        rng
      );
      const otherExtras = shuffle(
        (pack.flashcards || []).filter((c) => c.module_id !== mod.id && c.level !== mod.level),
        rng
      );
      const padPool = sameLevelExtras.concat(otherExtras);
      for (let i = 0; i < padPool.length && out.length < targetCount; i++) {
        pushUnique(buildMeaningMc(padPool[i], distractorCards, rng, 'syn-lvl'));
      }
    }

    return out;
  }

  /**
   * Synthesize MC/fill_blank-only quizzes for Guided Lesson Step 4 & Exam Try-Out
   * (guaranteed >= minCount items, each with options[] and answer).
   */
  function synthesizeLessonMcQuizzes(pack, modId, minCount, rngFn) {
    const need = Math.max(minCount || 6, 4);
    const full = synthesizeModuleQuizzes(pack, modId, need + 5, rngFn);
    const mcOnly = full
      .filter((q) => (q.type === 'multiple_choice' || q.type === 'fill_blank') && Array.isArray(q.options) && q.options.length >= 2)
      .map((q) => ({
        id: q.id,
        type: q.type,
        prompt: q.prompt,
        options: q.options.slice(),
        answer: q.answer,
        explanation: q.explanation_id || q.explanation || `Jawaban tepat: ${q.answer}`
      }));
    return mcOnly.slice(0, need);
  }

  /**
   * Build clickable tokens for a sentence given its source flashcard.
   */
  function buildTokensForCardSentence(card) {
    const front = String(card.front || '').trim();
    const ex = String(card.example_native || '').trim();
    const cleanFront = front.replace(/[?!.,。？！…]+$/g, '').trim();

    if (!ex) {
      return [{
        surface: front,
        reading: card.reading || front,
        romaji: card.romaji || front,
        meaning_id: card.meaning_id || '',
        saveable: true
      }];
    }

    const tokens = [];
    const rx = cleanFront.length >= 2 ? new RegExp(escapeRegex(cleanFront), 'i') : null;
    const match = rx ? ex.match(rx) : null;

    if (match && typeof match.index === 'number') {
      const before = ex.slice(0, match.index).trim();
      const hit = match[0];
      const after = ex.slice(match.index + hit.length).trim();

      if (before) {
        tokens.push({
          surface: before,
          reading: before,
          romaji: card.example_romaji || before,
          meaning_id: card.example_id || card.meaning_id || '',
          saveable: false
        });
      }
      tokens.push({
        surface: hit,
        reading: card.reading || hit,
        romaji: card.romaji || hit,
        meaning_id: card.meaning_id || '',
        saveable: true
      });
      if (after) {
        tokens.push({
          surface: after,
          reading: after,
          romaji: card.example_romaji || after,
          meaning_id: card.example_id || card.meaning_id || '',
          saveable: false
        });
      }
    } else {
      tokens.push({
        surface: ex,
        reading: card.reading || ex,
        romaji: card.example_romaji || card.romaji || ex,
        meaning_id: card.example_id || card.meaning_id || '',
        saveable: true
      });
    }

    return tokens;
  }

  /**
   * Return a curated reading for `modId` if available, otherwise synthesize
   * a clean contextual sentence reading ("Latihan Kalimat: <Module Title>")
   * directly from the module's flashcards and examples.
   */
  function synthesizeModuleReading(pack, modId) {
    if (!pack || !Array.isArray(pack.modules)) return null;
    const mod = pack.modules.find((m) => m.id === modId);
    if (!mod) return null;

    const curated = (pack.readings || []).find((r) => r.module_id === mod.id);
    if (curated) {
      return { ...curated, isCurated: true };
    }

    const modCards = (pack.flashcards || []).filter((c) => c.module_id === mod.id);
    if (modCards.length === 0) return null;

    const rng = makeRng(`${pack.language && pack.language.code}|${mod.id}|rd`);
    const selectedCards = modCards.slice(0, 6);
    const sentences = selectedCards.map((c) => ({
      native: c.example_native || c.front,
      romaji: c.example_romaji || c.romaji || c.front,
      translation_id: c.example_id || c.meaning_id || '',
      tokens: buildTokensForCardSentence(c)
    }));

    const focusCard = selectedCards[0];
    const distractorCards = getDistractorPool(pack, mod);
    const distractors = pickDistractors(
      focusCard.meaning_id,
      distractorCards.map((c) => c.meaning_id),
      3,
      rng
    );
    const compOpts = shuffle([focusCard.meaning_id, ...distractors], rng);
    const ansIdx = compOpts.indexOf(focusCard.meaning_id);

    return {
      id: `auto-rd-${mod.id}`,
      module_id: mod.id,
      level: mod.level,
      title: `Latihan Kalimat: ${cleanModuleTitle(mod)}`,
      isCurated: false,
      sentences: sentences,
      comprehension_check: ansIdx >= 0 ? {
        question: `Berdasarkan latihan kalimat di atas, apa arti dari "${focusCard.front}"?`,
        options: compOpts,
        answer_index: ansIdx,
        explanation_id: `"${focusCard.front}" berarti "${focusCard.meaning_id}". Contoh: ${focusCard.example_native || focusCard.front}`
      } : null
    };
  }

  /**
   * Return all curated readings PLUS synthesized contextual readings for
   * every module that does not yet have a curated reading.
   */
  function getAllReadingsForPack(pack) {
    if (!pack) return [];
    const curated = (pack.readings || []).map((r) => ({ ...r, isCurated: true }));
    const curatedModIds = new Set(curated.map((r) => r.module_id).filter(Boolean));
    const orderedMods = (pack.modules || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));

    const extras = [];
    for (let i = 0; i < orderedMods.length; i++) {
      const mod = orderedMods[i];
      if (curatedModIds.has(mod.id)) continue;
      const syn = synthesizeModuleReading(pack, mod.id);
      if (syn) extras.push(syn);
    }
    return curated.concat(extras);
  }

  /**
   * Synthesize rich study notes for Step 1 of Guided Lesson:
   * combines curated module grammar with mnemonic tips from flashcards.
   */
  function synthesizeModuleNotes(pack, modId) {
    if (!pack || !Array.isArray(pack.modules)) return [];
    const mod = pack.modules.find((m) => m.id === modId);
    if (!mod) return [];

    const notes = [];
    const modGrammar = (pack.grammar || []).filter((g) => g.module_id === mod.id);
    modGrammar.forEach((g) => {
      notes.push({
        title: `${g.pattern} · ${g.meaning_id}`,
        formula: g.formula || '',
        body: g.common_mistakes_id || g.explanation_id || ''
      });
    });

    if (notes.length < 2) {
      const modCards = (pack.flashcards || []).filter((c) => c.module_id === mod.id && c.mnemonic);
      for (let i = 0; i < modCards.length && notes.length < 3; i++) {
        const c = modCards[i];
        notes.push({
          title: `Tips Ingat: ${c.front} (${c.meaning_id})`,
          formula: c.example_native ? `${c.example_native}${c.example_id ? ` = ${c.example_id}` : ''}` : '',
          body: c.mnemonic
        });
      }
    }

    if (notes.length === 0 && Array.isArray(mod.objectives) && mod.objectives.length > 0) {
      notes.push({
        title: `Fokus Utama Modul ${mod.level}`,
        formula: '',
        body: mod.objectives.join(' ')
      });
    }

    return notes;
  }

  function getModuleCoverage(pack, modId) {
    if (!pack) return { cards: 0, quizzes: 0, hasReading: false, hasDialog: false, grammar: 0 };
    const cards = (pack.flashcards || []).filter((c) => c.module_id === modId).length;
    const curatedQz = (pack.quizzes || []).filter((q) => q.module_id === modId).length;
    const hasCuratedReading = (pack.readings || []).some((r) => r.module_id === modId);
    const hasCuratedDialog = (pack.dialogs || []).some((d) => d.module_id === modId);
    const grammar = (pack.grammar || []).filter((g) => g.module_id === modId).length;
    return {
      cards,
      curatedQuizzes: curatedQz,
      readyQuizzes: Math.max(curatedQz, cards > 0 ? 6 : 0),
      hasCuratedReading,
      hasReading: hasCuratedReading || cards > 0,
      hasCuratedDialog,
      grammar
    };
  }

  function getLessonCardBatch(pack, modId, batchSize, batchIndex, isMasteredFn) {
    const size = Math.max(4, Number(batchSize) || 12);
    const all = (pack && Array.isArray(pack.flashcards))
      ? pack.flashcards.filter((c) => c.module_id === modId)
      : [];
    const checkMastered = typeof isMasteredFn === 'function'
      ? isMasteredFn
      : (c) => Boolean(c && c.srs && (c.srs.repetitions || 0) >= 2 && (c.srs.interval_days || 0) >= 6);

    const unmastered = [];
    const mastered = [];
    all.forEach((c) => {
      if (checkMastered(c)) mastered.push(c);
      else unmastered.push(c);
    });

    const ordered = unmastered.concat(mastered);
    const totalCards = ordered.length;
    const totalBatches = Math.max(1, Math.ceil(totalCards / size));
    const idx = Math.max(0, Math.min(Number(batchIndex) || 0, totalBatches - 1));
    const start = idx * size;
    const batchCards = ordered.slice(start, start + size);

    return {
      batchCards,
      totalCards,
      masteredCount: mastered.length,
      batchIndex: idx,
      totalBatches,
      hasMore: idx + 1 < totalBatches
    };
  }

  // ============================================================================
  // COURSE METHODOLOGY ENGINE (Silabus Pertemuan + 6-Tahap Deep Learning Class)
  // ============================================================================

  function normalizeCategoryLabel(rawCat) {
    const c = String(rawCat || '').trim().toLowerCase();
    if (!c) return 'Kosakata Inti';
    if (/verb|kerja|aksi|tindakan|phrasal/.test(c)) return 'Kata Kerja & Aksi';
    if (/noun|benda|orang|tempat|waktu|angka/.test(c)) return 'Kata Benda & Konsep';
    if (/adj|adv|sifat|keterangan|modifier/.test(c)) return 'Kata Sifat & Keterangan';
    if (/greet|sapa|phrase|frasa|expr|ungkapan|idiom|dialog|travel|cafe|kafe|sop/.test(c)) return 'Frasa & Ungkapan Praktis';
    if (/gram|partik|konjung|prep|tense/.test(c)) return 'Penghubung & Struktur';
    if (/acad|work|kerja|bisnis|ielts|formal|media|argum/.test(c)) return 'Kosakata Kerja & Akademik';
    return rawCat.charAt(0).toUpperCase() + rawCat.slice(1);
  }

  function tokenizeSentenceForBuilder(sentence, targetWord) {
    const raw = String(sentence || '').trim();
    if (!raw) return [];
    // Space-separated languages (EN, DE, ES, FR, NL, RU, AR, KO)
    if (/\s+/.test(raw)) {
      const parts = raw.split(/\s+/).filter(Boolean);
      if (parts.length >= 3 && parts.length <= 12) return parts;
      if (parts.length > 12) {
        // Group adjacent short words into 6-8 natural chunks
        const chunks = [];
        for (let i = 0; i < parts.length; i += 2) {
          chunks.push(parts.slice(i, i + 2).join(' '));
        }
        return chunks;
      }
      return parts;
    }
    // Non-space languages (JA, ZH, TH): split around targetWord and punctuation/chunks
    const cleanTarget = String(targetWord || '').trim();
    if (cleanTarget && raw.includes(cleanTarget) && raw.length > cleanTarget.length + 1) {
      const idx = raw.indexOf(cleanTarget);
      const before = raw.slice(0, idx);
      const after = raw.slice(idx + cleanTarget.length);
      const pieces = [];
      const chunkStr = (s) => {
        const out = [];
        for (let i = 0; i < s.length; i += 3) out.push(s.slice(i, i + 3));
        return out;
      };
      if (before) pieces.push(...chunkStr(before));
      pieces.push(cleanTarget);
      if (after) pieces.push(...chunkStr(after));
      if (pieces.length >= 3) return pieces;
    }
    const step = Math.max(2, Math.ceil(raw.length / 5));
    const fallback = [];
    for (let i = 0; i < raw.length; i += step) {
      fallback.push(raw.slice(i, i + step));
    }
    return fallback;
  }

  function buildLevelSyllabus(pack, modId, targetSize) {
    if (!pack || !Array.isArray(pack.modules)) return [];
    const mod = pack.modules.find((m) => m.id === modId);
    if (!mod) return [];

    const ideal = Math.max(15, Math.min(25, Number(targetSize) || 22));
    const maxSize = 25;
    const allCards = (pack.flashcards || []).filter((c) => c.module_id === mod.id);
    const allGrammar = (pack.grammar || []).filter((g) => g.module_id === mod.id);
    const allDialogs = (pack.dialogs || []).filter((d) => d.module_id === mod.id);
    const allReadings = (pack.readings || []).filter((r) => r.module_id === mod.id);
    const allQuizzes = (pack.quizzes || []).filter((q) => q.module_id === mod.id);

    if (allCards.length === 0) {
      return [{
        id: `${mod.id}::u1`,
        moduleId: mod.id,
        unitIndex: 0,
        unitNumber: 1,
        totalUnits: 1,
        level: mod.level,
        title: cleanModuleTitle(mod),
        topicLabel: cleanModuleTitle(mod),
        canDo: Array.isArray(mod.objectives) && mod.objectives.length ? mod.objectives.slice(0, 3) : [`Memahami fondasi level ${mod.level}`],
        estimatedMinutes: 15,
        cards: [],
        grammar: allGrammar,
        dialogs: allDialogs,
        readings: allReadings,
        quizzes: allQuizzes
      }];
    }

    // Group cards by topic while preserving original order
    const topicBuckets = [];
    const bucketByTopic = new Map();
    allCards.forEach((c) => {
      const t = String(c.topic || '').trim() || cleanModuleTitle(mod);
      if (!bucketByTopic.has(t)) {
        const b = { topic: t, cards: [] };
        bucketByTopic.set(t, b);
        topicBuckets.push(b);
      }
      bucketByTopic.get(t).cards.push(c);
    });

    // Pack topic buckets into dense 20-25 card units without creating tiny orphan units
    const rawUnits = [];
    let cur = null;

    const pushCur = () => {
      if (cur && cur.cards.length > 0) {
        rawUnits.push(cur);
        cur = null;
      }
    };

    topicBuckets.forEach((b) => {
      if (cur && cur.cards.length >= 10 && b.cards.length >= 15 && cur.cards.length + b.cards.length > maxSize) {
        pushCur();
      }
      let idx = 0;
      while (idx < b.cards.length) {
        if (!cur) cur = { topics: [], cards: [] };
        const remaining = b.cards.length - idx;
        if (cur.cards.length >= ideal || (cur.cards.length >= 15 && cur.cards.length + remaining > maxSize)) {
          pushCur();
          cur = { topics: [], cards: [] };
        }
        const cap = cur.cards.length === 0 ? ideal : Math.max(1, maxSize - cur.cards.length);
        const take = Math.min(remaining, cap);
        const slice = b.cards.slice(idx, idx + take);
        if (!cur.topics.includes(b.topic)) cur.topics.push(b.topic);
        cur.cards.push(...slice);
        idx += slice.length;
      }
    });
    pushCur();

    // Merge tiny trailing unit (< 10 cards) into previous unit if total stays <= 26
    if (rawUnits.length > 1) {
      const last = rawUnits[rawUnits.length - 1];
      const prev = rawUnits[rawUnits.length - 2];
      if (last.cards.length < 10 && prev.cards.length + last.cards.length <= 26) {
        last.topics.forEach((t) => {
          if (!prev.topics.includes(t)) prev.topics.push(t);
        });
        prev.cards.push(...last.cards);
        rawUnits.pop();
      }
    }

    function extractSubTopic(card) {
      const mn = String((card && card.mnemonic) || '').trim().replace(/\.+$/, '');
      const m = mn.match(/^(?:Kelompok|Topik):\s*(.+?)(?:\s*\([^)]+\))?$/i);
      if (m && m[1]) {
        const cleaned = m[1].replace(/^"+|"+$/g, '').replace(/\.+$/, '').trim();
        if (cleaned && !/^kosakata inti$/i.test(cleaned)) return cleaned;
      }
      return '';
    }

    function cleanHumanTopic(raw, lvl) {
      let t = String(raw || '').replace(/^"+|"+$/g, '').replace(/\.+$/, '').trim();
      if (!t) return '';
      if (/^NGSL\s*1\.2/i.test(t)) {
        const map = {
          A1: 'Kosakata Frekuensi Tinggi: Fondasi',
          A2: 'Kosakata Frekuensi Tinggi: Aktivitas',
          B1: 'Kosakata Frekuensi Tinggi: Opini & Kerja',
          B2: 'Kosakata Frekuensi Tinggi: Profesional'
        };
        return map[lvl] || `Kosakata Frekuensi Tinggi ${lvl}`;
      }
      t = t.replace(/^Kosakata Inti\s+[A-Z0-9]+\s*[:·\-]\s*/i, '').trim();
      t = t.replace(/^[A-Z0-9]+\s*[:·\-]\s*/i, '').trim();
      t = t.replace(/\s*\(\d+\s*kata\)\s*$/i, '').trim();
      t = t.replace(/\s*\([A-Z0-9\-–]+\)\s*\.?$/i, '').trim();
      return t || String(raw || '').trim();
    }

    function pickKeywordAnchor(cards) {
      const picks = [];
      const seen = new Set();
      for (let i = 0; i < cards.length && picks.length < 2; i++) {
        const raw = String(cards[i].meaning_id || '').split(/[\/;,()]/)[0].trim();
        if (!raw || raw.length < 3 || raw.length > 22) continue;
        const word = raw.charAt(0).toUpperCase() + raw.slice(1);
        const key = word.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          picks.push(word);
        }
      }
      return picks;
    }

    function deriveSmartUnitTitle(unitCards, fallbackTopics, lvl, usedTitles, fallbackModTitle) {
      const subCounts = new Map();
      unitCards.forEach((c) => {
        const st = extractSubTopic(c);
        if (st) subCounts.set(st, (subCounts.get(st) || 0) + 1);
      });
      const rankedSubs = Array.from(subCounts.entries()).sort((a, b) => b[1] - a[1]);

      let baseTitle = '';
      if (rankedSubs.length >= 2 && rankedSubs[0][1] < unitCards.length * 0.65 && rankedSubs[1][1] >= 4) {
        const s1 = cleanHumanTopic(rankedSubs[0][0], lvl);
        const s2 = cleanHumanTopic(rankedSubs[1][0], lvl);
        const sep = (s1.includes('&') || s2.includes('&')) ? ' · ' : ' & ';
        const combined = `${s1}${sep}${s2}`;
        baseTitle = combined.length <= 50 ? combined : s1;
      } else if (rankedSubs.length >= 1) {
        baseTitle = cleanHumanTopic(rankedSubs[0][0], lvl);
      } else {
        baseTitle = cleanHumanTopic((fallbackTopics && fallbackTopics[0]) || fallbackModTitle, lvl);
      }

      if (!baseTitle) baseTitle = fallbackModTitle || `Materi ${lvl}`;

      let candidate = baseTitle;
      if (usedTitles.has(candidate.toLowerCase())) {
        const anchors = pickKeywordAnchor(unitCards);
        if (anchors.length >= 2) {
          candidate = `${baseTitle}: ${anchors[0]} & ${anchors[1]}`;
        } else if (anchors.length === 1) {
          candidate = `${baseTitle}: ${anchors[0]}`;
        }
      }
      let suffix = 2;
      while (usedTitles.has(candidate.toLowerCase())) {
        const extra = pickKeywordAnchor(unitCards.slice(suffix * 3));
        candidate = extra.length ? `${baseTitle}: ${extra[0]}` : `${baseTitle} (Fokus ${suffix})`;
        suffix++;
      }
      usedTitles.add(candidate.toLowerCase());
      return candidate;
    }

    const totalUnits = rawUnits.length;
    const usedTitles = new Set();
    const assignedGrammarIds = new Set();
    const assignedDialogIds = new Set();
    const assignedReadingIds = new Set();

    // Assign each curated grammar / dialog / reading at most ONCE to its best-matching unit (no 7x recycling)
    const claimUnique = (arr, uTopics, usedSet, unitIdx) => {
      if (!arr.length) return [];
      const matched = arr.filter((item) => !usedSet.has(item.id) && item.topic && uTopics.includes(item.topic));
      if (matched.length) {
        const chosen = matched[0];
        usedSet.add(chosen.id);
        return [chosen];
      }
      const nextUnclaimed = arr.find((item) => !usedSet.has(item.id));
      if (nextUnclaimed && unitIdx < arr.length) {
        usedSet.add(nextUnclaimed.id);
        return [nextUnclaimed];
      }
      return [];
    };

    return rawUnits.map((u, idx) => {
      const unitTitle = totalUnits === 1
        ? cleanHumanTopic(cleanModuleTitle(mod), mod.level)
        : deriveSmartUnitTitle(u.cards, u.topics, mod.level, usedTitles, cleanModuleTitle(mod));

      const unitGrammar = claimUnique(allGrammar, u.topics, assignedGrammarIds, idx);
      const unitDialogs = claimUnique(allDialogs, u.topics, assignedDialogIds, idx);
      const unitReadings = claimUnique(allReadings, u.topics, assignedReadingIds, idx);
      const unitQuizzes = allQuizzes.filter((_, qIdx) => qIdx % totalUnits === idx);

      const sampleWords = u.cards.slice(0, 3).map((c) => c.front).filter(Boolean);
      const canDo = [];
      if (unitGrammar.length) {
        canDo.push(`Membedah pola ${unitGrammar[0].pattern} (${unitGrammar[0].meaning_id})`);
      } else {
        canDo.push(`Menganalisis struktur kalimat nyata dan kolokasi pada topik "${unitTitle}"`);
      }
      canDo.push(`Menguasai ${u.cards.length} kosakata inti${sampleWords.length ? ` (seperti ${sampleWords.join(', ')})` : ''} beserta pelafalan dan konteksnya`);
      canDo.push(`Memproduksi kalimat aktif lewat Susun Kalimat & Ketik Rumpang hingga lulus >= 75%`);

      return {
        id: `${mod.id}::u${idx + 1}`,
        moduleId: mod.id,
        unitIndex: idx,
        unitNumber: idx + 1,
        totalUnits,
        level: mod.level,
        title: unitTitle,
        topicLabel: u.topics.map((t) => cleanHumanTopic(t, mod.level)).join(' · '),
        canDo,
        estimatedMinutes: Math.max(15, Math.min(25, Math.round(u.cards.length * 0.85 + 6))),
        cards: u.cards,
        grammar: unitGrammar,
        dialogs: unitDialogs,
        readings: unitReadings,
        quizzes: unitQuizzes
      };
    });
  }

  function buildGrammarDeepDive(pack, lesson) {
    if (!pack || !lesson) return { cards: [], conceptChecks: [] };
    const rng = makeRng(`${pack.language && pack.language.code}|${lesson.id}|deep-gr`);
    const cards = lesson.cards || [];
    const exCards = cards.filter((c) => c.example_native && c.example_id);
    const anyExCards = exCards.length ? exCards : cards.filter((c) => c.example_native);

    const sections = [];
    (lesson.grammar || []).forEach((g, idx) => {
      const sampleEx = anyExCards.slice(idx * 2, idx * 2 + 3);
      sections.push({
        pattern: g.pattern || `Pola Inti ${lesson.level}`,
        meaning_id: g.meaning_id || `Struktur kalimat level ${lesson.level}`,
        formula: g.formula || '',
        explanation_id: g.explanation_id || g.common_mistakes_id || `Pelajari bagaimana pola ini membentuk kalimat natural di level ${lesson.level}.`,
        common_mistakes_id: g.common_mistakes_id || '',
        examples: sampleEx.map((c) => ({
          native: c.example_native,
          romaji: c.example_romaji || c.romaji || '',
          id: c.example_id || `${c.front} = ${c.meaning_id}`,
          focus: c.front
        }))
      });
    });

    if (sections.length === 0) {
      const focusSamples = anyExCards.slice(0, 3);
      const keyPreview = cards.slice(0, 4).map((c) => `${c.front} (${c.meaning_id})`).join(' · ');
      const realNotes = cards
        .filter((c) => c.mnemonic && !/^(?:Kelompok|Topik):/i.test(c.mnemonic))
        .slice(0, 2);
      sections.push({
        pattern: `Pola Kalimat & Kolokasi: ${lesson.title}`,
        meaning_id: `Penerapan langsung ${cards.length} kosakata level ${lesson.level} dalam kalimat natural`,
        formula: keyPreview || `Fokus Level ${lesson.level}`,
        explanation_id: `Perhatikan posisi kata kunci di dalam 3 kalimat autentik di bawah ini. Dengarkan intonasinya sebelum melatih pengucapan dan susun kalimat aktif.`,
        common_mistakes_id: realNotes.length
          ? realNotes.map((c) => `${c.front}: ${c.mnemonic}`).join(' ')
          : `Fokus pada konteks pemakaian kata di kalimat utuh, bukan menerjemahkan kata per kata secara kaku.`,
        examples: focusSamples.map((c) => ({
          native: c.example_native,
          romaji: c.example_romaji || c.romaji || '',
          id: c.example_id || `Kata kunci: ${c.front} (${c.meaning_id})`,
          focus: c.front
        }))
      });
    }

    // Build 2 Concept Check questions
    const distractorPool = getDistractorPool(pack, { id: lesson.moduleId, level: lesson.level });
    const conceptChecks = [];

    if (sections[0] && sections[0].meaning_id && lesson.grammar && lesson.grammar.length) {
      const g = lesson.grammar[0];
      const otherMeanings = (pack.grammar || [])
        .filter((og) => og.id !== g.id && og.meaning_id)
        .map((og) => og.meaning_id);
      const fallbackMeanings = [
        'Menyatakan angka dan urutan benda',
        'Membuat kalimat pasif formal akademis',
        'Menanyakan alamat dan arah jalan',
        'Menyatakan larangan keras dalam situasi resmi'
      ];
      const dist = pickDistractors(g.meaning_id, otherMeanings.concat(fallbackMeanings), 3, rng);
      if (dist.length >= 2) {
        conceptChecks.push({
          id: `cc-gr-${lesson.id}-1`,
          prompt: `Apa fungsi utama dari pola "${g.pattern}" yang baru kita bedah?`,
          options: shuffle([g.meaning_id, ...dist], rng),
          answer: g.meaning_id,
          explanation: `${g.pattern} digunakan untuk ${g.meaning_id}. ${g.formula ? `Rumus: ${g.formula}.` : ''}`
        });
      }
    }

    const checkCards = shuffle(anyExCards.length ? anyExCards : cards, rng);
    for (let i = 0; i < checkCards.length && conceptChecks.length < 2; i++) {
      const q = buildClozeQuestion(checkCards[i], distractorPool, rng, `cc-${lesson.id}`)
        || buildMeaningMc(checkCards[i], distractorPool, rng, `cc-${lesson.id}`);
      if (q) {
        conceptChecks.push({
          id: q.id,
          prompt: q.prompt,
          options: q.options,
          answer: q.answer,
          explanation: q.explanation_id
        });
      }
    }

    return { sections, conceptChecks };
  }

  function buildCategorizedVocab(lesson) {
    const cards = (lesson && lesson.cards) || [];
    const subMap = new Map();
    let hasSubTopics = false;
    cards.forEach((c) => {
      const mn = String((c && c.mnemonic) || '').trim();
      const m = mn.match(/^(?:Kelompok|Topik):\s*(.+?)(?:\s*\([^)]+\))?$/i);
      const sub = m && m[1] ? m[1].replace(/^"+|"+$/g, '').trim() : '';
      if (sub) hasSubTopics = true;
      const label = sub || normalizeCategoryLabel(c.category);
      if (!subMap.has(label)) subMap.set(label, []);
      subMap.get(label).push(c);
    });
    if (hasSubTopics && subMap.size >= 2) {
      return Array.from(subMap.entries()).map(([label, items]) => ({ label, items }));
    }
    const groupsMap = new Map();
    cards.forEach((c) => {
      const label = normalizeCategoryLabel(c.category);
      if (!groupsMap.has(label)) groupsMap.set(label, []);
      groupsMap.get(label).push(c);
    });
    return Array.from(groupsMap.entries()).map(([label, items]) => ({ label, items }));
  }

  function buildListeningAndRecallSet(pack, lesson) {
    const cards = (lesson && lesson.cards) || [];
    const rng = makeRng(`${pack && pack.language && pack.language.code}|${lesson && lesson.id}|listen`);
    const distractorPool = getDistractorPool(pack, { id: lesson && lesson.moduleId, level: lesson && lesson.level });
    const picked = shuffle(cards, rng).slice(0, Math.min(4, cards.length));

    const listening = [];
    picked.forEach((c, idx) => {
      const dist = pickDistractors(c.meaning_id, distractorPool.map((d) => d.meaning_id), 3, rng);
      if (dist.length >= 2) {
        listening.push({
          id: `ls-${lesson.id}-${idx}`,
          speakText: c.front,
          exampleSpeak: c.example_native || '',
          nativeText: c.front,
          romaji: c.romaji || '',
          options: shuffle([c.meaning_id, ...dist], rng),
          answer: c.meaning_id,
          explanation: `Audio mengucapkan "${c.front}"${c.romaji && c.romaji !== c.front ? ` (${c.romaji})` : ''} yang berarti "${c.meaning_id}".`
        });
      }
    });

    return {
      listening,
      recallQueueIds: cards.map((c) => c.id)
    };
  }

  function buildContextComprehension(pack, lesson) {
    if (!pack || !lesson) return { title: '', isDialog: false, lines: [], questions: [] };
    const rng = makeRng(`${pack.language && pack.language.code}|${lesson.id}|ctx`);
    const distractorPool = getDistractorPool(pack, { id: lesson.moduleId, level: lesson.level });
    const dlg = (lesson.dialogs && lesson.dialogs[0]) || null;
    const rd = (lesson.readings && lesson.readings[0]) || null;

    let title = `Konteks Kalimat: ${lesson.title}`;
    let isDialog = false;
    let lines = [];

    if (dlg && Array.isArray(dlg.lines) && dlg.lines.length) {
      title = dlg.title || title;
      isDialog = true;
      lines = dlg.lines.map((ln) => ({
        speaker: (dlg.roles && dlg.roles[ln.role]) || ln.role,
        native: ln.native,
        romaji: ln.romaji || '',
        trans: ln.translation_id || ''
      }));
    } else if (rd && Array.isArray(rd.sentences) && rd.sentences.length) {
      title = rd.title || title;
      lines = rd.sentences.map((s) => ({
        speaker: '',
        native: s.native,
        romaji: s.romaji || '',
        trans: s.translation_id || ''
      }));
    } else {
      const withEx = (lesson.cards || []).filter((c) => c.example_native).slice(0, 6);
      const src = withEx.length ? withEx : (lesson.cards || []).slice(0, 6);
      lines = src.map((c) => ({
        speaker: '',
        native: c.example_native || c.front,
        romaji: c.example_romaji || c.romaji || '',
        trans: c.example_id || c.meaning_id || ''
      }));
    }

    // Build 3 comprehension questions
    const questions = [];
    if (rd && rd.comprehension_check && Array.isArray(rd.comprehension_check.options)) {
      const cc = rd.comprehension_check;
      questions.push({
        id: `ctx-q-${lesson.id}-rd`,
        prompt: cc.question,
        options: cc.options,
        answer: cc.options[cc.answer_index] || cc.options[0],
        explanation: cc.explanation_id || 'Sesuai isi bacaan di atas.'
      });
    }

    const candidates = shuffle((lesson.cards || []).filter((c) => c.example_native), rng)
      .concat(shuffle((lesson.cards || []).filter((c) => !c.example_native), rng));

    for (let i = 0; i < candidates.length && questions.length < 3; i++) {
      const c = candidates[i];
      const q = (i % 2 === 0 ? buildClozeQuestion(c, distractorPool, rng, `ctx-${lesson.id}`) : null)
        || buildMeaningMc(c, distractorPool, rng, `ctx-${lesson.id}`);
      if (q && !questions.some((x) => x.prompt === q.prompt)) {
        questions.push({
          id: q.id,
          prompt: q.prompt,
          options: q.options,
          answer: q.answer,
          explanation: q.explanation_id
        });
      }
    }

    return { title, isDialog, lines, questions };
  }

  function buildProductionExercises(pack, lesson) {
    if (!pack || !lesson) return [];
    const rng = makeRng(`${pack.language && pack.language.code}|${lesson.id}|prod`);
    const cards = lesson.cards || [];
    const withFullEx = shuffle(cards.filter((c) => c.example_native && c.example_id), rng);
    const withNativeOnly = shuffle(cards.filter((c) => c.example_native && !c.example_id), rng);
    const withEx = withFullEx.concat(withNativeOnly);
    const items = [];

    // 1. Up to 4 Sentence Builder (Word Order) tasks
    for (let i = 0; i < withEx.length && items.length < 4; i++) {
      const c = withEx[i];
      const tokens = tokenizeSentenceForBuilder(c.example_native, c.front);
      if (tokens.length < 3) continue;
      let scrambled = shuffle(tokens, rng);
      if (scrambled.join('|') === tokens.join('|') && tokens.length > 1) {
        scrambled = tokens.slice(1).concat(tokens[0]);
      }
      const guideText = c.example_id || `Susun kalimat memakai "${c.front}" (${c.meaning_id})`;
      items.push({
        id: `prod-bld-${lesson.id}-${c.id}`,
        kind: 'builder',
        prompt: `Susun potongan berikut menjadi kalimat yang benar:`,
        translation_id: guideText,
        speakText: c.example_native,
        correctTokens: tokens,
        scrambledTokens: scrambled,
        answerText: c.example_native,
        explanation: `Kalimat lengkap: "${c.example_native}"${c.example_id ? ` (${c.example_id})` : ` · Kata kunci: ${c.front} = ${c.meaning_id}`}.`
      });
    }

    // 2. Up to 4 Cloze Typing tasks (user actively types the target word)
    const usedIds = new Set(items.map((x) => x.id));
    const typingPool = shuffle(cards, rng);
    let typingCount = 0;
    for (let i = 0; i < typingPool.length && typingCount < 4; i++) {
      const c = typingPool[i];
      const cleanFront = String(c.front || '').replace(/[?!.,。？！…]+$/g, '').trim();
      if (!cleanFront || cleanFront.length < 2) continue;
      const ex = String(c.example_native || '').trim();
      const rx = new RegExp(escapeRegex(cleanFront), 'i');
      const hasBlank = ex && ex.length > cleanFront.length && rx.test(ex);
      const blanked = hasBlank ? ex.replace(rx, '_____') : '';
      const id = `prod-typ-${lesson.id}-${c.id}`;
      if (usedIds.has(id)) continue;
      usedIds.add(id);
      typingCount++;
      items.push({
        id,
        kind: 'typing',
        prompt: hasBlank
          ? `Ketik kata yang hilang untuk melengkapi kalimat:`
          : `Ketik kosakata ${pack.language && pack.language.name_id ? pack.language.name_id : 'target'} untuk arti berikut:`,
        sentenceBlank: blanked,
        translation_id: hasBlank ? (c.example_id || c.meaning_id) : c.meaning_id,
        hintMeaning: c.meaning_id,
        romajiHint: c.romaji && c.romaji !== c.front ? c.romaji : '',
        speakText: hasBlank ? ex : c.front,
        answer: cleanFront,
        acceptedAnswers: uniqueStrings([cleanFront, c.front, c.romaji || ''].filter(Boolean)),
        explanation: `Jawaban tepat: "${cleanFront}" (${c.meaning_id}).${ex ? ` Kalimat: ${ex}` : ''}`
      });
    }

    return items;
  }

  function buildLessonMasteryExam(pack, lesson, count) {
    if (!pack || !lesson) return [];
    const target = Math.max(8, Math.min(12, Number(count) || 10));
    const rng = makeRng(`${pack.language && pack.language.code}|${lesson.id}|exam`);
    const langName = (pack.language && pack.language.name_id) || 'asing';
    const cards = lesson.cards || [];
    const distractorPool = getDistractorPool(pack, { id: lesson.moduleId, level: lesson.level });
    const out = [];
    const seen = new Set();

    const pushQ = (q) => {
      if (!q || !Array.isArray(q.options) || q.options.length < 2 || !q.answer) return false;
      const key = String(q.prompt || '').trim().toLowerCase() + '|' + String(q.answer).toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      out.push(q);
      return true;
    };

    const ordered = shuffle(cards, rng);

    // 1. Up to 2 Listening questions
    for (let i = 0; i < ordered.length && out.length < 2; i++) {
      const c = ordered[i];
      const dist = pickDistractors(c.meaning_id, distractorPool.map((d) => d.meaning_id), 3, rng);
      if (dist.length >= 2) {
        pushQ({
          id: `ex-ls-${lesson.id}-${c.id}`,
          kind: 'listening',
          speakText: c.front,
          prompt: 'Dengarkan audio berikut, lalu pilih arti yang paling tepat:',
          options: shuffle([c.meaning_id, ...dist], rng),
          answer: c.meaning_id,
          explanation: `Audio mengucapkan "${c.front}" yang berarti "${c.meaning_id}".`
        });
      }
    }

    // 2. Up to 3 Cloze context questions
    let clozeN = 0;
    for (let i = 0; i < ordered.length && out.length < target && clozeN < 3; i++) {
      const q = buildClozeQuestion(ordered[i], distractorPool, rng, `ex-clz-${lesson.id}`);
      if (q && pushQ({ ...q, kind: 'cloze', explanation: q.explanation_id })) clozeN++;
    }

    // 3. Curated MC quizzes from lesson
    const curatedMc = (lesson.quizzes || []).filter((q) => Array.isArray(q.options) && q.options.length >= 2 && (q.answer || typeof q.answer_index === 'number'));
    for (let i = 0; i < curatedMc.length && out.length < target; i++) {
      const q = curatedMc[i];
      const ans = q.answer != null ? q.answer : q.options[q.answer_index];
      pushQ({
        id: `ex-cur-${q.id || i}`,
        kind: 'mc',
        prompt: q.prompt,
        options: q.options,
        answer: ans,
        explanation: q.explanation_id || `Jawaban benar: ${ans}.`
      });
    }

    // 4. Reverse MC (Indonesian -> Target language)
    let revN = 0;
    for (let i = 0; i < ordered.length && out.length < target && revN < 3; i++) {
      const q = buildReverseMc(ordered[i], distractorPool, langName, rng, `ex-rev-${lesson.id}`);
      if (q && pushQ({ ...q, kind: 'reverse', explanation: q.explanation_id })) revN++;
    }

    // 5. Meaning MC from remaining lesson cards
    for (let i = 0; i < ordered.length && out.length < target; i++) {
      const q = buildMeaningMc(ordered[i], distractorPool, rng, `ex-mc-${lesson.id}`);
      if (q) pushQ({ ...q, kind: 'mc', explanation: q.explanation_id });
    }

    // 6. Pad from pack if small level (< 8 cards)
    if (out.length < target) {
      const pad = shuffle(distractorPool, rng);
      for (let i = 0; i < pad.length && out.length < target; i++) {
        const q = buildMeaningMc(pad[i], distractorPool, rng, `ex-pad-${lesson.id}`);
        if (q) pushQ({ ...q, kind: 'mc', explanation: q.explanation_id });
      }
    }

    return out.slice(0, target);
  }

  // ==========================================================================
  // DIALOG ROLE-PLAY 2.0 (20+ SKENARIO PER LEVEL) & SUSUN KALIMAT STUDIO (v28)
  // ==========================================================================
  const ROLEPLAY_TIER_TEMPLATES = {
    basic: [
      { title: 'Sapaan & Perkenalan Baru', roleA: 'Rekan Baru', roleB: 'Kamu', kw: ['sapa', 'nama', 'halo', 'selamat', 'kenal', 'pagi'] },
      { title: 'Pesan Kopi di Kafe', roleA: 'Barista', roleB: 'Pelanggan', kw: ['kopi', 'teh', 'minum', 'panas', 'dingin', 'gula'] },
      { title: 'Belanja di Minimarket', roleA: 'Kasir', roleB: 'Pembeli', kw: ['beli', 'harga', 'uang', 'bayar', 'toko', 'tas'] },
      { title: 'Menanyakan Arah ke Stasiun', roleA: 'Warga Lokal', roleB: 'Pelancong', kw: ['jalan', 'stasiun', 'kiri', 'kanan', 'dekat', 'jauh'] },
      { title: 'Memesan Makanan di Restoran', roleA: 'Pelayan', roleB: 'Tamu', kw: ['makan', 'menu', 'nasi', 'air', 'enak', 'pesan'] },
      { title: 'Memperkenalkan Keluarga', roleA: 'Teman', roleB: 'Kamu', kw: ['ibu', 'ayah', 'keluarga', 'anak', 'adik', 'kakak'] },
      { title: 'Menanyakan Jam & Jadwal', roleA: 'Teman', roleB: 'Kamu', kw: ['jam', 'waktu', 'hari', 'besok', 'pagi', 'malam'] },
      { title: 'Check-in Hotel Sederhana', roleA: 'Resepsionis', roleB: 'Tamu', kw: ['hotel', 'kamar', 'kunci', 'malam', 'nama', 'paspor'] },
      { title: 'Beli Tiket Transportasi', roleA: 'Petugas', roleB: 'Penumpang', kw: ['tiket', 'kereta', 'bus', 'bandara', 'pergi', 'pulang'] },
      { title: 'Cuaca & Rencana Hari Ini', roleA: 'Tetangga', roleB: 'Kamu', kw: ['cuaca', 'hujan', 'panas', 'dingin', 'cerah', 'hari'] },
      { title: 'Membeli Buah di Pasar', roleA: 'Penjual', roleB: 'Pembeli', kw: ['buah', 'apel', 'sayur', 'segar', 'manis', 'berapa'] },
      { title: 'Meminta Tolong dengan Sopan', roleA: 'Rekan', roleB: 'Kamu', kw: ['tolong', 'bantu', 'maaf', 'terima', 'bisa', 'mohon'] },
      { title: 'Bertukar Nomor & Kontak', roleA: 'Kenalan', roleB: 'Kamu', kw: ['nomor', 'telepon', 'pesan', 'kirim', 'kontak', 'email'] },
      { title: 'Di Apotek Membeli Obat Dasar', roleA: 'Apoteker', roleB: 'Pembeli', kw: ['obat', 'sakit', 'kepala', 'minum', 'sehat', 'dokter'] },
      { title: 'Menyambut Tamu di Rumah', roleA: 'Tuan Rumah', roleB: 'Tamu', kw: ['rumah', 'duduk', 'masuk', 'minum', 'selamat', 'datang'] },
      { title: 'Cerita Hobi Akhir Pekan', roleA: 'Teman', roleB: 'Kamu', kw: ['hobi', 'musik', 'film', 'baca', 'buku', 'suka'] },
      { title: 'Berkenalan di Ruang Kelas', roleA: 'Guru', roleB: 'Murid', kw: ['belajar', 'kelas', 'bahasa', 'buku', 'tulis', 'baca'] },
      { title: 'Mengucapkan Terima Kasih & Maaf', roleA: 'Teman', roleB: 'Kamu', kw: ['maaf', 'terima', 'kasih', 'salah', 'baik', 'sama'] },
      { title: 'Memilih Warna & Ukuran Baju', roleA: 'Penjaga Toko', roleB: 'Pembeli', kw: ['baju', 'warna', 'besar', 'kecil', 'coba', 'baru'] },
      { title: 'Janji Bertemu dengan Teman', roleA: 'Teman', roleB: 'Kamu', kw: ['temu', 'tempat', 'jam', 'tunggu', 'nanti', 'siap'] }
    ],
    elementary: [
      { title: 'Wawancara Kerja Ringan', roleA: 'HRD', roleB: 'Pelamar', kw: ['kerja', 'pengalaman', 'kantor', 'tim', 'tugas', 'waktu'] },
      { title: 'Konsultasi Dokter Umum', roleA: 'Dokter', roleB: 'Pasien', kw: ['sakit', 'demam', 'obat', 'istirahat', 'periksa', 'hari'] },
      { title: 'Komplain Pesanan di Restoran', roleA: 'Manajer', roleB: 'Pelanggan', kw: ['pesan', 'salah', 'ganti', 'dingin', 'maaf', 'meja'] },
      { title: 'Menyewa Apartemen Baru', roleA: 'Pemilik', roleB: 'Penyewa', kw: ['kamar', 'sewa', 'bulan', 'harga', 'dekat', 'fasilitas'] },
      { title: 'Merencanakan Liburan Bersama', roleA: 'Teman', roleB: 'Kamu', kw: ['libur', 'pantai', 'gunung', 'tiket', 'foto', 'hotel'] },
      { title: 'Membuka Rekening di Bank', roleA: 'Teller Bank', roleB: 'Nasabah', kw: ['bank', 'uang', 'kartu', 'akun', 'daftar', 'identitas'] },
      { title: 'Menawar Harga di Pasar Lokal', roleA: 'Pedagang', roleB: 'Pembeli', kw: ['murah', 'mahal', 'diskon', 'beli', 'dua', 'harga'] },
      { title: 'Rekomendasi Film & Buku', roleA: 'Teman', roleB: 'Kamu', kw: ['film', 'cerita', 'menarik', 'tonton', 'baca', 'akhir'] },
      { title: 'Mengatur Jadwal Rapat Tim', roleA: 'Koordinator', roleB: 'Kamu', kw: ['rapat', 'jadwal', 'hari', 'jam', 'siap', 'materi'] },
      { title: 'Pengembalian Barang di Toko', roleA: 'Staf CS', roleB: 'Pembeli', kw: ['rusak', 'struk', 'tukar', 'kembali', 'beli', 'uang'] },
      { title: 'Pindah Rumah & Konfirmasi Alamat', roleA: 'Kurir', roleB: 'Penerima', kw: ['alamat', 'kirim', 'paket', 'rumah', 'jalan', 'terima'] },
      { title: 'Mendaftar di Tempat Olahraga', roleA: 'Pelatih', roleB: 'Anggota', kw: ['olahraga', 'lari', 'sehat', 'latih', 'minggu', 'pagi'] },
      { title: 'Memesan Meja untuk Rombongan', roleA: 'Resepsionis', roleB: 'Pemesan', kw: ['meja', 'orang', 'malam', 'reservasi', 'nama', 'jam'] },
      { title: 'Ketinggalan Kereta & Jadwal Ulang', roleA: 'Petugas Loket', roleB: 'Penumpang', kw: ['kereta', 'terlambat', 'tiket', 'jadwal', 'berikut', 'jam'] },
      { title: 'Berbagi Resep Masakan Rumahan', roleA: 'Teman', roleB: 'Kamu', kw: ['masak', 'bahan', 'rasa', 'pedas', 'manis', 'dapur'] },
      { title: 'Meminjam Buku di Perpustakaan', roleA: 'Pustakawan', roleB: 'Pengunjung', kw: ['buku', 'pinjam', 'kartu', 'minggu', 'kembali', 'cari'] },
      { title: 'Mengundang Teman ke Acara', roleA: 'Teman', roleB: 'Kamu', kw: ['acara', 'datang', 'sabtu', 'makan', 'senang', 'undang'] },
      { title: 'Melaporkan Gangguan Internet', roleA: 'Teknisi', roleB: 'Pelanggan', kw: ['internet', 'sinyal', 'mati', 'perbaiki', 'koneksi', 'cepat'] },
      { title: 'Cerita Pengalaman Perjalanan', roleA: 'Teman', roleB: 'Kamu', kw: ['kota', 'indah', 'makan', 'jalan', 'pengalaman', 'kembali'] },
      { title: 'Diskusi Rutinitas Produktif', roleA: 'Rekan', roleB: 'Kamu', kw: ['bangun', 'kerja', 'belajar', 'istirahat', 'kebiasaan', 'fokus'] }
    ],
    intermediate: [
      { title: 'Presentasi Ide Proyek Baru', roleA: 'Atasan', roleB: 'Kamu', kw: ['proyek', 'ide', 'rencana', 'hasil', 'tim', 'target'] },
      { title: 'Negosiasi Tenggat Waktu', roleA: 'Klien', roleB: 'Kamu', kw: ['waktu', 'kualitas', 'selesai', 'jadwal', 'sepakat', 'kerja'] },
      { title: 'Diskusi Karier & Pengembangan', roleA: 'Mentor', roleB: 'Kamu', kw: ['karier', 'kemampuan', 'tujuan', 'belajar', 'peluang', 'masa'] },
      { title: 'Review Performa Kerja', roleA: 'Manajer', roleB: 'Karyawan', kw: ['kinerja', 'baik', 'tingkat', 'masukan', 'proyek', 'capai'] },
      { title: 'Debat Kerja Remote vs Kantor', roleA: 'Rekan Kerja', roleB: 'Kamu', kw: ['kantor', 'rumah', 'efektif', 'komunikasi', 'fleksibel', 'fokus'] },
      { title: 'Menyelesaikan Konflik Tim', roleA: 'Rekan Tim', roleB: 'Kamu', kw: ['masalah', 'solusi', 'dengar', 'pendapat', 'kerja', 'sama'] },
      { title: 'Diskusi Tren Teknologi & AI', roleA: 'Analis', roleB: 'Kamu', kw: ['teknologi', 'data', 'masa', 'depan', 'ubah', 'kerja'] },
      { title: 'Wawancara Seleksi Beasiswa', roleA: 'Pewawancara', roleB: 'Kandidat', kw: ['studi', 'riset', 'kontribusi', 'motivasi', 'rencana', 'bidang'] },
      { title: 'Merencanakan Anggaran Bisnis', roleA: 'Akuntan', roleB: 'Pemilik', kw: ['biaya', 'anggaran', 'untung', 'investasi', 'hemat', 'laporan'] },
      { title: 'Diskusi Gaya Hidup Sehat', roleA: 'Ahli Gizi', roleB: 'Klien', kw: ['sehat', 'tidur', 'makan', 'stres', 'energi', 'kebiasaan'] },
      { title: 'Mengkritisi Berita & Media Sosial', roleA: 'Jurnalis', roleB: 'Kamu', kw: ['berita', 'informasi', 'fakta', 'sumber', 'opini', 'baca'] },
      { title: 'Negosiasi Kontrak Freelance', roleA: 'Klien', roleB: 'Freelancer', kw: ['kontrak', 'harga', 'revisi', 'bayar', 'ruang', 'lingkup'] },
      { title: 'Pitching Produk ke Calon Klien', roleA: 'Calon Klien', roleB: 'Pendiri', kw: ['produk', 'manfaat', 'pengguna', 'solusi', 'pasar', 'uji'] },
      { title: 'Diskusi Pendidikan Modern', roleA: 'Dosen', roleB: 'Kamu', kw: ['belajar', 'sistem', 'sekolah', 'keterampilan', 'praktik', 'guru'] },
      { title: 'Mengatasi Kendala Pengiriman', roleA: 'Vendor', roleB: 'Manajer Ops', kw: ['kirim', 'stok', 'gudang', 'terlambat', 'solusi', 'pelanggan'] },
      { title: 'Konsultasi Keuangan Pribadi', roleA: 'Perencana', roleB: 'Klien', kw: ['tabung', 'investasi', 'risiko', 'tujuan', 'bulan', 'dana'] },
      { title: 'Diskusi Budaya & Tradisi Lokal', roleA: 'Tuan Rumah', roleB: 'Tamu', kw: ['budaya', 'tradisi', 'sejarah', 'festival', 'unik', 'hormat'] },
      { title: 'Kolaborasi Tim Lintas Negara', roleA: 'Partner', roleB: 'Kamu', kw: ['zona', 'waktu', 'bahasa', 'budaya', 'rapat', 'dokumen'] },
      { title: 'Evaluasi Kampanye Pemasaran', roleA: 'Direktur', roleB: 'Pemasar', kw: ['hasil', 'data', 'audiens', 'strategi', 'tingkat', 'biaya'] },
      { title: 'Menyusun Rencana 1 Tahun', roleA: 'Coach', roleB: 'Kamu', kw: ['target', 'prioritas', 'ukur', 'konsisten', 'evaluasi', 'tumbuh'] }
    ],
    advanced: [
      { title: 'Debat Kebijakan Publik Kota', roleA: 'Panelis', roleB: 'Kamu', kw: ['kebijakan', 'publik', 'dampak', 'masyarakat', 'anggaran', 'jangka'] },
      { title: 'Negosiasi Kemitraan Strategis', roleA: 'Direktur Mitra', roleB: 'Eksekutif', kw: ['mitra', 'strategi', 'nilai', 'risiko', 'kontrak', 'pasar'] },
      { title: 'Panel Diskusi Ekonomi Global', roleA: 'Moderator', roleB: 'Ekonom', kw: ['ekonomi', 'inflasi', 'pasar', 'global', 'pertumbuhan', 'kebijakan'] },
      { title: 'Manajemen Krisis Komunikasi', roleA: 'Juru Bicara', roleB: 'Konsultan', kw: ['krisis', 'transparan', 'publik', 'tanggung', 'jawab', 'langkah'] },
      { title: 'Sidang Proposal Riset Akademik', roleA: 'Penguji', roleB: 'Peneliti', kw: ['metode', 'data', 'hipotesis', 'validitas', 'temuan', 'analisis'] },
      { title: 'Analisis Etika Teknologi Modern', roleA: 'Etikawan', roleB: 'Insinyur', kw: ['etika', 'privasi', 'regulasi', 'inovasi', 'bias', 'dampak'] },
      { title: 'Diplomasi & Mediasi Konflik', roleA: 'Mediator', roleB: 'Delegasi', kw: ['sepakat', 'kepentingan', 'kompromi', 'stabilitas', 'dialog', 'hormat'] },
      { title: 'Wawancara Eksekutif Senior', roleA: 'Komisaris', roleB: 'Kandidat', kw: ['visi', 'kepemimpinan', 'transformasi', 'budaya', 'skala', 'hasil'] },
      { title: 'Diskusi Filsafat & Masyarakat', roleA: 'Filsuf', roleB: 'Kamu', kw: ['nilai', 'makna', 'kebebasan', 'tanggung', 'manusia', 'sosial'] },
      { title: 'Evaluasi Risiko Investasi', roleA: 'Investor', roleB: 'Analis', kw: ['risiko', 'imbal', 'proyeksi', 'modal', 'likuiditas', 'portofolio'] },
      { title: 'Strategi Transisi Energi Hijau', roleA: 'Peneliti', roleB: 'Pembuat Kebijakan', kw: ['iklim', 'energi', 'berkelanjutan', 'emisi', 'industri', 'biaya'] },
      { title: 'Bedah Buku & Kritik Sastra', roleA: 'Kritikus', roleB: 'Pembaca', kw: ['narasi', 'simbol', 'konteks', 'gaya', 'perspektif', 'karya'] },
      { title: 'Strategi Ekspansi Pasar Baru', roleA: 'VP Growth', roleB: 'Strategis', kw: ['ekspansi', 'kompetitor', 'regulasi', 'lokalisasi', 'pangsa', 'tim'] },
      { title: 'Diskusi Psikologi Organisasi', roleA: 'Psikolog', roleB: 'Pemimpin', kw: ['motivasi', 'kepercayaan', 'kelelahan', 'budaya', 'komunikasi', 'tim'] },
      { title: 'Reformasi Sistem Pendidikan', roleA: 'Rektor', roleB: 'Pengamat', kw: ['kurikulum', 'kritis', 'akses', 'kualitas', 'evaluasi', 'guru'] },
      { title: 'Tata Kelola Data & Privasi', roleA: 'DPO', roleB: 'Arsitek Sistem', kw: ['privasi', 'keamanan', 'kepatuhan', 'audit', 'akses', 'enkripsi'] },
      { title: 'Tanya Jawab Konferensi Utama', roleA: 'Audiens', roleB: 'Pembicara', kw: ['argumen', 'bukti', 'implikasi', 'tantangan', 'praktis', 'visi'] },
      { title: 'Analisis Tren Demografi', roleA: 'Demografer', roleB: 'Perencana', kw: ['populasi', 'usia', 'urbanisasi', 'tenaga', 'kerja', 'infrastruktur'] },
      { title: 'Inovasi Kesehatan Publik', roleA: 'Epidemiolog', roleB: 'Direktur', kw: ['pencegahan', 'akses', 'sistem', 'kesehatan', 'data', 'komunitas'] },
      { title: 'Debat Seni & Komersialisasi', roleA: 'Kurator', roleB: 'Seniman', kw: ['autentik', 'pasar', 'estetika', 'publik', 'kreativitas', 'nilai'] }
    ]
  };

  function getRoleplayTierForLevel(level) {
    const lv = String(level || '').toUpperCase();
    if (['A0', 'A1', 'N5', 'HSK1'].includes(lv)) return 'basic';
    if (['A2', 'N4', 'HSK2', 'HSK3'].includes(lv)) return 'elementary';
    if (['B1', 'B2', 'N3', 'N2', 'HSK4', 'HSK5'].includes(lv)) return 'intermediate';
    return 'advanced';
  }

  function buildRoleplayScenariosForLevel(pack, level, minCount) {
    const targetCount = Math.max(20, minCount || 20);
    if (!pack) return [];
    const langCode = (pack.language && pack.language.code) || 'en';
    const mods = Array.isArray(pack.modules) ? pack.modules : [];
    const levelModIds = new Set(mods.filter((m) => m.level === level).map((m) => m.id));

    // 1. Collect curated dialogs matching this level first
    const curated = (pack.dialogs || []).filter((d) => {
      if (d.level && d.level === level) return true;
      if (d.module_id && levelModIds.has(d.module_id)) return true;
      return false;
    }).map((d) => ({ ...d, level: d.level || level, isCurated: true }));

    // 2. Pool vocabulary cards for this level (prefer cards with full example_native + example_id)
    const allCards = Array.isArray(pack.flashcards) ? pack.flashcards : [];
    let levelCards = allCards.filter((c) => c.level === level || levelModIds.has(c.module_id));
    if (levelCards.length < 18) levelCards = allCards;

    const richCards = levelCards.filter((c) => c.example_native && String(c.example_native).trim().length > 2);
    const cardPool = richCards.length >= 12 ? richCards : levelCards;

    const tier = getRoleplayTierForLevel(level);
    const templates = ROLEPLAY_TIER_TEMPLATES[tier] || ROLEPLAY_TIER_TEMPLATES.basic;
    const out = curated.slice();

    for (let i = 0; i < templates.length && out.length < targetCount; i++) {
      const tpl = templates[i];
      const rng = makeRng(`${langCode}|${level}|rp-v28|${i}|${tpl.title}`);
      const kws = tpl.kw || [];

      // Score cards by keyword match + deterministic jitter so all 20 scenarios draw distinct clusters
      const scored = cardPool.map((c) => {
        const hay = `${c.meaning_id || ''} ${c.example_id || ''} ${c.topic || ''} ${c.mnemonic || ''}`.toLowerCase();
        let score = 0;
        for (let k = 0; k < kws.length; k++) {
          if (hay.includes(kws[k])) score += 3;
        }
        if (c.example_native && c.example_id) score += 2;
        score += rng() * 2.5;
        return { card: c, score };
      });
      scored.sort((a, b) => b.score - a.score);

      // Offset selection slightly per scenario index so even fallback cards rotate cleanly
      const picked = [];
      const seenFront = new Set();
      const offset = (i * 4) % Math.max(1, scored.length);
      for (let step = 0; step < scored.length && picked.length < 6; step++) {
        const c = scored[(offset + step) % scored.length].card;
        const key = String(c.front || '').toLowerCase();
        if (!key || seenFront.has(key)) continue;
        seenFront.add(key);
        picked.push(c);
      }

      if (picked.length < 2) continue;

      const lines = picked.map((c, idx) => {
        const role = idx % 2 === 0 ? 'A' : 'B';
        const nativeText = (c.example_native && String(c.example_native).trim()) ? c.example_native : c.front;
        const transText = (c.example_id && String(c.example_id).trim()) ? c.example_id : c.meaning_id;
        return {
          role,
          native: nativeText,
          romaji: c.romaji || '',
          translation_id: transText,
          notes: `Kosakata inti: ${c.front} (${c.meaning_id})`
        };
      });

      out.push({
        id: `rp-${langCode}-${level}-${i + 1}`,
        level,
        title: tpl.title,
        roles: { A: tpl.roleA, B: tpl.roleB },
        lines,
        isCurated: false
      });
    }

    return out;
  }

  const WORD_ORDER_GUIDES = {
    en: {
      formula: 'Subjek + Kata Kerja + Objek + Keterangan (S-V-O)',
      tips: [
        'Kata sifat selalu diletakkan SEBELUM kata benda (contoh: "hot coffee", bukan "coffee hot").',
        'Kalimat tanya biasanya diawali kata bantu seperti Do/Does/Did/Is/Are/Can sebelum subjek.'
      ]
    },
    ja: {
      formula: 'Topik (は) + Keterangan + Objek (を) + Kata Kerja (S-O-V)',
      tips: [
        'Kata kerja atau bentuk sopan (です / ます) hampir selalu berada di paling AKHIR kalimat.',
        'Perhatikan partikel penanda peran: は (topik), を (objek), に/で (tempat/waktu).'
      ]
    },
    ko: {
      formula: 'Subjek (은/는/이/가) + Objek (을/를) + Kata Kerja (S-O-V)',
      tips: [
        'Predikat atau akhiran sopan (-요 / -습니다) selalu diletakkan di akhir kalimat.',
        'Kata keterangan tempat/waktu (에 / 에서) biasanya muncul sebelum objek dan kata kerja.'
      ]
    },
    zh: {
      formula: 'Subjek + Waktu + Tempat + Kata Kerja + Objek (S-T-P-V-O)',
      tips: [
        'Keterangan waktu & tempat diletakkan SEBELUM kata kerja, bukan di akhir seperti bahasa Indonesia.',
        'Kata sifat/penjelas menggunakan 的 (de) diletakkan sebelum kata benda yang dijelaskan.'
      ]
    },
    de: {
      formula: 'Subjek + Kata Kerja (Posisi 2) + Keterangan + Objek (V2 / S-V-O)',
      tips: [
        'Pada kalimat berita, kata kerja utama yang terkonjugasi selalu menempati posisi ke-2.',
        'Jika memakai kata bantu (modal/Perfekt), kata kerja kedua diletakkan di paling akhir kalimat.'
      ]
    },
    ar: {
      formula: 'Kata Kerja + Subjek + Objek (V-S-O) atau Subjek + Predikat (S-V-O)',
      tips: [
        'Baca urutan kata dari KANAN ke KIRI; kata sifat diletakkan SETELAH kata benda.',
        'Perhatikan kesesuaian gender (mudzakkar/muannats) antara subjek dan kata kerja.'
      ]
    },
    es: {
      formula: 'Subjek + Kata Kerja + Objek + Keterangan (S-V-O)',
      tips: [
        'Kata sifat umumnya diletakkan SETELAH kata benda (contoh: "café caliente").',
        'Kata ganti subjek (yo, tú, él) sering boleh dihilangkan karena sudah terlihat dari bentuk kata kerjanya.'
      ]
    },
    fr: {
      formula: 'Subjek + Kata Kerja + Objek + Keterangan (S-V-O)',
      tips: [
        'Bentuk negatif mengapit kata kerja dengan "ne ... pas" (contoh: "je ne sais pas").',
        'Sebagian besar kata sifat diletakkan setelah kata benda, kecuali ukuran/usia/keindahan (petit, grand, bon).'
      ]
    },
    nl: {
      formula: 'Subjek + Kata Kerja (Posisi 2) + Waktu + Cara + Tempat (V2)',
      tips: [
        'Kata kerja terkonjugasi selalu di posisi ke-2 pada kalimat utama.',
        'Urutan keterangan standar di bahasa Belanda mengikuti pola Waktu -> Cara -> Tempat.'
      ]
    },
    ru: {
      formula: 'Subjek + Kata Kerja + Objek (S-V-O fleksibel)',
      tips: [
        'Kata kerja "adalah" (быть) tidak ditulis pada kalimat bentuk sekarang (present tense).',
        'Akhiran kata benda berubah sesuai kasus (perannya dalam kalimat) untuk menandai subjek vs objek.'
      ]
    },
    th: {
      formula: 'Subjek + Kata Kerja + Objek + Partikel Sopan (ครับ/ค่ะ)',
      tips: [
        'Urutan dasarnya mirip bahasa Indonesia (S-V-O), kata sifat muncul SETELAH kata benda.',
        'Partikel kesopanan (ครับ untuk pria, ค่ะ untuk wanita) selalu berada di paling akhir kalimat.'
      ]
    }
  };

  function getWordOrderGuide(langCode) {
    return WORD_ORDER_GUIDES[langCode] || WORD_ORDER_GUIDES.en;
  }

  function buildSentenceBuilderSession(pack, level, seed, count) {
    const targetCount = count || 10;
    if (!pack || !Array.isArray(pack.flashcards)) return [];
    const langCode = (pack.language && pack.language.code) || 'en';
    const mods = Array.isArray(pack.modules) ? pack.modules : [];
    const levelModIds = new Set(mods.filter((m) => m.level === level).map((m) => m.id));

    let pool = level && level !== 'ALL'
      ? pack.flashcards.filter((c) => c.level === level || levelModIds.has(c.module_id))
      : pack.flashcards.slice();
    if (pool.length < 10) pool = pack.flashcards.slice();

    const rng = makeRng(`${langCode}|${level || 'ALL'}|sb-studio|${seed || 0}`);
    const withFull = shuffle(pool.filter((c) => c.example_native && c.example_id), rng);
    const withNativeOnly = shuffle(pool.filter((c) => c.example_native && !c.example_id), rng);
    const ordered = withFull.concat(withNativeOnly);

    const items = [];
    const seenSentence = new Set();
    for (let i = 0; i < ordered.length && items.length < targetCount; i++) {
      const c = ordered[i];
      const sent = String(c.example_native || '').trim();
      if (!sent || seenSentence.has(sent.toLowerCase())) continue;
      const tokens = tokenizeSentenceForBuilder(sent, c.front);
      if (tokens.length < 3 || tokens.length > 14) continue;
      seenSentence.add(sent.toLowerCase());

      let scrambled = shuffle(tokens, rng);
      if (scrambled.join('|') === tokens.join('|') && tokens.length > 1) {
        scrambled = tokens.slice().reverse();
      }

      const firstTok = tokens[0];
      const lastTok = tokens[tokens.length - 1];
      items.push({
        id: `sb-${langCode}-${level || 'ALL'}-${c.id}`,
        level: c.level || level || '',
        targetNative: sent,
        translationId: (c.example_id && String(c.example_id).trim())
          ? c.example_id
          : `Susun kalimat yang menggunakan "${c.front}" (${c.meaning_id})`,
        tokens,
        scrambled,
        anchorFront: c.front,
        anchorReading: c.romaji || '',
        anchorMeaning: c.meaning_id || '',
        patternHint: `Kalimat ini terdiri dari ${tokens.length} potongan. Diawali "${firstTok}" dan diakhiri "${lastTok}".`
      });
    }
    return items;
  }

  global.LingoContentEngine = {
    cleanModuleTitle,
    synthesizeModuleQuizzes,
    synthesizeLessonMcQuizzes,
    synthesizeModuleReading,
    getAllReadingsForPack,
    synthesizeModuleNotes,
    getModuleCoverage,
    buildRoleplayScenariosForLevel,
    getWordOrderGuide,
    buildSentenceBuilderSession,
    getLessonCardBatch,
    buildLevelSyllabus,
    buildGrammarDeepDive,
    buildCategorizedVocab,
    buildListeningAndRecallSet,
    buildContextComprehension,
    buildProductionExercises,
    buildLessonMasteryExam
  };
})(window);
