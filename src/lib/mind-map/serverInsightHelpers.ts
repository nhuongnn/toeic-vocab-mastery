import { allVocabularyWords, getWordById } from '@/data/vocabulary';
import { getBaseFormInfo } from '@/lib/dictionary';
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
import { canUseProvider, recordUserAIUsage } from '@/lib/ai/system-ai-settings';
import { translateViaMyMemory } from '@/lib/translate-server';
import { VocabularyWord } from '@/types/vocabulary';

export function safeParseJsonObject<T>(str: string): T | null {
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

export function findVocabWord(wordText: string, wordId?: string): VocabularyWord | undefined {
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

export function formatWordContextForPrompt(label: string, w: VocabularyWord): string {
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

export async function fetchDictionaryHintVi(term: string): Promise<{
  definitionVi?: string;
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
          let definitionVi: string = d.definition;
          try {
            definitionVi = await translateViaMyMemory(d.definition, 'en', 'vi');
          } catch {
            // keep English definition fallback
          }
          return {
            definitionVi,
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

export async function runMindMapJsonAI<TPayload>(params: {
  prompt: string;
  cloudflareSystemPrompt: string;
  isValid: (parsed: TPayload | null) => parsed is TPayload;
  logPrefix: string;
  userId?: string;
  userEmail?: string;
  guestId?: string;
  cloudflareMaxTokens?: number;
}): Promise<
  | { provider: 'gemini' | 'cloudflare'; model: string; payload: TPayload }
  | null
> {
  const {
    prompt,
    cloudflareSystemPrompt,
    isValid,
    logPrefix,
    userId,
    userEmail,
    guestId,
    cloudflareMaxTokens = 1400,
  } = params;

  if (canUseProvider('gemini') && isGeminiConfigured()) {
    try {
      const rawText = await generateContentGemini({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          temperature: 0.35,
          responseMimeType: 'application/json',
        },
      });
      const parsed = safeParseJsonObject<TPayload>(rawText);
      if (isValid(parsed)) {
        recordUserAIUsage({ userId, userEmail, guestId, provider: 'gemini' });
        return {
          provider: 'gemini',
          model: getGeminiModel(),
          payload: parsed,
        };
      }
    } catch (err) {
      console.warn(`[${logPrefix}] Gemini call failed:`, err);
    }
  }

  if (canUseProvider('cloudflare') && isCloudflareChatConfigured()) {
    try {
      const rawText = await generateContentCloudflare(
        [{ role: 'user', content: prompt }],
        cloudflareSystemPrompt,
        { maxTokens: cloudflareMaxTokens, timeoutMs: 30000 }
      );
      const parsed = safeParseJsonObject<TPayload>(rawText);
      if (isValid(parsed)) {
        recordUserAIUsage({ userId, userEmail, guestId, provider: 'cloudflare' });
        return {
          provider: 'cloudflare',
          model: getCloudflareChatModel(),
          payload: parsed,
        };
      }
    } catch (err) {
      console.warn(`[${logPrefix}] Cloudflare call failed:`, err);
    }
  }

  return null;
}
