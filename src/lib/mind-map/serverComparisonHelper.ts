import { NextResponse } from 'next/server';
import { checkUserAIQuota } from '@/lib/ai/system-ai-settings';
import { VocabularyWord } from '@/types/vocabulary';
import {
  buildLocalWordComparison,
  normalizeWordComparisonPayload,
  RawWordComparisonPayload,
  WordComparisonData,
  WordComparisonKind,
} from '@/lib/mind-map/wordComparison';
import {
  buildLocalMultiWordComparison,
  MAX_MULTI_COMPARE_WORDS,
  MIN_MULTI_COMPARE_WORDS,
  MultiWordCompareEntry,
  MultiWordComparisonData,
  normalizeMultiWordComparisonPayload,
  RawMultiWordComparisonPayload,
} from '@/lib/mind-map/multiWordComparison';
import { toSynonymComparisonData } from '@/lib/mind-map/synonymComparison';
import {
  fetchDictionaryHintVi,
  findVocabWord,
  formatWordContextForPrompt,
  runMindMapJsonAI,
} from '@/lib/mind-map/serverInsightHelpers';

interface CompareRequestBody {
  mainWord?: string;
  targetWord?: string;
  synonymWord?: string;
  antonymWord?: string;
  mainWordId?: string;
  targetWordId?: string;
  synonymWordId?: string;
  antonymWordId?: string;
  mainContext?: string;
  targetNote?: string;
  synonymNote?: string;
  antonymNote?: string;
  userId?: string;
  userEmail?: string;
  guestId?: string;
}

interface ComparisonPromptConfig {
  missingParamsError: string;
  genericError: string;
  logPrefix: string;
  targetDatasetLabel: string;
  targetNoteLabel: string;
  buildPrompt: (params: {
    mainWord: string;
    targetWord: string;
    groundingLines: string[];
  }) => string;
}

