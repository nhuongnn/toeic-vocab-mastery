import { NextResponse } from 'next/server';
import { checkUserAIQuota } from '@/lib/ai/system-ai-settings';
import { VocabularyWord } from '@/types/vocabulary';
import {
  buildLocalSynonymComparison,
  normalizeSynonymComparisonPayload,
  RawSynonymComparisonPayload,
  SynonymComparisonData,
} from '@/lib/mind-map/synonymComparison';
import {
  fetchDictionaryHintVi,
  findVocabWord,
  formatWordContextForPrompt,
  runMindMapJsonAI,
} from '@/lib/mind-map/serverInsightHelpers';

interface RequestBody {
  mainWord: string;
  synonymWord: string;
  mainWordId?: string;
  synonymWordId?: string;
  mainContext?: string;
  synonymNote?: string;
  userId?: string;
  userEmail?: string;
  guestId?: string;
}

async function generateSmartComparisonFallback(params: {
  mainWord: string;
  synonymWord: string;
  mainWordObj?: VocabularyWord;
  synonymWordObj?: VocabularyWord;
  mainContext?: string;
  synonymNote?: string;
}): Promise<SynonymComparisonData> {
  const baseFallback = buildLocalSynonymComparison({
    mainWordText: params.mainWord,
    synonymWordText: params.synonymWord,
    mainWordObj: params.mainWordObj,
    synonymWordObj: params.synonymWordObj,
    mainConceptFallback: params.mainContext,
    synonymNoteFallback: params.synonymNote,
  });

  if (params.mainWordObj && params.synonymWordObj) {
    return baseFallback;
  }

  let synDefVi = params.synonymNote?.trim() || '';
  let synExample = '';
  if (!params.synonymWordObj) {
    const dict = await fetchDictionaryHintVi(params.synonymWord);
    if (dict.definitionVi && !synDefVi) {
      synDefVi = dict.definitionVi;
    }
    if (dict.example) {
      synExample = dict.example;
    }
  }

  if (!synDefVi && !synExample) {
    return baseFallback;
  }

  return normalizeSynonymComparisonPayload(
    {
      basicDefinition: {
        main: baseFallback.basicDefinition.main,
        synonym: synDefVi || baseFallback.basicDefinition.synonym,
      },
      usageContext: {
        main: baseFallback.usageContext.main,
        synonym: synExample
          ? `${baseFallback.usageContext.synonym} Ví dụ: "${synExample}"`
          : baseFallback.usageContext.synonym,
      },
    },
    {
      mainWord: params.mainWord,
      synonymWord: params.synonymWord,
      fallback: baseFallback,
      provider: params.mainWordObj && params.synonymWordObj ? 'vocabulary-data' : 'fallback',
    }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as RequestBody;
    const {
      mainWord,
      synonymWord,
      mainWordId,
      synonymWordId,
      mainContext,
      synonymNote,
      userId,
      userEmail,
      guestId,
    } = body;

    if (!mainWord?.trim() || !synonymWord?.trim()) {
      return NextResponse.json(
        { error: 'Vui lòng cung cấp cả từ chính và từ đồng nghĩa để so sánh.' },
        { status: 400 }
      );
    }

    const cleanMain = mainWord.trim();
    const cleanSyn = synonymWord.trim();
    const mainWordObj = findVocabWord(cleanMain, mainWordId);
    const synonymWordObj = findVocabWord(cleanSyn, synonymWordId);

    const localFallback = buildLocalSynonymComparison({
      mainWordText: cleanMain,
      synonymWordText: cleanSyn,
      mainWordObj,
      synonymWordObj,
      mainConceptFallback: mainContext,
      synonymNoteFallback: synonymNote,
    });

    const effectiveUserId = userId || request.headers.get('x-user-id') || undefined;
    const effectiveEmail = userEmail || request.headers.get('x-user-email') || undefined;
    const effectiveGuestId = guestId || request.headers.get('x-guest-id') || undefined;

    const quotaCheck = await checkUserAIQuota({
      userId: effectiveUserId,
      userEmail: effectiveEmail,
      guestId: effectiveGuestId,
    });

    if (!quotaCheck.allowed) {
      const fallbackData = await generateSmartComparisonFallback({
        mainWord: cleanMain,
        synonymWord: cleanSyn,
        mainWordObj,
        synonymWordObj,
        mainContext,
        synonymNote,
      });
      return NextResponse.json({
        success: true,
        comparison: fallbackData,
        provider: fallbackData.provider,
        isFallback: true,
        fallbackReason: quotaCheck.reason || 'Hạn mức AI hôm nay đã đạt giới hạn.',
      });
    }

    const groundingLines: string[] = [];
    if (mainWordObj) {
      groundingLines.push(formatWordContextForPrompt('Main Word Dataset', mainWordObj));
    } else if (mainContext) {
      groundingLines.push(`Main Word Context ("${cleanMain}"): ${mainContext}`);
    }

    if (synonymWordObj) {
      groundingLines.push(formatWordContextForPrompt('Synonym Word Dataset', synonymWordObj));
    } else if (synonymNote) {
      groundingLines.push(`Synonym Note ("${cleanSyn}"): ${synonymNote}`);
    }

    const prompt = `You are a bilingual (Vietnamese & English) Business English, TOEIC & Cognitive Linguistics specialist.
Compare the main vocabulary word "${cleanMain}" and its synonym "${cleanSyn}" in clear, natural, insightful Vietnamese (keep English collocations/examples in English with brief Vietnamese glosses where helpful).

${groundingLines.length > 0 ? `Reference Context:\n${groundingLines.join('\n\n')}\n` : ''}
Analyze and contrast BOTH words across ALL 5 required dimensions:
1. "basicDefinition" (Định nghĩa cơ bản): Core meaning of each word and what distinguishes their central definitions.
2. "nativeMindset" (Tư duy người bản xứ): How native English speakers mentally picture/conceptualize each word (mental image, perspective, focus of attention).
3. "spatialTemporal" (Không gian và thời gian): Spatial scope/direction/physical-vs-abstract scale AND temporal aspect (instant vs ongoing process, frequency, duration, forward/backward looking) for each word.
4. "nuance" (Sắc thái): Formality level (formal/neutral/informal), emotional tone, intensity, positive/neutral/negative connotation, and subtle attitude.
5. "usageContext" (Ngữ cảnh được dùng): Typical workplace/TOEIC/daily situations, key collocations, when to choose one over the other, and 1 short natural example phrase/sentence for each.

Output strictly a single valid JSON object matching this exact schema:
{
  "keyDifference": "1-2 câu tóm tắt điểm khác biệt cốt lõi nhất giữa '${cleanMain}' và '${cleanSyn}'.",
  "basicDefinition": {
    "main": "Định nghĩa cơ bản của '${cleanMain}'...",
    "synonym": "Định nghĩa cơ bản của '${cleanSyn}'...",
    "difference": "Điểm khác nhau cốt lõi về định nghĩa..."
  },
  "nativeMindset": {
    "main": "Tư duy & hình ảnh trong đầu người bản xứ khi dùng '${cleanMain}'...",
    "synonym": "Tư duy & hình ảnh trong đầu người bản xứ khi dùng '${cleanSyn}'...",
    "difference": "Khác biệt về góc nhìn/tư duy..."
  },
  "spatialTemporal": {
    "main": "Yếu tố không gian & thời gian của '${cleanMain}'...",
    "synonym": "Yếu tố không gian & thời gian của '${cleanSyn}'...",
    "difference": "Khác biệt về phạm vi không gian/thời gian..."
  },
  "nuance": {
    "main": "Sắc thái, mức độ trang trọng, cảm xúc của '${cleanMain}'...",
    "synonym": "Sắc thái, mức độ trang trọng, cảm xúc của '${cleanSyn}'...",
    "difference": "Khác biệt về sắc thái..."
  },
  "usageContext": {
    "main": "Ngữ cảnh dùng, collocation & ví dụ ngắn cho '${cleanMain}'...",
    "synonym": "Ngữ cảnh dùng, collocation & ví dụ ngắn cho '${cleanSyn}'...",
    "difference": "Khi nào ưu tiên dùng từ này thay cho từ kia..."
  }
}
Do NOT include markdown fences, backticks, or extra text outside the JSON object.`;

    const aiResult = await runMindMapJsonAI<RawSynonymComparisonPayload>({
      prompt,
      cloudflareSystemPrompt:
        'You are an expert English-Vietnamese lexicographer. Output strictly a valid raw JSON object.',
      isValid: (p): p is RawSynonymComparisonPayload =>
        Boolean(p && p.basicDefinition && p.nativeMindset && p.nuance && p.usageContext),
      logPrefix: 'MindMap CompareSynonym',
      userId: effectiveUserId,
      userEmail: effectiveEmail,
      guestId: effectiveGuestId,
    });

    if (aiResult) {
      const normalized = normalizeSynonymComparisonPayload(aiResult.payload, {
        mainWord: cleanMain,
        synonymWord: cleanSyn,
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
          ? { fallbackReason: 'Đã tự động chuyển sang mô hình Cloudflare Workers AI dự phòng.' }
          : {}),
      });
    }

    const fallbackData = await generateSmartComparisonFallback({
      mainWord: cleanMain,
      synonymWord: cleanSyn,
      mainWordObj,
      synonymWordObj,
      mainContext,
      synonymNote,
    });

    return NextResponse.json({
      success: true,
      comparison: fallbackData,
      provider: fallbackData.provider,
      isFallback: true,
      fallbackReason:
        'Dịch vụ AI trực tuyến tạm thời bận, hệ thống hiển thị dữ liệu so sánh từ kho từ vựng.',
    });
  } catch (error: unknown) {
    console.error('API /api/mind-map/compare-synonym error:', error);
    return NextResponse.json(
      { error: 'Không thể so sánh từ đồng nghĩa lúc này. Vui lòng thử lại sau.' },
      { status: 500 }
    );
  }
}
