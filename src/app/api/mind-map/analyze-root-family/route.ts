import { NextResponse } from 'next/server';
import { checkUserAIQuota } from '@/lib/ai/system-ai-settings';
import { VocabularyWord } from '@/types/vocabulary';
import {
  buildLocalRootFamilyInsight,
  normalizeRootFamilyPayload,
  RawRootFamilyPayload,
} from '@/lib/mind-map/rootFamilyInsight';
import { findVocabWord, runMindMapJsonAI } from '@/lib/mind-map/serverInsightHelpers';

interface RequestBody {
  rootKey: string;
  rootLabel?: string;
  origin?: string;
  rootMeaning?: string;
  memberWordIds?: string[];
  memberWordLabels?: string[];
  userId?: string;
  userEmail?: string;
  guestId?: string;
}

function resolveMemberWords(
  memberWordIds: string[] = [],
  memberWordLabels: string[] = []
): VocabularyWord[] {
  const seenIds = new Set<string>();
  const resolved: VocabularyWord[] = [];

  for (const id of memberWordIds) {
    const found = findVocabWord('', id);
    if (found && !seenIds.has(found.id)) {
      seenIds.add(found.id);
      resolved.push(found);
    }
  }

  for (const label of memberWordLabels) {
    if (resolved.length >= 24) break;
    const found = findVocabWord(label);
    if (found && !seenIds.has(found.id)) {
      seenIds.add(found.id);
      resolved.push(found);
    }
  }

  return resolved;
}

function formatFamilyContextForPrompt(memberWords: VocabularyWord[]): string {
  return memberWords
    .slice(0, 14)
    .map((w) => {
      const pos = w.partOfSpeech.join('/');
      const rootInfo = w.etymology?.rootWord
        ? `${w.etymology.rootWord} (${w.etymology.rootMeaning || ''})`
        : '';
      return `- ${w.word} (${pos}): root=${rootInfo} | concept="${w.deepMeaning.coreConcept}" | nativeMindset="${w.nativeMindset.howNativesThink}"`;
    })
    .join('\n');
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as RequestBody;
    const {
      rootKey,
      rootLabel,
      origin = 'Classical',
      rootMeaning = '',
      memberWordIds = [],
      memberWordLabels = [],
      userId,
      userEmail,
      guestId,
    } = body;

    if (!rootKey?.trim()) {
      return NextResponse.json(
        { error: 'Vui lòng cung cấp gốc từ để phân tích.' },
        { status: 400 }
      );
    }

    const cleanRootKey = rootKey.trim();
    const cleanRootLabel = rootLabel?.trim() || `${cleanRootKey}-`;
    const cleanOrigin = origin.trim() || 'Classical';
    const cleanMeaning = rootMeaning.trim() || cleanRootKey;

    const memberWords = resolveMemberWords(memberWordIds, memberWordLabels);
    const localFallback = buildLocalRootFamilyInsight({
      rootKey: cleanRootKey,
      rootLabel: cleanRootLabel,
      origin: cleanOrigin,
      rootMeaning: cleanMeaning,
      memberWords,
      fallbackLabels: memberWordLabels,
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
      return NextResponse.json({
        success: true,
        insight: localFallback,
        provider: localFallback.provider,
        isFallback: true,
        fallbackReason: quotaCheck.reason || 'Hạn mức AI hôm nay đã đạt giới hạn.',
      });
    }

    const wordListSummary =
      memberWords.length > 0
        ? formatFamilyContextForPrompt(memberWords)
        : memberWordLabels.slice(0, 14).map((l) => `- ${l}`).join('\n');

    const prompt = `You are a bilingual (Vietnamese & English) Cognitive Linguistics & Etymology specialist for Business English and TOEIC learners.
Analyze the root family "${cleanRootKey}" (Origin: ${cleanOrigin}, Root Meaning: "${cleanMeaning}") in clear, natural, insightful Vietnamese (keep English words, prefixes/suffixes, and brief collocations in English).

Member words currently shown in this Root Family Mind Map:
${wordListSummary || '(no member words listed)'}

Explain how NATIVE ENGLISH SPEAKERS conceptualize words belonging to this root family and organize the core meaning facets:
1. "coreMentalModel": The single central mental model/image in native speakers' minds when encountering "${cleanRootKey}" (and how it contrasts with everyday Germanic words if relevant, e.g. register/precision).
2. "nativeMindset": How native speakers feel the nuance, register, and real-world business/TOEIC/daily usage across words in this family.
3. "coreFacets": An array of 3 to 4 core meaning facets / morphological branches built from the actual member words above. Each item must have:
   - "title": Short Vietnamese heading for the meaning facet
   - "patternHint": Prefix/suffix pattern (e.g. "pro- / ef- + fect/fic")
   - "explanation": Clear Vietnamese explanation of how this facet extends the core root meaning
   - "examples": Array of 2 to 5 concrete English words from the member list above belonging to this facet
4. "learningTip": A practical, memorable decoding formula in Vietnamese so learners can recognize unfamiliar words in this family at a glance.

Output strictly a single valid JSON object matching this exact schema:
{
  "coreMentalModel": "...",
  "nativeMindset": "...",
  "coreFacets": [
    {
      "title": "...",
      "patternHint": "...",
      "explanation": "...",
      "examples": ["word1", "word2"]
    }
  ],
  "learningTip": "..."
}
Do NOT include markdown fences, backticks, or extra text outside the JSON object.`;

    const aiResult = await runMindMapJsonAI<RawRootFamilyPayload>({
      prompt,
      cloudflareSystemPrompt:
        'You are an expert English-Vietnamese cognitive linguist and etymologist. Output strictly a valid raw JSON object.',
      isValid: (p): p is RawRootFamilyPayload =>
        Boolean(
          p &&
            p.coreMentalModel &&
            p.nativeMindset &&
            Array.isArray(p.coreFacets) &&
            p.coreFacets.length > 0 &&
            p.learningTip
        ),
      logPrefix: 'MindMap AnalyzeRootFamily',
      userId: effectiveUserId,
      userEmail: effectiveEmail,
      guestId: effectiveGuestId,
    });

    if (aiResult) {
      const normalized = normalizeRootFamilyPayload(aiResult.payload, {
        fallback: localFallback,
        provider: aiResult.provider,
        model: aiResult.model,
      });
      return NextResponse.json({
        success: true,
        insight: normalized,
        provider: aiResult.provider,
        model: aiResult.model,
        isFallback: aiResult.provider === 'cloudflare',
        ...(aiResult.provider === 'cloudflare'
          ? { fallbackReason: 'Đã tự động chuyển sang mô hình Cloudflare Workers AI dự phòng.' }
          : {}),
      });
    }

    return NextResponse.json({
      success: true,
      insight: localFallback,
      provider: localFallback.provider,
      isFallback: true,
      fallbackReason:
        'Dịch vụ AI trực tuyến tạm thời bận, hệ thống hiển thị phân tích từ dữ liệu từ vựng.',
    });
  } catch (error: unknown) {
    console.error('API /api/mind-map/analyze-root-family error:', error);
    return NextResponse.json(
      { error: 'Không thể phân tích họ gốc từ lúc này. Vui lòng thử lại sau.' },
      { status: 500 }
    );
  }
}