const COMPARISON_CONFIG: Record<WordComparisonKind, ComparisonPromptConfig> = {
  synonym: {
    missingParamsError: 'Vui lòng cung cấp cả từ chính và từ đồng nghĩa để so sánh.',
    genericError: 'Không thể so sánh từ đồng nghĩa lúc này. Vui lòng thử lại sau.',
    logPrefix: 'MindMap CompareSynonym',
    targetDatasetLabel: 'Synonym Word Dataset',
    targetNoteLabel: 'Synonym Note',
    buildPrompt: ({ mainWord, targetWord, groundingLines }) => `You are a bilingual (Vietnamese & English) Business English, TOEIC & Cognitive Linguistics specialist.
Compare the main vocabulary word "${mainWord}" and its synonym "${targetWord}" in clear, natural, insightful Vietnamese (keep English collocations/examples in English with brief Vietnamese glosses where helpful).

${groundingLines.length > 0 ? `Reference Context:\n${groundingLines.join('\n\n')}\n` : ''}
Analyze and contrast BOTH words across ALL 5 required dimensions:
1. "basicDefinition" (Định nghĩa cơ bản): Core meaning of each word and what distinguishes their central definitions.
2. "nativeMindset" (Tư duy người bản xứ): How native English speakers mentally picture/conceptualize each word (mental image, perspective, focus of attention).
3. "spatialTemporal" (Không gian và thời gian): Spatial scope/direction/physical-vs-abstract scale AND temporal aspect (instant vs ongoing process, frequency, duration, forward/backward looking) for each word.
4. "nuance" (Sắc thái): Formality level (formal/neutral/informal), emotional tone, intensity, positive/neutral/negative connotation, and subtle attitude.
5. "usageContext" (Ngữ cảnh được dùng): Typical workplace/TOEIC/daily situations, key collocations, when to choose one over the other, and 1 short natural example phrase/sentence for each.

Output strictly a single valid JSON object matching this exact schema:
{
  "keyDifference": "1-2 câu tóm tắt điểm khác biệt cốt lõi nhất giữa '${mainWord}' và '${targetWord}'.",
  "basicDefinition": {
    "main": "Định nghĩa cơ bản của '${mainWord}'...",
    "target": "Định nghĩa cơ bản của '${targetWord}'...",
    "difference": "Điểm khác nhau cốt lõi về định nghĩa..."
  },
  "nativeMindset": {
    "main": "Tư duy & hình ảnh trong đầu người bản xứ khi dùng '${mainWord}'...",
    "target": "Tư duy & hình ảnh trong đầu người bản xứ khi dùng '${targetWord}'...",
    "difference": "Khác biệt về góc nhìn/tư duy..."
  },
  "spatialTemporal": {
    "main": "Yếu tố không gian & thời gian của '${mainWord}'...",
    "target": "Yếu tố không gian & thời gian của '${targetWord}'...",
    "difference": "Khác biệt về phạm vi không gian/thời gian..."
  },
  "nuance": {
    "main": "Sắc thái, mức độ trang trọng, cảm xúc của '${mainWord}'...",
    "target": "Sắc thái, mức độ trang trọng, cảm xúc của '${targetWord}'...",
    "difference": "Khác biệt về sắc thái..."
  },
  "usageContext": {
    "main": "Ngữ cảnh dùng, collocation & ví dụ ngắn cho '${mainWord}'...",
    "target": "Ngữ cảnh dùng, collocation & ví dụ ngắn cho '${targetWord}'...",
    "difference": "Khi nào ưu tiên dùng từ này thay cho từ kia..."
  }
}
Do NOT include markdown fences, backticks, or extra text outside the JSON object.`,
  },
  antonym: {
    missingParamsError: 'Vui lòng cung cấp cả từ chính và từ trái nghĩa để phân tích.',
    genericError: 'Không thể phân tích từ trái nghĩa lúc này. Vui lòng thử lại sau.',
    logPrefix: 'MindMap CompareAntonym',
    targetDatasetLabel: 'Antonym Word Dataset',
    targetNoteLabel: 'Antonym Note',
    buildPrompt: ({ mainWord, targetWord, groundingLines }) => `You are a bilingual (Vietnamese & English) Business English, TOEIC & Cognitive Linguistics specialist.
Analyze and contrast the main vocabulary word "${mainWord}" and its antonym "${targetWord}" in clear, natural, insightful Vietnamese (keep English collocations/examples in English with brief Vietnamese glosses where helpful).

${groundingLines.length > 0 ? `Reference Context:\n${groundingLines.join('\n\n')}\n` : ''}
Analyze and contrast BOTH words across ALL 5 required dimensions:
1. "basicDefinition" (Định nghĩa cơ bản): Core meaning of each word and the nature of their opposition (direct binary opposite, gradable scale, directional/reversible opposite, or opposing only a specific sense).
2. "nativeMindset" (Tư duy người bản xứ): How native English speakers mentally picture/conceptualize each word and how the mental frame flips between "${mainWord}" and "${targetWord}".
3. "spatialTemporal" (Không gian và thời gian): Spatial scope/direction/physical-vs-abstract scale AND temporal aspect (direction of change, start vs end, duration, forward/backward looking) for each word.
4. "nuance" (Sắc thái): Formality level (formal/neutral/informal), emotional tone, intensity, positive/neutral/negative connotation, and any asymmetry in register or strength between the pair.
5. "usageContext" (Ngữ cảnh được dùng): Typical workplace/TOEIC/daily situations, key collocations, prepositions, 1 short natural example phrase/sentence for each, and practical notes on contrasting or substituting them (including polysemy caveats if applicable).

Output strictly a single valid JSON object matching this exact schema:
{
  "keyDifference": "1-2 câu tóm tắt bản chất đối lập cốt lõi nhất giữa '${mainWord}' và '${targetWord}'.",
  "basicDefinition": {
    "main": "Định nghĩa cơ bản của '${mainWord}'...",
    "target": "Định nghĩa cơ bản của '${targetWord}'...",
    "difference": "Cơ chế và điểm đối lập cốt lõi về nghĩa..."
  },
  "nativeMindset": {
    "main": "Tư duy & hình ảnh trong đầu người bản xứ khi dùng '${mainWord}'...",
    "target": "Tư duy & hình ảnh trong đầu người bản xứ khi dùng '${targetWord}'...",
    "difference": "Cách tư duy bản xứ đảo chiều giữa hai từ..."
  },
  "spatialTemporal": {
    "main": "Yếu tố không gian & thời gian của '${mainWord}'...",
    "target": "Yếu tố không gian & thời gian của '${targetWord}'...",
    "difference": "Đối lập về hướng không gian/chiều thời gian..."
  },
  "nuance": {
    "main": "Sắc thái, mức độ trang trọng, cảm xúc của '${mainWord}'...",
    "target": "Sắc thái, mức độ trang trọng, cảm xúc của '${targetWord}'...",
    "difference": "Khác biệt/bất đối xứng về sắc thái và hàm ý..."
  },
  "usageContext": {
    "main": "Ngữ cảnh dùng, collocation & ví dụ ngắn cho '${mainWord}'...",
    "target": "Ngữ cảnh dùng, collocation & ví dụ ngắn cho '${targetWord}'...",
    "difference": "Lưu ý sử dụng và đối chiếu trong ngữ cảnh TOEIC/thực tế..."
  }
}
Do NOT include markdown fences, backticks, or extra text outside the JSON object.`,
  },
};

