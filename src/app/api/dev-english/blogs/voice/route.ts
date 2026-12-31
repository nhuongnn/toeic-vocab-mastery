import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';
import { getGeminiApiKey } from '@/lib/ai/gemini-provider';
import { openTurn } from '@/lib/dev-english/blog/ai-server';
import { SAMPLE_RATE } from '@/lib/dev-english/blog/sound';
import { readVoiceRequest, type Accent, type Gender, type SpokenLanguage, type VoiceOption } from '@/lib/dev-english/blog/speech';

/** Seconds. */
export const maxDuration = 180;
const TIMEOUT_MS = 170_000;
interface Model {
  name: string;
  /** Before 3.8 a model refuses style annotations, a chosen format and the Voice Library. */
  isOld?: boolean;
}
/** All are free on the free plan, each with a limit of its own. The best one comes first. */
const MODELS: Model[] = [{ name: 'gemini-3.8-flash-tts' }, { name: 'gemini-3.8-flash-lite-tts' }, { name: 'gemini-3.1-flash-tts-preview', isOld: true }];
/**
 * Natives from the Voice Library (GET /v1beta/voices) where it says where they come from. The Vietnamese ones there
 * have no region, so the usual voices are asked for the accent instead.
 */
const USUAL: Record<Gender, string> = { female: 'Kore', male: 'Charon' };
const NATIVES: Partial<Record<Accent, Record<Gender, string>>> = {
  gb: { female: 'en-gb-podcaster-3', male: 'en-gb-podcaster-4' },
  au: { female: 'en-au-podcaster-1', male: 'en-au-podcaster-3' },
  in: { female: 'en-in-storyteller-8', male: 'en-in-storyteller-2' },
};
/** Named in every request, or the accent changes between one part of the article and the next. */
const ACCENT_STYLES: Record<Accent, string> = {
  north: 'native Vietnamese narrator with a Northern (Hanoi) accent',
  central: 'native Vietnamese narrator with a Central Vietnamese (Hue) accent, with the tones of Hue',
  south: 'native Vietnamese narrator with a Southern (Saigon) accent',
  us: 'narrator with a General American accent',
  gb: 'narrator with a British accent',
  au: 'narrator with an Australian accent',
  in: 'narrator with an Indian English accent',
};

const getStyle = (lang: SpokenLanguage, { accent }: VoiceOption) =>
  `calm, clear ${ACCENT_STYLES[accent]}, reading an engineering article to a colleague at a natural pace${lang === 'vi' ? ', English technical terms pronounced in English' : ''}`;

/** For a model that only takes text. The headings keep it from reading the notes aloud. */
const addNotes = (text: string, style: string) => `Read the transcript aloud. Do not read these notes.\n\n### NOTES\nVoice: ${style}.\n\n### TRANSCRIPT\n${text}`;

async function* streamVoice(ai: GoogleGenAI, { name, isOld }: Model, speaker: string, { lang, text, voice }: { lang: SpokenLanguage; text: string; voice: VoiceOption }, signal: AbortSignal): AsyncGenerator<Uint8Array, void> {
  const style = getStyle(lang, voice);
  const events = await ai.interactions.create(
    {
      model: name,
      store: false,
      stream: true,
      input: [{ type: 'user_input', content: [isOld ? { type: 'text', text: addNotes(text, style) } : { type: 'text', text, annotations: [{ type: 'speech_metadata', style }] }] }],
      // The old model streams the same format without being asked.
      response_format: isOld ? { type: 'audio' } : { type: 'audio', mime_type: 'audio/l16', sample_rate: SAMPLE_RATE },
      generation_config: { speech_config: [{ voice: speaker }] },
    },
    { timeout: TIMEOUT_MS, maxRetries: 0, signal }
  );
  let isComplete = false;
  for await (const event of events) {
    if (event.event_type === 'step.delta' && event.delta.type === 'audio' && event.delta.data) yield Buffer.from(event.delta.data, 'base64');
    if (event.event_type === 'interaction.completed') isComplete = event.interaction.status === 'completed';
  }
  // Otherwise the page would keep half a text as if it were all of it.
  if (!isComplete) throw new Error('the sound broke off');
}

/**
 * Reads one part of an article aloud. The sound is sent while it is being made, as bare samples: 16 bits,
 * SAMPLE_RATE a second, one channel. The first part counts as an AI turn, the others belong to it.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const asked = readVoiceRequest(body);
  if (!asked) return NextResponse.json({ error: 'Đoạn này không đọc được.' }, { status: 400 });
  const turn = await openTurn(body, { isContinued: asked.isContinued });
  if (turn instanceof NextResponse) return turn;

  const ai = new GoogleGenAI({ apiKey: getGeminiApiKey() });
  let isLimited = false;
  const { accent, gender } = asked.voice;
  const native = NATIVES[accent]?.[gender];
  const attempts = MODELS.flatMap((model) => [...(native && !model.isOld ? [native] : []), USUAL[gender]].map((speaker) => ({ model, speaker })));
  const failed = new Set<string>();
  for (const { model, speaker } of attempts) {
    // The usual voice only helps when the native one was not accepted.
    if (failed.has(model.name)) continue;
    try {
      const sound = streamVoice(ai, model, speaker, asked, AbortSignal.any([request.signal, AbortSignal.timeout(TIMEOUT_MS)]));
      // A refusal shows up here, while there is still another model to ask.
      const first = await sound.next();
      if (first.done) throw new Error('no sound in the answer');
      turn.done();
      const stream = new ReadableStream<Uint8Array>({
        start: (controller) => controller.enqueue(first.value),
        async pull(controller) {
          const { done, value } = await sound.next();
          if (done) controller.close();
          else controller.enqueue(value);
        },
        cancel: () => void sound.return(),
      });
      return new Response(stream, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' } });
    } catch (err) {
      const { status } = err as { status?: number };
      isLimited ||= status === 429;
      if (status !== 400 && status !== 404) failed.add(model.name);
      console.warn(`[Dev English] ${model.name} (${speaker}) could not read:`, err instanceof Error ? err.message : err);
    }
  }
  return isLimited
    ? NextResponse.json({ error: 'Giọng AI miễn phí đã hết lượt lúc này.' }, { status: 429 })
    : NextResponse.json({ error: 'Giọng AI đang bận.' }, { status: 502 });
}
