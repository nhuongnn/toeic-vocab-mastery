import { NextResponse } from 'next/server';
import {
  isGeminiConfigured,
  getGeminiModel,
  generateContentGemini,
} from '@/lib/ai/gemini-provider';
import {
  isCloudflareChatConfigured,
  getCloudflareChatModel,
  generateContentCloudflare,
} from '@/lib/ai/cloudflare-provider';
import {
  canUseProvider,
  checkUserAIQuota,
  recordUserAIUsage,
} from '@/lib/ai/system-ai-settings';
import { allVocabularyWords, getWordById } from '@/data/vocabulary';
import { getBaseFormInfo } from '@/lib/dictionary';
import { translateViaMyMemory } from '@/lib/translate-server';
import { VocabularyWord } from '@/types/vocabulary';
import {
  buildLocalSynonymComparison,
  normalizeSynonymComparisonPayload,
  RawSynonymComparisonPayload,
  SynonymComparisonData,
} from '@/lib/mind-map/synonymComparison';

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

function safeParseJsonObject<T>(str: string): T | null {
  try {
    let clean = str.trim();
    if (clean.startsWith('```json')) {
      clean = clean.replace(/^```json\s*/, '').replace(/```\s*$/, '').trim();
    } else if (clean.startsWith('```')) {
      clean = clean.replace(/^```\s*/, '').replace(/```\s*$/, '').trim();
    }
    const match = clean.match(/\{[\s\S]*\}/);
    if (match) {
      clean = match[0];
    }
    return JSON.parse(clean) as T;
  } catch {
    return null;
  }
}

function findVocabWord(wordText: string, wordId?: string): VocabularyWord | undefined {
  if (wordId) {
    const byId = getWordById(wordId);
    if (byId) return byId;
  }
  const rawLower = wordText.trim().toLowerCase();
  const baseLower = getBaseFormInfo(wordText).baseForm.trim().toLowerCase();
  return allVocabularyWords.find((w) => {
    const wl = w.word.toLowerCase();
    return wl === rawLower || wl === baseLower;
  });
}

function formatWordContextForPrompt(label: string, w: VocabularyWord): string {
  return `${label} ("${w.word}", ${w.partOfSpeech.join('/')}):
- Core Concept: ${w.deepMeaning.coreConcept}
- Spatial Context: ${w.deepMeaning.spatialContext}
- Temporal Context: ${w.deepMeaning.temporalContext}
- Nuance: ${w.deepMeaning.emotionalTone} | Formality: ${w.deepMeaning.formalityLevel} | Connotation: ${w.deepMeaning.connotation}
- Native Mindset: ${w.nativeMindset.howNativesThink} (Mental image: ${w.nativeMindset.mentalImage})
- When to use: ${w.nativeMindset.whenToUse}
- When NOT to use: ${w.nativeMindset.whenNotToUse}
- Collocations: ${w.examples.collocations.slice(0, 4).join(', ')}`;
}

async function fetchDictionaryHint(term: string): Promise<{
  definition?: string;
  example?: string;
  partOfSpeech?: string;
}> {
  const clean = term.trim().toLowerCase();
  if (!clean || clean.split(/\s+/).length > 2) return {};
  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`,
      { next: { revalidate: 86400 } }
    );
    if (!res.ok) return {};
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return {};
    const meanings = Array.isArray(data[0]?.meanings) ? data[0].meanings : [];
    for (const m of meanings) {
      const defs = Array.isArray(m.definitions) ? m.definitions : [];
      for (const d of defs) {
        if (d.definition) {
          return {
            definition: d.definition,
            example: d.example,
            partOfSpeech: m.partOfSpeech,
          };
        }
      }
    }
  } catch {
    // ignore external dictionary errors
  }
  return {};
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
    const dict = await fetchDictionaryHint(params.synonymWord);
    if (dict.definition && !synDefVi) {
      try {
        synDefVi = await translateViaMyMemory(dict.definition, 'en', 'vi');
      } catch {
        synDefVi = dict.definition;
      }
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

    const isValidPayload = (p: RawSynonymComparisonPayload | null): p is RawSynonymComparisonPayload =>
      Boolean(p && p.basicDefinition && p.nativeMindset && p.nuance && p.usageContext);

    const callGemini = async (): Promise<SynonymComparisonData | null> => {
      if (!canUseProvider('gemini') || !isGeminiConfigured()) return null;
      try {
        const rawText = await generateContentGemini({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            temperature: 0.35,
            responseMimeType: 'application/json',
          },
        });
        const parsed = safeParseJsonObject<RawSynonymComparisonPayload>(rawText);
        if (isValidPayload(parsed)) {
          recordUserAIUsage({
            userId: effectiveUserId,
            userEmail: effectiveEmail,
            guestId: effectiveGuestId,
            provider: 'gemini',
          });
          return normalizeSynonymComparisonPayload(parsed, {
            mainWord: cleanMain,
            synonymWord: cleanSyn,
            fallback: localFallback,
            provider: 'gemini',
            model: getGeminiModel(),
          });
        }
      } catch (err) {
        console.warn('[MindMap CompareSynonym] Gemini call failed:', err);
      }
      return null;
    };

    const callCloudflare = async (): Promise<SynonymComparisonData | null> => {
      if (!canUseProvider('cloudflare') || !isCloudflareChatConfigured()) return null;
      try {
        const rawText = await generateContentCloudflare(
          [{ role: 'user', content: prompt }],
          'You are an expert English-Vietnamese lexicographer. Output strictly a valid raw JSON object.',
          { maxTokens: 1400, timeoutMs: 30000 }
        );
        const parsed = safeParseJsonObject<RawSynonymComparisonPayload>(rawText);
        if (isValidPayload(parsed)) {
          recordUserAIUsage({
            userId: effectiveUserId,
            userEmail: effectiveEmail,
            guestId: effectiveGuestId,
            provider: 'cloudflare',
          });
          return normalizeSynonymComparisonPayload(parsed, {
            mainWord: cleanMain,
            synonymWord: cleanSyn,
            fallback: localFallback,
            provider: 'cloudflare',
            model: getCloudflareChatModel(),
          });
        }
      } catch (err) {
        console.warn('[MindMap CompareSynonym] Cloudflare call failed:', err);
      }
      return null;
    };

    const geminiResult = await callGemini();
    if (geminiResult) {
      return NextResponse.json({
        success: true,
        comparison: geminiResult,
        provider: 'gemini',
        model: geminiResult.model,
        isFallback: false,
      });
    }

    const cfResult = await callCloudflare();
    if (cfResult) {
      return NextResponse.json({
        success: true,
        comparison: cfResult,
        provider: 'cloudflare',
        model: cfResult.model,
        isFallback: true,
        fallbackReason: 'Đã tự động chuyển sang mô hình Cloudflare Workers AI dự phòng.',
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