async function generateSmartComparisonFallback(params: {
  kind: WordComparisonKind;
  mainWord: string;
  targetWord: string;
  mainWordObj?: VocabularyWord;
  targetWordObj?: VocabularyWord;
  mainContext?: string;
  targetNote?: string;
}): Promise<WordComparisonData> {
  const baseFallback = buildLocalWordComparison({
    kind: params.kind,
    mainWordText: params.mainWord,
    targetWordText: params.targetWord,
    mainWordObj: params.mainWordObj,
    targetWordObj: params.targetWordObj,
    mainConceptFallback: params.mainContext,
    targetNoteFallback: params.targetNote,
  });

  if (params.mainWordObj && params.targetWordObj) {
    return baseFallback;
  }

  let targetDefVi = params.targetNote?.trim() || '';
  let targetExample = '';
  if (!params.targetWordObj) {
    const dict = await fetchDictionaryHintVi(params.targetWord);
    if (dict.definitionVi && !targetDefVi) {
      targetDefVi = dict.definitionVi;
    }
    if (dict.example) {
      targetExample = dict.example;
    }
  }

  if (!targetDefVi && !targetExample) {
    return baseFallback;
  }

  return normalizeWordComparisonPayload(
    {
      basicDefinition: {
        main: baseFallback.basicDefinition.main,
        target: targetDefVi || baseFallback.basicDefinition.target,
      },
      usageContext: {
        main: baseFallback.usageContext.main,
        target: targetExample
          ? `${baseFallback.usageContext.target} Ví dụ: "${targetExample}"`
          : baseFallback.usageContext.target,
      },
    },
    {
      kind: params.kind,
      mainWord: params.mainWord,
      targetWord: params.targetWord,
      fallback: baseFallback,
      provider: params.mainWordObj && params.targetWordObj ? 'vocabulary-data' : 'fallback',
    }
  );
}

function serializeComparison(kind: WordComparisonKind, data: WordComparisonData) {
  return kind === 'synonym' ? toSynonymComparisonData(data) : data;
}

