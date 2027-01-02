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

/** The question after the first listen: what happened? */
export interface GistQuestion {
  options: string[];
  /** Index of the right option. */
  answer: number;
}

/** A short conversation read by the app's own voices. It comes before the podcast and is much easier. */
export interface ListeningDialogue {
  titleVi: string;
  speakers: [DialogueSpeaker, DialogueSpeaker];
  lines: DialogueLine[];
  gist: GistQuestion;
}

export interface DialogueSpeaker {
  name: string;
  accent: ChatPartner['accent'];
}

export interface DialogueLine {
  /** Index into speakers. */
  speaker: 0 | 1;
  /** Words the learner types while listening are wrapped in [[ ]]. */
  text: string;
  vi: string;
}

export interface ClipLine {
  /** Words the learner types are wrapped in [[ ]]. Only in lines that two transcriptions agree on. */
  text: string;
  /** Seconds from the start of the episode. */
  start: number;
  end: number;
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
  gist: GistQuestion;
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

/** One rule, a few examples, then sentences to complete. */
export interface GrammarLesson {
  titleVi: string;
  ruleVi: string;
  examples: { en: string; vi: string }[];
  drills: GrammarDrill[];
}

/** Mistakes that keep coming back in the learner's own chats. */
export type MistakeTopicId = 'be' | 'article' | 'past';

export interface MistakeTopic extends GrammarLesson {
  id: MistakeTopicId;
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
  dialogue: ListeningDialogue;
  /** Optional challenge after the dialogue. Left out when no real recording is slow enough. */
  clip?: ListeningClip;
  itemIds: string[];
  grammar: GrammarLesson;
  chat: ChatScenario;
}

export type ErrorType =
  | 'missing-be'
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
  /** The learner's sentence with only the mistakes repaired. */
  fixed: string;
  /** How a native developer would say it, when that differs from the repaired sentence. */
  natural?: string;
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
  /** The learner read this message in a voice chat instead of only hearing it. */
  revealed?: boolean;
  /** Seconds the learner took to answer. */
  replySeconds?: number;
}

export type MissReason = 'new-word' | 'reduced-sound' | 'too-fast';

export type ListeningSource = 'dialogue' | 'podcast';

export interface GapAnswer {
  typed: string[];
  correct: number;
  total: number;
  /** Answered only after hearing the line slowed down. */
  slow?: boolean;
  /** The first letters were shown before answering. */
  hinted?: boolean;
  reason?: MissReason;
}

export interface ListeningResult {
  /** Index of the chosen option, or -1 for "could not tell". */
  gist?: number;
  /** Answered only after hearing it slowed down. */
  gistSlow?: boolean;
  /** Keyed by line index. */
  gaps: Record<string, GapAnswer>;
  relisten?: 'most' | 'half' | 'little';
}

export interface SessionRecord {
  status: 'started' | 'done';
  step: number;
  updatedAt: string;
  listening: Partial<Record<ListeningSource, ListeningResult>>;
  typedItems: Record<string, boolean>;
  drills: Record<string, boolean>;
  chat: DevChatMessage[];
  chatEnded?: boolean;
  retyped: Record<string, boolean>;
}

export interface DevEnglishProgress {
  version: 1;
  /** Keyed by "<itemId>#type". */
  cards: Record<string, SRSCard>;
  sessions: Record<string, SessionRecord>;
  /** Last answer to each sentence of the mistake lessons. */
  mistakeDrills: Record<string, boolean>;
  /** Saved from videos, keyed by item id. */
  notes: Record<string, VideoNote>;
  /** Watched videos, keyed by YouTube id. */
  videos: Record<string, VideoRecord>;
  /** Added by the learner, keyed by YouTube channel id. An entry for a built-in channel means it was deleted. */
  channels: Record<string, AddedChannel>;
  /** Added by the learner, keyed by the address the posts are read from. A removed built-in blog stays here as such. */
  blogs: Record<string, FollowedBlog>;
  /** Podcast episodes the learner opened, keyed by episode id. */
  podcasts: Record<string, VideoRecord>;
  updatedAt: string;
}

export interface ChatTurnResponse {
  reply: string;
  correction: Correction | null;
  source: 'ai' | 'scripted';
  noticeVi?: string;
}

/** One caption sentence of a video. */
export interface VideoLine {
  text: string;
  /** Seconds from the start of the video. */
  start: number;
  end: number;
}

export interface VideoTranscript {
  videoId: string;
  title: string;
  author: string;
  /** Seconds. 0 when unknown. */
  duration: number;
  /** "auto" captions are made by YouTube and "ai" ones by Gemini: both can be wrong. "pasted" ones came from the learner. */
  source: 'manual' | 'auto' | 'ai' | 'pasted';
  lines: VideoLine[];
}

/** The same content in both languages. */
export interface Summary {
  en: string;
  vi: string;
}

/** Words, set phrases, sentence frames such as "rather than + V-ing", and grammar. */
export type StudyKind = 'word' | 'phrase' | 'pattern' | 'grammar';

