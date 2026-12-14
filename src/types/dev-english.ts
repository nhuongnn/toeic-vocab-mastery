import type { SRSCard } from '@/types/progress';

/** One thing to learn: a word, a chunk such as "end up", or a sentence frame. */
export interface DevItem {
  id: string;
  text: string;
  meaningVi: string;
  /** When a developer would actually say it. */
  useWhenVi: string;
  /** Natural sentence with the target wrapped in [[ ]], e.g. "[[It turns out]] the token expired." */
  example: string;
  exampleVi: string;
  /** Regex source (case-insensitive) that finds the item in any inflected form. */
  match: string;
  /** Other answers accepted when typing the missing part of the example. */
  alsoAccept?: string[];
  /** How it sounds at natural speed, when that differs from the spelling. */
  soundsLikeVi?: string;
}

export interface ClipLine {
  text: string;
  /** Seconds from the start of the episode. */
  start: number;
  end: number;
  /** Used for dictation. Only lines that two independent transcriptions agree on. */
  dictation?: boolean;
  /** The speaker swallows part of this line, so the text may not be exact. */
  unclear?: boolean;
}

export interface ListeningClip {
  id: string;
  titleVi: string;
  speaker: string;
  show: string;
  episodeUrl: string;
  audioUrl: string;
  /** Constant bitrate of the episode, used to find the clip inside the file. */
  kbps: number;
  wordsPerMinute: number;
  lines: ClipLine[];
  /** Model answer for "what was it about?". */
  gistEn: string;
  gistVi: string;
  glossary: { term: string; meaningVi: string }[];
}

export interface GrammarDrill {
  id: string;
  cueVi: string;
  /** Sentence with one or more blanks written as ___ */
  sentence: string;
  /** Accepted answers for each blank, in order. */
  blanks: string[][];
  whyVi: string;
}

export interface ChatPartner {
  name: string;
  roleVi: string;
  accent: 'en-US' | 'en-GB' | 'en-AU';
}

export interface ChatScenario {
  mode: 'text' | 'voice';
  partner: ChatPartner;
  /** The situation shown to the learner. */
  briefVi: string;
  /** The same situation for the AI. */
  briefForAi: string;
  /** Number of learner messages to aim for. */
  goalTurns: number;
  /**
   * The first line always opens the chat. The rest are used in order when the AI is unavailable or
   * the daily limit is reached, so each must make sense after any answer.
   */
  scripted: { partner: string; sampleReply: string }[];
}

export interface DevSession {
  id: string;
  week: number;
  day: number;
  titleVi: string;
  goalVi: string;
  clip: ListeningClip;
  itemIds: string[];
  grammar: {
    titleVi: string;
    ruleVi: string;
    examples: { en: string; vi: string }[];
    drills: GrammarDrill[];
  };
  chat: ChatScenario;
}

export type ErrorType =
  | 'tense'
  | 'question'
  | 'verb-form'
  | 'agreement'
  | 'article'
  | 'preposition'
  | 'word-choice'
  | 'word-order'
  | 'other';

export interface Correction {
  fixed: string;
  whyVi: string;
  errorType: ErrorType;
}

export interface DevChatMessage {
  id: string;
  from: 'partner' | 'me';
  text: string;
  correction?: Correction | null;
  /** The learner marked the correction as wrong. */
  dismissed?: boolean;
  /** Voice mode: the learner opened the text of this message. */
  revealed?: boolean;
  /** Seconds the learner took to answer. */
  replySeconds?: number;
}

export type MissReason = 'new-word' | 'reduced-sound' | 'too-fast';

export interface SessionRecord {
  status: 'started' | 'done';
  step: number;
  updatedAt: string;
  gist?: string;
  /** Keyed by line index. */
  dictation: Record<string, { input: string; correct: number; total: number; reason?: MissReason }>;
  relisten?: 'most' | 'half' | 'little';
  typedItems: Record<string, boolean>;
  drills: Record<string, boolean>;
  chat: DevChatMessage[];
  chatEnded?: boolean;
  retyped: Record<string, boolean>;
}

export interface DevEnglishProgress {
  version: 1;
  /** Keyed by "<itemId>#listen" or "<itemId>#type". */
  cards: Record<string, SRSCard>;
  sessions: Record<string, SessionRecord>;
  updatedAt: string;
}

export interface ChatTurnResponse {
  reply: string;
  correction: Correction | null;
  source: 'ai' | 'scripted';
  noticeVi?: string;
}