export async function handleWordComparisonPost(
  request: Request,
  kind: WordComparisonKind
): Promise<NextResponse> {
  const config = COMPARISON_CONFIG[kind];

  try {
    const body = (await request.json()) as CompareRequestBody;
    const rawMain = body.mainWord;
    const rawTarget =
      body.targetWord ??
      (kind === 'synonym' ? body.synonymWord : body.antonymWord);
    const targetWordId =
      body.targetWordId ??
      (kind === 'synonym' ? body.synonymWordId : body.antonymWordId);
    const targetNote =
      body.targetNote ??
      (kind === 'synonym' ? body.synonymNote : body.antonymNote);

    if (!rawMain?.trim() || !rawTarget?.trim()) {
      return NextResponse.json({ error: config.missingParamsError }, { status: 400 });
    }

    const cleanMain = rawMain.trim();
    const cleanTarget = rawTarget.trim();
    const mainWordObj = findVocabWord(cleanMain, body.mainWordId);
    const targetWordObj = findVocabWord(cleanTarget, targetWordId);

    const localFallback = buildLocalWordComparison({
      kind,
      mainWordText: cleanMain,
      targetWordText: cleanTarget,
      mainWordObj,
      targetWordObj,
      mainConceptFallback: body.mainContext,
      targetNoteFallback: targetNote,
    });

    const effectiveUserId = body.userId || request.headers.get('x-user-id') || undefined;
    const effectiveEmail =
      body.userEmail || request.headers.get('x-user-email') || undefined;
    const effectiveGuestId =
      body.guestId || request.headers.get('x-guest-id') || undefined;

    const quotaCheck = await checkUserAIQuota({
      userId: effectiveUserId,
      userEmail: effectiveEmail,
      guestId: effectiveGuestId,
    });

    if (!quotaCheck.allowed) {
      const fallbackData = await generateSmartComparisonFallback({
        kind,
        mainWord: cleanMain,
        targetWord: cleanTarget,
        mainWordObj,
        targetWordObj,
        mainContext: body.mainContext,
        targetNote,
      });
      return NextResponse.json({
        success: true,
        comparison: serializeComparison(kind, fallbackData),
        provider: fallbackData.provider,
        isFallback: true,
        fallbackReason: quotaCheck.reason || 'Hạn mức AI hôm nay đã đạt giới hạn.',
      });
    }

    const groundingLines: string[] = [];
    if (mainWordObj) {
      groundingLines.push(formatWordContextForPrompt('Main Word Dataset', mainWordObj));
    } else if (body.mainContext) {
      groundingLines.push(`Main Word Context ("${cleanMain}"): ${body.mainContext}`);
    }

    if (targetWordObj) {
      groundingLines.push(
        formatWordContextForPrompt(config.targetDatasetLabel, targetWordObj)
      );
    } else if (targetNote) {
      groundingLines.push(`${config.targetNoteLabel} ("${cleanTarget}"): ${targetNote}`);
    }

    const prompt = config.buildPrompt({
      mainWord: cleanMain,
      targetWord: cleanTarget,
      groundingLines,
    });

    const aiResult = await runMindMapJsonAI<RawWordComparisonPayload>({
      prompt,
      cloudflareSystemPrompt:
        'You are an expert English-Vietnamese lexicographer. Output strictly a valid raw JSON object.',
      isValid: (p): p is RawWordComparisonPayload =>
        Boolean(p && p.basicDefinition && p.nativeMindset && p.nuance && p.usageContext),
      logPrefix: config.logPrefix,
      userId: effectiveUserId,
      userEmail: effectiveEmail,
      guestId: effectiveGuestId,
    });

    if (aiResult) {
      const normalized = normalizeWordComparisonPayload(aiResult.payload, {
        kind,
        mainWord: cleanMain,
        targetWord: cleanTarget,
        fallback: localFallback,
        provider: aiResult.provider,
        model: aiResult.model,
      });
      return NextResponse.json({
        success: true,
        comparison: serializeComparison(kind, normalized),
        provider: aiResult.provider,
        model: aiResult.model,
        isFallback: aiResult.provider === 'cloudflare',
        ...(aiResult.provider === 'cloudflare'
          ? {
              fallbackReason:
                'Đã tự động chuyển sang mô hình Cloudflare Workers AI dự phòng.',
            }
          : {}),
      });
    }

    const fallbackData = await generateSmartComparisonFallback({
      kind,
      mainWord: cleanMain,
      targetWord: cleanTarget,
      mainWordObj,
      targetWordObj,
      mainContext: body.mainContext,
      targetNote,
    });

    return NextResponse.json({
      success: true,
      comparison: serializeComparison(kind, fallbackData),
      provider: fallbackData.provider,
      isFallback: true,
      fallbackReason:
        'Dịch vụ AI trực tuyến tạm thời bận, hệ thống hiển thị dữ liệu so sánh từ kho từ vựng.',
    });
  } catch (error: unknown) {
    console.error(`API /api/mind-map/compare-${kind} error:`, error);
    return NextResponse.json({ error: config.genericError }, { status: 500 });
  }
}

interface MultiCompareRequestItem {
  word?: string;
  wordId?: string;
  nodeType?: string;
  note?: string;
}

interface MultiCompareRequestBody {
  words?: MultiCompareRequestItem[];
  userId?: string;
  userEmail?: string;
  guestId?: string;
}