/** English worth learning from an article. */
export interface StudyItem {
  kind: StudyKind;
  /** English, except for grammar, whose name is Vietnamese. */
  title: string;
  meaningVi: string;
  /** When native speakers use it, and what to watch out for. */
  useVi: string;
  /** The pieces of the article that are this item, word for word. "..." stands for words in between. */
  found: string[];
  /** How often it occurs and some of the sentences, to be shown when the original is not at hand. */
  count?: number;
  examples?: StudyPlace[];
}

/** A place in a sentence where an item occurs. */
export interface StudyPlace {
  before: string;
  target: string;
  after: string;
}

export interface VideoSummary {
  overall?: Summary;
  /** Keyed by the times of the part, as getOwnKey writes them. */
  parts: Record<string, Summary>;
}

export type VideoNoteKind = 'phrase' | 'grammar';

/** Something saved from a video. It is reviewed exactly like a phrase of the lessons. */
export interface VideoNote extends DevItem {
  kind: VideoNoteKind;
  /** YouTube id, or the id of a podcast episode. */
  videoId: string;
  videoTitle: string;
  /** Seconds, so the original sentence can be heard again. */
  start: number;
  end: number;
  createdAt: string;
}

export type Understood = NonNullable<ListeningResult['relisten']>;

/** Practice of one part of a video, about a minute long. */
export interface VideoPartRecord {
  /** How much was understood before and after the work on it. */
  before?: Understood;
  after?: Understood;
  heard?: number;
  gaps?: number;
}

/** A YouTube channel the learner added to the list. */
export interface AddedChannel {
  name: string;
  addedAt: string;
}

/** An engineering blog the learner added, or a built-in one they removed. */
export interface FollowedBlog {
  name: string;
  /** The page people read. */
  url: string;
  addedAt: string;
  removed?: true;
}

export interface BlogPost {
  url: string;
  title: string;
  /** ISO time, or empty when the blog does not say. */
  publishedAt: string;
  excerpt: string;
}

/** A post in a list of several blogs. */
export interface LatestPost extends BlogPost {
  blogId: string;
}

export interface LatestPage {
  posts: LatestPost[];
  total: number;
  /** Blogs that could not be asked for new posts. */
  missing?: string[];
  /** The newest post of each blog, so those that post rarely are seen too. Only on the first page. */
  newest?: LatestPost[];
}

/** A piece of an article. Text is Markdown. Code and images are never sent to be translated. */
export type ArticleBlock =
  | { type: 'text'; md: string }
  | { type: 'code'; code: string }
  | { type: 'image'; src: string; alt: string };

export interface BlogArticle {
  /** Empty for a pasted article without a link. */
  url: string;
  title: string;
  author: string;
  site: string;
  publishedAt: string;
  blocks: ArticleBlock[];
}

/** An article whose original cannot be read now. All its text is Vietnamese, and there are no blocks when it was never translated. */
export interface TranslatedArticle {
  article: BlogArticle;
  summary?: Summary;
  study?: StudyItem[];
}

export interface ArticleMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface VideoRecord {
  title: string;
  author: string;
  /** Where the learner stopped, in seconds. */
  time: number;
  duration: number;
  /** Keyed by the index of the part, or by its times for a part the learner chose: see own-parts.ts. */
  parts: Record<string, VideoPartRecord>;
  /** The learner marked it as one to work on. */
  learning?: boolean;
  updatedAt: string;
}

export interface FeedVideo {
  id: string;
  title: string;
  author: string;
  publishedAt: string;
}

export interface Episode {
  /** "<show>/<episode>", see src/lib/dev-english/podcast/episodes.ts. */
  id: string;
  title: string;
  /** Name of the show. */
  show: string;
  publishedAt: string;
  /** Seconds. 0 when the feed does not say. */
  duration: number;
  /** Start of the description. */
  excerpt: string;
  /** The page people read. */
  url: string;
  audioUrl: string;
}

/** An episode is written down a few minutes at a time, from the start. */
export interface PodcastTranscript extends VideoTranscript {
  /** Written down up to here, in seconds. */
  reached: number;
  done: boolean;
}

/** How far the captions of an episode go. */
export type PodcastCaptions = Record<string, Pick<PodcastTranscript, 'reached' | 'done'>>;

export interface SavedVideo {
  id: string;
  title: string;
  author: string;
  duration: number;
  bytes: number;
  savedAt: string;
}

export interface VideoDownload {
  id: string;
  title: string;
  /** 0 to 100. */
  percent: number;
  status: 'running' | 'failed';
  errorVi?: string;
}

export interface VideoLibrary {
  /** False on the deployed site: files are only kept by the app running on the learner's own machine. */
  enabled: boolean;
  /** The programs that download are installed. */
  ready: boolean;
  saved: SavedVideo[];
  downloads: VideoDownload[];
}

export interface VideoExplanation {
  meaningVi: string;
  useWhenVi: string;
  exampleVi: string;
}
