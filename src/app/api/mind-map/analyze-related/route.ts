import { NextResponse } from 'next/server';
import { checkUserAIQuota } from '@/lib/ai/system-ai-settings';
import { VocabularyWord } from '@/types/vocabulary';
import {
  buildLocalRelatedWordAnalysis,
  normalizeRelatedWordPayload,
  RawRelatedWordPayload,
  RelatedWordAnalysisData,
} from '@/lib/mind-map/relatedWordAnalysis';
import {
  fetchDictionaryHintVi,
  findVocabWord,
  formatWordContextForPrompt,
  runMindMapJsonAI,
} from '@/lib/mind-map/serverInsightHelpers';

interface RequestBody {
  mainWord: string;
  relatedWord: string;
  mainWordId?: string;
  relatedWordId?: string;
  mainContext?: string;
  relatedNote?: string;
  userId?: string;
  userEmail?: string;
  guestId?: string;
}

async function generateSmartRelatedFallback(params: {
  mainWord: string;
  relatedWord: string;
  mainWordObj?: VocabularyWord;
  relatedWordObj?: VocabularyWord;
  mainContext?: string;
  relatedNote?: string;
}): Promise<RelatedWordAnalysisData> {
  const baseFallback = buildLocalRelatedWordAnalysis({
    mainWordText: params.mainWord,
    relatedWordText: params.relatedWord,
    mainWordObj: params.mainWordObj,
    relatedWordObj: params.relatedWordObj,
    mainConceptFallback: params.mainContext,
    relatedNoteFallback: params.relatedNote,
  });

  if (params.relatedWordObj) {
    return baseFallback;
  }

  let relDefVi = params.relatedNote?.trim() || '';
  let relExample = '';
  const dict = await fetchDictionaryHintVi(params.relatedWord);
  if (dict.definitionVi && !relDefVi) {
    relDefVi = dict.definitionVi;
  }
  if (dict.example) {
    relExample = dict.example;
  }

  if (!relDefVi && !relExample) {
    return baseFallback;
  }

  return normalizeRelatedWordPayload(
    {
      basicDefinition: relDefVi || baseFallback.basicDefinition,
      usageContext: relExample
        ? `${baseFallback.usageContext} Ví dụ: "${relExample}"`
        : baseFallback.usageContext,
    },
    {
      mainWord: params.mainWord,
      relatedWord: params.relatedWord,
      fallback: baseFallback,
      provider: 'fallback',
    }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as RequestBody;
    const {
      mainWord,
      relatedWord,
      mainWordId,
      relatedWordId,
      mainContext,
      relatedNote,
      userId,
      userEmail,
      guestId,
    } = body;

    if (!mainWord?.trim() || !relatedWord?.trim()) {
      return NextResponse.json(
        { error: 'Vui lòng cung cấp cả từ chính và từ liên quan để phân tích.' },
        { status: 400 }
      );
    }

    const cleanMain = mainWord.trim();
    const cleanRel = relatedWord.trim();
    const mainWordObj = findVocabWord(cleanMain, mainWordId);
    const relatedWordObj = findVocabWord(cleanRel, relatedWordId);

    const localFallback = buildLocalRelatedWordAnalysis({
      mainWordText: cleanMain,
      relatedWordText: cleanRel,
      mainWordObj,
      relatedWordObj,
      mainConceptFallback: mainContext,
      relatedNoteFallback: relatedNote,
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
      const fallbackData = await generateSmartRelatedFallback({
        mainWord: cleanMain,
        relatedWord: cleanRel,
        mainWordObj,
        relatedWordObj,
        mainContext,
        relatedNote,
      });
      return NextResponse.json({
        success: true,
        analysis: fallbackData,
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

    if (relatedWordObj) {
      groundingLines.push(formatWordContextForPrompt('Related Word Dataset', relatedWordObj));
    } else if (relatedNote) {
      groundingLines.push(`Related Word Note ("${cleanRel}"): ${relatedNote}`);
    }

    const prompt = `You are a bilingual (Vietnamese & English) Business English, TOEIC & Cognitive Linguistics specialist.
Analyze the related word "${cleanRel}" in connection with the main vocabulary word "${cleanMain}" in clear, natural, insightful Vietnamese (keep English collocations/examples in English with brief Vietnamese glosses where helpful).

${groundingLines.length > 0 ? `Reference Context:\n${groundingLines.join('\n\n')}\n` : ''}
Provide a thorough, practical explanation covering ALL 6 required areas:
1. "relationshipToMain" (Sự liên quan với từ chính): Explain clearly HOW "${cleanRel}" relates to "${cleanMain}" (e.g., cause-effect, part of the same workflow/process, complementary concept, agent/outcome, same TOEIC business scenario — and clarify how it differs from being a direct synonym).
2. "basicDefinition" (Định nghĩa cơ bản): Clear core definition and primary meaning(s) of "${cleanRel}".
3. "nativeMindset" (Tư duy bản xứ): How native English speakers conceptualize "${cleanRel}" (mental image, perspective, intuitive association).
4. "nuance" (Sắc thái): Formality level (formal/neutral/informal), emotional tone, intensity, and positive/neutral/negative connotation of "${cleanRel}".
5. "spatialTemporal" (Không gian và thời gian): Spatial dimension/scope (physical, organizational, abstract scale) AND temporal aspect (moment, ongoing process, sequence before/during/after "${cleanMain}") of "${cleanRel}".
6. "usageContext" (Ngữ cảnh sử dụng): Typical workplace/TOEIC/daily contexts where "${cleanRel}" is used (especially alongside "${cleanMain}"), common collocations, and 1-2 short natural example sentences with brief Vietnamese gloss.

Output strictly a single valid JSON object matching this exact schema:
{
  "relationshipToMain": "Giải thích chi tiết mối liên hệ ngữ nghĩa/bối cảnh giữa '${cleanRel}' và từ chính '${cleanMain}'...",
  "basicDefinition": "Định nghĩa cơ bản của '${cleanRel}'...",
  "nativeMindset": "Tư duy & hình ảnh trong đầu người bản xứ khi dùng '${cleanRel}'...",
  "nuance": "Sắc thái, mức độ trang trọng, cảm xúc và hàm ý của '${cleanRel}'...",
  "spatialTemporal": "Phạm vi không gian và chiều kích thời gian của '${cleanRel}'...",
  "usageContext": "Ngữ cảnh sử dụng, collocations tiêu biểu và ví dụ thực tế cho '${cleanRel}'..."
}
Do NOT include markdown fences, backticks, or extra text outside the JSON object.`;

    const aiResult = await runMindMapJsonAI<RawRelatedWordPayload>({
      prompt,
      cloudflareSystemPrompt:
        'You are an expert English-Vietnamese lexicographer. Output strictly a valid raw JSON object.',
      isValid: (p): p is RawRelatedWordPayload =>
        Boolean(p && p.relationshipToMain && p.basicDefinition && p.nativeMindset && p.nuance && p.usageContext),
      logPrefix: 'MindMap AnalyzeRelated',
      userId: effectiveUserId,
      userEmail: effectiveEmail,
      guestId: effectiveGuestId,
    });

    if (aiResult) {
      const normalized = normalizeRelatedWordPayload(aiResult.payload, {
        mainWord: cleanMain,
        relatedWord: cleanRel,
        fallback: localFallback,
        provider: aiResult.provider,
        model: aiResult.model,
      });
      return NextResponse.json({
        success: true,
        analysis: normalized,
        provider: aiResult.provider,
        model: aiResult.model,
        isFallback: aiResult.provider === 'cloudflare',
        ...(aiResult.provider === 'cloudflare'
          ? { fallbackReason: 'Đã tự động chuyển sang mô hình Cloudflare Workers AI dự phòng.' }
          : {}),
      });
    }

    const fallbackData = await generateSmartRelatedFallback({
      mainWord: cleanMain,
      relatedWord: cleanRel,
      mainWordObj,
      relatedWordObj,
      mainContext,
      relatedNote,
    });

    return NextResponse.json({
      success: true,
      analysis: fallbackData,
      provider: fallbackData.provider,
      isFallback: true,
      fallbackReason:
        'Dịch vụ AI trực tuyến tạm thời bận, hệ thống hiển thị dữ liệu phân tích từ kho từ vựng.',
    });
  } catch (error: unknown) {
    console.error('API /api/mind-map/analyze-related error:', error);
    return NextResponse.json(
      { error: 'Không thể phân tích từ liên quan lúc này. Vui lòng thử lại sau.' },
      { status: 500 }
    );
  }
}