function buildMultiWordComparisonPrompt(params: {
  words: string[];
  groundingLines: string[];
}): string {
  const { words, groundingLines } = params;
  const wordListFormatted = words.map((w) => `"${w}"`).join(', ');
  const itemsTemplate = words
    .map((w) => `      "${w}": "Phân tích của '${w}'..."`)
    .join(',\n');

  return `You are a bilingual (Vietnamese & English) Business English, TOEIC & Cognitive Linguistics specialist.
Compare ALL of these selected vocabulary items together: ${wordListFormatted} in clear, natural, insightful Vietnamese (keep English collocations/examples in English with brief Vietnamese glosses where helpful).

${groundingLines.length > 0 ? `Reference Context:\n${groundingLines.join('\n\n')}\n` : ''}
Analyze and contrast ALL ${words.length} words across ALL 5 required dimensions:
1. "basicDefinition" (Định nghĩa cơ bản): Core meaning of each word and what distinguishes their central definitions.
2. "nativeMindset" (Tư duy người bản xứ): How native English speakers mentally picture/conceptualize each word (mental image, perspective, focus of attention).
3. "spatialTemporal" (Không gian và thời gian): Spatial scope/direction/physical-vs-abstract scale AND temporal aspect (instant vs ongoing process, frequency, duration, forward/backward looking) for each word.
4. "nuance" (Sắc thái): Formality level (formal/neutral/informal), emotional tone, intensity, positive/neutral/negative connotation, and subtle attitude.
5. "usageContext" (Ngữ cảnh được dùng): Typical workplace/TOEIC/daily situations, key collocations, when to choose each word over the others, and 1 short natural example phrase/sentence for each.

Output strictly a single valid JSON object matching this exact schema (use the exact word strings as keys inside each "items" object):
{
  "keyDifference": "1-2 câu tóm tắt điểm khác biệt cốt lõi nhất giữa ${wordListFormatted}.",
  "basicDefinition": {
    "items": {
${itemsTemplate}
    },
    "difference": "Điểm khác nhau cốt lõi về định nghĩa giữa các từ..."
  },
  "nativeMindset": {
    "items": {
${itemsTemplate}
    },
    "difference": "Khác biệt về góc nhìn/tư duy bản xứ giữa các từ..."
  },
  "spatialTemporal": {
    "items": {
${itemsTemplate}
    },
    "difference": "Khác biệt về phạm vi không gian/thời gian giữa các từ..."
  },
  "nuance": {
    "items": {
${itemsTemplate}
    },
    "difference": "Khác biệt về sắc thái, mức độ trang trọng và hàm ý..."
  },
  "usageContext": {
    "items": {
${itemsTemplate}
    },
    "difference": "Khi nào ưu tiên dùng từng từ trong thực tế/TOEIC..."
  }
}
Do NOT include markdown fences, backticks, or extra text outside the JSON object.`;
}

async function generateSmartMultiComparisonFallback(
  entries: MultiWordCompareEntry[]
): Promise<MultiWordComparisonData> {
  const baseFallback = buildLocalMultiWordComparison(entries);

  const missingEntries = entries.filter((e) => !e.wordObj);
  if (missingEntries.length === 0) {
    return baseFallback;
  }

  const hints = await Promise.all(
    missingEntries.map(async (entry) => ({
      key: entry.word.trim().toLowerCase(),
      hint: await fetchDictionaryHintVi(entry.word),
    }))
  );
  const hintMap = new Map(hints.map((h) => [h.key, h.hint]));

  const hasAnyHint = hints.some((h) => Boolean(h.hint.definitionVi || h.hint.example));
  if (!hasAnyHint) {
    return baseFallback;
  }

  const basicItems: Record<string, string> = {};
  const usageItems: Record<string, string> = {};
  const entryMap = new Map(entries.map((e) => [e.word.trim().toLowerCase(), e]));

  for (const item of baseFallback.basicDefinition.items) {
    const k = item.word.trim().toLowerCase();
    const h = hintMap.get(k);
    const note = entryMap.get(k)?.note?.trim();
    basicItems[item.word] = note || h?.definitionVi || item.content;
  }

  for (const item of baseFallback.usageContext.items) {
    const k = item.word.trim().toLowerCase();
    const h = hintMap.get(k);
    usageItems[item.word] = h?.example
      ? `${item.content} Ví dụ: "${h.example}"`
      : item.content;
  }

  return normalizeMultiWordComparisonPayload(
    {
      basicDefinition: { items: basicItems },
      usageContext: { items: usageItems },
    },
    {
      words: baseFallback.words,
      fallback: baseFallback,
      provider: entries.every((e) => Boolean(e.wordObj)) ? 'vocabulary-data' : 'fallback',
    }
  );
}

export async function handleMultiWordComparisonPost(
  request: Request
): Promise<NextResponse> {
  try {
    const body = (await request.json()) as MultiCompareRequestBody;
    const rawItems = Array.isArray(body.words) ? body.words : [];

    const seenWords = new Set<string>();
    const entries: MultiWordCompareEntry[] = [];

    for (const raw of rawItems) {
      const cleanWord = typeof raw?.word === 'string' ? raw.word.trim() : '';
      if (!cleanWord) continue;
      const lower = cleanWord.toLowerCase();
      if (seenWords.has(lower)) continue;
      seenWords.add(lower);

      const wordObj = findVocabWord(cleanWord, raw.wordId);
      entries.push({
        word: cleanWord,
        wordId: raw.wordId,
        note: typeof raw.note === 'string' ? raw.note.trim() : undefined,
        wordObj,
      });

      if (entries.length >= MAX_MULTI_COMPARE_WORDS) break;
    }

    if (entries.length < MIN_MULTI_COMPARE_WORDS) {
      return NextResponse.json(
        { error: 'Vui lòng chọn ít nhất 2 từ khác nhau trên Mind Map để so sánh.' },
        { status: 400 }
      );
    }

    const words = entries.map((e) => e.word);
    const localFallback = buildLocalMultiWordComparison(entries);

    const effectiveUserId = body.userId || request.headers.get('x-user-id') || undefined;
    const effectiveEmail =
      body.userEmail || request.headers.get('x-user-email') || undefined;
    const effectiveGuestId =
      body.guestId || request.headers.get('x-guest-id') || undefined;

    const quotaCheck = await checkUserAIQuota({
      userId: effectiveUserId,
      userEmail: effectiveEmail,
      guestId: effectiveGuestId,
    });

    if (!quotaCheck.allowed) {
      const fallbackData = await generateSmartMultiComparisonFallback(entries);
      return NextResponse.json({
        success: true,
        comparison: fallbackData,
        provider: fallbackData.provider,
        isFallback: true,
        fallbackReason: quotaCheck.reason || 'Hạn mức AI hôm nay đã đạt giới hạn.',
      });
    }

    const groundingLines: string[] = [];
    for (const entry of entries) {
      if (entry.wordObj) {
        groundingLines.push(
          formatWordContextForPrompt(`Selected Word "${entry.word}" Dataset`, entry.wordObj)
        );
      } else if (entry.note) {
        groundingLines.push(`Selected Word Note ("${entry.word}"): ${entry.note}`);
      }
    }

    const prompt = buildMultiWordComparisonPrompt({ words, groundingLines });

    const aiResult = await runMindMapJsonAI<RawMultiWordComparisonPayload>({
      prompt,
      cloudflareSystemPrompt:
        'You are an expert English-Vietnamese lexicographer. Output strictly a valid raw JSON object.',
      isValid: (p): p is RawMultiWordComparisonPayload =>
        Boolean(p && p.basicDefinition && p.nativeMindset && p.nuance && p.usageContext),
      logPrefix: 'MindMap CompareMulti',
      userId: effectiveUserId,
      userEmail: effectiveEmail,
      guestId: effectiveGuestId,
      cloudflareMaxTokens: 2200,
    });

    if (aiResult) {
      const normalized = normalizeMultiWordComparisonPayload(aiResult.payload, {
        words,
        fallback: localFallback,
        provider: aiResult.provider,
        model: aiResult.model,
      });
      return NextResponse.json({
        success: true,
        comparison: normalized,
        provider: aiResult.provider,
        model: aiResult.model,
        isFallback: aiResult.provider === 'cloudflare',
        ...(aiResult.provider === 'cloudflare'
          ? {
              fallbackReason:
                'Đã tự động chuyển sang mô hình Cloudflare Workers AI dự phòng.',
            }
          : {}),
      });
    }

    const fallbackData = await generateSmartMultiComparisonFallback(entries);
    return NextResponse.json({
      success: true,
      comparison: fallbackData,
      provider: fallbackData.provider,
      isFallback: true,
      fallbackReason:
        'Dịch vụ AI trực tuyến tạm thời bận, hệ thống hiển thị dữ liệu so sánh từ kho từ vựng.',
    });
  } catch (error: unknown) {
    console.error('API /api/mind-map/compare-multi error:', error);
    return NextResponse.json(
      { error: 'Không thể so sánh các từ đã chọn lúc này. Vui lòng thử lại sau.' },
      { status: 500 }
    );
  }
}
