import { VocabularyWord } from '@/types/vocabulary';

export interface RootFamily {
  root: string;
  rootMeaning: string;
  origin: string;
  words: string[]; // VocabularyWord.id[]
}

interface RootStemDef {
  stem: string;
  /** Matches unambiguous classical Latin/Greek forms across rootWord and rootMeaning. */
  classicalPattern: RegExp;
  /** Matches shorter/compound stems only inside rootWord outside parenthetical glosses. */
  rootHeadPattern?: RegExp;
  meaning: string;
  origin: string;
}

/**
 * Strips combining diacritics/macrons (e.g. ē -> e, ā -> a) for consistent stem matching.
 */
function foldDiacritics(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Strips parenthetical and bracketed English glosses from `etymology.rootWord`
 * so words like "mercatus (trade, marketplace)" do not falsely match "mark".
 */
function extractRootHead(rootWord: string): string {
  return foldDiacritics(rootWord)
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeOrigin(rawOrigin?: string): string {
  const s = (rawOrigin || '').trim().replace(/\.+$/, '');
  if (!s) return 'Latin/Greek';
  if (s.length <= 24 && !/[()'"]/.test(s)) return s;
  const parts: string[] = [];
  if (/greek/i.test(s)) parts.push('Greek');
  if (/latin/i.test(s)) parts.push('Latin');
  if (/french|anglo-norman/i.test(s)) parts.push('French');
  if (/italian/i.test(s)) parts.push('Italian');
  if (/german|old english|old norse/i.test(s)) parts.push('Germanic');
  return parts.slice(0, 2).join(' / ') || 'Classical';
}

function cleanExactRootKey(rawRootWord: string): string {
  return extractRootHead(rawRootWord)
    .toLowerCase()
    .replace(
      /^(latin|greek|ancient greek|old french|middle french|french|italian|old english|medieval latin|late latin|classical latin)\s+/i,
      ''
    )
    .replace(/^['"*]+|['"*.]+$/g, '')
    .trim();
}

// Common classical Latin/Greek root stems to group related words without English-gloss false positives
const CLASSICAL_STEMS: RootStemDef[] = [
  {
    stem: 'port',
    classicalPattern: /\b(ap|com|de|ex|im|op|re|sup|trans)?port(are|ari|atus|atum|atio|afoglio|us)\b|\bporte\b/i,
    rootHeadPattern: /\b(air|pass|sea|sup|re|ex|im|trans)?port(able|er)?\b/i,
    meaning: 'to carry, bring',
    origin: 'Latin',
  },
  {
    stem: 'duc / duct',
    classicalPattern: /\b(ab|ad|con|de|e|in|intro|pro|re|se|trans)?duc(ere|i|tus|tum|tio)\b/i,
    rootHeadPattern: /\b(ab|ad|con|de|e|in|intro|pro|re|se|trans)?duct(ion|ive|or)?\b/i,
    meaning: 'to lead, guide',
    origin: 'Latin',
  },
  {
    stem: 'mit / miss',
    classicalPattern: /\b(ad|com|de|dis|e|inter|o|per|pro|re|sub|trans)?mit(tere|tend[a-z]*)\b|\b(ad|com|de|dis|e|inter|o|per|pro|re|sub|trans)?miss(us|um|a|io)\b|\bmessagier\b/i,
    rootHeadPattern: /\b(ad|com|de|dis|e|inter|o|per|pro|re|sub|trans)?mit\b|\b(com|sub|per|re|trans|ad|e|o)mission\b|\bmessag(e|er)\b/i,
    meaning: 'to send, let go',
    origin: 'Latin',
  },
  {
    stem: 'ced / cess',
    classicalPattern: /\b(ac|ante|con|de|ex|inter|prae|pre|pro|re|se|suc)?ced(ere|ens)\b|\b(ac|ante|con|de|ex|inter|prae|pre|pro|re|se|suc)?cess(us|um|io)\b/i,
    rootHeadPattern: /\b(ac|con|de|ex|inter|pre|pro|re|se|suc)(cede|cess(ion)?)\b/i,
    meaning: 'to go, yield',
    origin: 'Latin',
  },
  {
    stem: 'spect / spic',
    classicalPattern: /\b(a|circum|con|de|ex|in|per|pro|re|retro|su)?spect(are|us|um|io|ivus)\b|\b(a|con|de|in|per|pro|su)?spic(ere|i[a-z]*)\b/i,
    rootHeadPattern: /\b(a|con|ex|in|per|pro|re|retro|su)spect\b/i,
    meaning: 'to look, see',
    origin: 'Latin',
  },
  {
    stem: 'vid / vis',
    // Exclude "*videre" used for PIE *weidh- in dividere ("to separate", not "to see")
    classicalPattern: /(?<!\*)\b(e|in|prae|pre|pro|re|super)?vid(ere|ens)\b|\b(ad|im|in|prae|pre|pro|re|super)?vis(us|um|io|ere|it(are)?)\b/i,
    rootHeadPattern: /\b(ad|pro|re|super|tele)?vis(e|ion|or|it)\b|\bevidenc?e\b/i,
    meaning: 'to see, observe',
    origin: 'Latin',
  },
  {
    stem: 'scrib / script',
    classicalPattern: /\b(a|ad|circum|con|de|in|prae|pre|pro|re|sub|tran|trans)?scrib(ere|i)\b|\b(a|ad|circum|con|de|in|prae|pre|pro|re|sub|tran|trans)?script(us|um|io|ura)\b/i,
    rootHeadPattern: /\b(de|in|pre|pro|sub|tran)?scrib(e|er)\b|\b(de|in|manu|pre|sub|tran)?script\b/i,
    meaning: 'to write',
    origin: 'Latin',
  },
  {
    stem: 'fac / fact / fect',
    classicalPattern: /\b(af|con|de|ef|in|inter|manu|per|prae|pre|pro|re|satis|suf)?(facere|facilis|factus|factum|factio|fectus|fectum|fectio|ficere|ficare)\b/i,
    rootHeadPattern: /\b(af|con|de|ef|in|manu|per|pro|re|suf)(fect|fact|ficient|fic)\b|\bfacil(e|itate)\b/i,
    meaning: 'to make, do',
    origin: 'Latin',
  },
  {
    stem: 'cap / cept / ceiv',
    classicalPattern: /\b(ac|con|de|ex|in|inter|oc|per|prae|pre|re|sus)?(capere|capax|ceptus|ceptum|ceptio|cipere|cupare)\b/i,
    rootHeadPattern: /\b(ac|con|de|ex|in|inter|oc|per|re|sus)(cept|ceiv(e|er)|cupy)\b|\bcapacit(y|as)\b/i,
    meaning: 'to take, hold',
    origin: 'Latin',
  },
  {
    stem: 'ten / tain / tin',
    classicalPattern: /\b(abs|ap|at|con|de|enter|main|ob|per|re|sus)?(tenere|tentus|tentum|tentio|tinere)\b/i,
    rootHeadPattern: /\b(abs|ap|at|con|de|enter|main|ob|per|re|sus)tain\b/i,
    meaning: 'to hold, keep',
    origin: 'Latin',
  },
  {
    stem: 'plic / ply',
    classicalPattern: /\b(ap|com|du|ex|im|multi|re|sup|tri)?plic(are|atus|atum|atio|itus)\b|\b(com|du|ex|im|sim)plic(is|itas)\b/i,
    rootHeadPattern: /\b(ap|com|im|re|sup)ply\b|\b(ap|du|ex|im|re)plicat(e|ion)\b|\b(com|du|ex|im|sim)plex\b/i,
    meaning: 'to fold, weave',
    origin: 'Latin',
  },
  {
    stem: 'fer',
    classicalPattern: /\b(circum|con|de|dif|in|of|per|prae|pre|pro|re|suf|trans)?fer(re|ens)\b/i,
    rootHeadPattern: /\b(con|de|dif|in|of|pre|pro|re|suf|trans)fer\b/i,
    meaning: 'to bear, carry',
    origin: 'Latin',
  },
  {
    stem: 'sta / sist / stit',
    classicalPattern: /\b(as|circum|con|de|ex|in|ob|per|prae|pre|re|sub|super)?(stare|statum|statio|sistere|stituere|stitutus|stitutum|stabilis)\b/i,
    rootHeadPattern: /\b(as|con|de|ex|in|per|re|sub)sist\b|\b(con|in|re|sub)stitut(e|ion)\b|\bstat(ionery|ement|us)\b/i,
    meaning: 'to stand, establish',
    origin: 'Latin',
  },
  {
    stem: 'ven / vent',
    classicalPattern: /\b(ad|circum|con|contra|e|in|inter|pre|pro|re|sub|super)?ven(ire|tus|tum|tio)\b/i,
    rootHeadPattern: /\b(ad|con|e|in|inter|pre|re)vent\b|\b(con|inter|pre)vene\b/i,
    meaning: 'to come',
    origin: 'Latin',
  },
  {
    stem: 'grad / gress',
    classicalPattern: /\b(ag|con|de|di|e|in|pro|re|retro|trans)?(gradus|gradi|gressus|gressum|gressio)\b/i,
    rootHeadPattern: /\b(de|down|up)grade\b|\b(ag|con|di|e|pro|re|trans)gress\b/i,
    meaning: 'to step, go',
    origin: 'Latin',
  },
  {
    stem: 'form',
    classicalPattern: /\b(con|de|in|per|re|trans|uni)?form(a|are|atus|alis)\b/i,
    rootHeadPattern: /\b(con|in|per|plat|re|trans|uni)?form(at|ula)?\b/i,
    meaning: 'shape, form',
    origin: 'Latin',
  },
  {
    stem: 'labor',
    classicalPattern: /\b(col|e)?labor(are|atus|atio|is)\b/i,
    rootHeadPattern: /\b(col|e)?labor(at(e|ion))?\b/i,
    meaning: 'work, toil',
    origin: 'Latin',
  },
  {
    stem: 'pos / pon',
    classicalPattern: /\b(ap|com|de|dis|ex|im|inter|op|post|prae|pre|pro|re|sup|trans)?(ponere|positus|positum|positio|pausare)\b/i,
    rootHeadPattern: /\b(com|de|dis|ex|im|op|post|pro|pur|re|sup|trans)pos(e|it)\b/i,
    meaning: 'to place, put',
    origin: 'Latin',
  },
  {
    stem: 'tract',
    classicalPattern: /\b(abs|at|con|de|dis|ex|pro|re|sub)?(trahere|tractus|tractum|tractare|tractio)\b/i,
    // Avoid matching grammatical glosses like "abstract noun suffix"
    rootHeadPattern: /\b(abs|at|con|de|dis|ex|pro|re|sub)?tract(or|ion)?\b(?!\s+(noun|suffix))/i,
    meaning: 'to pull, draw',
    origin: 'Latin',
  },
  {
    stem: 'cred',
    classicalPattern: /\b(ac|dis|in)?cred(ere|itus|itum|ibilis|entare)\b/i,
    rootHeadPattern: /\b(ac)?credit\b|\bcredential\b/i,
    meaning: 'to believe, trust',
    origin: 'Latin',
  },
  {
    stem: 'vers / vert',
    classicalPattern: /\b(ad|a|con|contro|di|e|in|ob|per|re|sub|trans)?(vertere|verti|versus|versum|versare|versio)\b/i,
    rootHeadPattern: /\b(ad|con|di|in|per|re|sub)vert\b|\b(ad|con|di|in|re|uni)vers(e|ion)\b/i,
    meaning: 'to turn',
    origin: 'Latin',
  },
  {
    stem: 'struct',
    classicalPattern: /\b(con|de|in|infra|ob|re|sub|super)?(struere|structus|structum|structura|structio)\b/i,
    rootHeadPattern: /\b(con|de|in|infra|ob|re|sub)?struct(ure)?\b/i,
    meaning: 'to build, arrange',
    origin: 'Latin',
  },
  {
    stem: 'serv',
    classicalPattern: /\b(con|de|ob|pre|re|sub)?serv(are|ire|us|itus|itium)\b/i,
    rootHeadPattern: /\b(con|de|ob|pre|re)?serv(e|ice)\b/i,
    meaning: 'to keep, serve',
    origin: 'Latin',
  },
  {
    stem: 'sign',
    classicalPattern: /\b(as|con|de|in|re|sub)?sign(um|are|atus|atum|atio)\b|\bconsigner\b/i,
    rootHeadPattern: /\b(as|con|de|re)?sign(-up|ment|ature)?\b/i,
    meaning: 'mark, sign',
    origin: 'Latin',
  },
  {
    stem: 'solv / solut',
    classicalPattern: /\b(ab|dis|re)?(solvere|solutus|solutum|solutio)\b/i,
    rootHeadPattern: /\b(ab|dis|re)?solv(e|ent|ency)\b|\b(ab|dis|re)?solut(e|ion)\b/i,
    meaning: 'to loosen, release',
    origin: 'Latin',
  },
  {
    stem: 'cur / curs',
    classicalPattern: /\b(con|de|dis|ex|in|oc|pre|pro|re|suc)?(currere|cursus|cursum|cursor|cursio|curare|curatus|cura)\b/i,
    rootHeadPattern: /\b(con|ex|in|oc|re)cur\b|\bcur(r)?ency\b|\bcourier\b|\bsecur(e|ity)\b|\baccurat(e|a)\b/i,
    meaning: 'to run, care',
    origin: 'Latin',
  },
  {
    stem: 'fin',
    classicalPattern: /\b(af|con|de|in|re)?fin(is|ire|itus|itum|itio|alis)\b/i,
    rootHeadPattern: /\b(con|de|re)?fin(e|al|ance)\b/i,
    meaning: 'end, boundary',
    origin: 'Latin',
  },
  {
    stem: 'val',
    classicalPattern: /\b(a|de|e|equi|in|pre|re)?val(ere|idus|or)\b/i,
    rootHeadPattern: /\b(de|e|re)?valu(e|ation)\b|\b(in)?valid\b/i,
    meaning: 'strength, worth',
    origin: 'Latin',
  },
  {
    stem: 'voc / vok',
    classicalPattern: /\b(ad|con|e|in|pro|re|uni)?(vocare|vocatus|vocatio|vocalis|vox|vocis)\b/i,
    rootHeadPattern: /\b(ad|e|in|pro|re)vok?e\b|\bvoc(al|abulary|ate)\b|\bvoice\b|\bvoucher\b/i,
    meaning: 'to call, voice',
    origin: 'Latin',
  },
  {
    stem: 'aud',
    classicalPattern: /\b(in|ob)?aud(ire|itus|itum|itor|itorium|ibilis)\b/i,
    rootHeadPattern: /\baudit(or|ing)?\b|\baudio\b/i,
    meaning: 'to hear, listen',
    origin: 'Latin',
  },
  {
    stem: 'dict',
    classicalPattern: /\b(ad|bene|contra|e|in|inter|juris|male|pre|ver)?(dicere|dictus|dictum|dictare|dictio)\b/i,
    rootHeadPattern: /\b(ad|contra|in|pre|ver)?dict(ion|ate)?\b/i,
    meaning: 'to say, declare',
    origin: 'Latin',
  },
  {
    stem: 'man / manu',
    classicalPattern: /\bmanu(s|alis|factura|scriptum|mittere)\b|\bmaneggiare\b/i,
    rootHeadPattern: /\bmanu(al|facture|script)\b|\bmanag(e|er|ement)\b/i,
    meaning: 'hand',
    origin: 'Latin',
  },
  {
    stem: 'mod',
    classicalPattern: /\b(accom|com|im)?mod(us|are|atus|elus|erare|ificare)\b/i,
    rootHeadPattern: /\b(accom)?mod(at(e|ion)|el|ify|ule)\b/i,
    meaning: 'measure, manner',
    origin: 'Latin',
  },
  {
    stem: 'part',
    classicalPattern: /\b(a|com|de|im)?part(ire|itus|itio)\b|\bpars\b|\bpartis\b/i,
    rootHeadPattern: /\b(a|com|de|im)?part(ner|ment|ial|icipate|y)?\b/i,
    meaning: 'part, share',
    origin: 'Latin',
  },
  {
    stem: 'sent / sens',
    classicalPattern: /\b(as|con|dis|in|pre|re)?(sentire|sensus|sensum|sensibilis)\b/i,
    rootHeadPattern: /\b(as|con|dis|re)?sent\b|\bsens(e|or|ory)\b/i,
    meaning: 'to feel, perceive',
    origin: 'Latin',
  },
  {
    stem: 'act / ag',
    classicalPattern: /\b(co|counter|en|ex|inter|re|trans)?(agere|agendum|agenda|actus|actum|actio)\b/i,
    // Avoid matching grammatical glosses like "action suffix" or "agent suffix / agent noun"
    rootHeadPattern: /\b(en|ex|inter|re|trans)?act(ion(?!\s+suffix)|ive|or)?\b|\bagent\b(?!\s+(?:suffix|noun))|\bagency\b/i,
    meaning: 'to do, drive',
    origin: 'Latin',
  },
  {
    stem: 'log',
    classicalPattern: /\b(ana|apo|cata|dia|eco|epi|geo|mono|neo|pro|psycho|techno)?log(os|ia|ike|istikos)\b/i,
    rootHeadPattern: /\b(ana|cata|dia|eco|epi|pro|techno)?log(ue|y|ic|istics)\b/i,
    meaning: 'word, reason, study',
    origin: 'Greek',
  },
  {
    stem: 'graph / gram',
    classicalPattern: /\b(auto|bio|calli|demo|dia|epi|geo|mono|para|photo|pro|tele)?(graphein|graphia|gramma)\b/i,
    rootHeadPattern: /\b(auto|bio|demo|dia|info|mono|para|photo|pro|tele)?(graph(ic|y)?|gram)\b/i,
    meaning: 'to write, record',
    origin: 'Greek',
  },
];

function matchesStem(stemDef: RootStemDef, rootWord: string, rootMeaning: string): boolean {
  const rwFolded = foldDiacritics(rootWord);
  const rmFolded = foldDiacritics(rootMeaning);
  const fullText = `${rwFolded} ${rmFolded}`;
  if (stemDef.classicalPattern.test(fullText)) return true;
  if (!stemDef.rootHeadPattern) return false;
  const rootHead = extractRootHead(rootWord);
  return stemDef.rootHeadPattern.test(rootHead);
}

const cachedFamiliesByRef = new WeakMap<VocabularyWord[], RootFamily[]>();

/**
 * Extracts and groups vocabulary words by classical root stems and exact rootWord matches.
 * Deduplicates repeated words across categories and skips redundant exact-root families
 * already represented by a classical stem. Results are memoized per word-list reference.
 */
export function getRootFamilies(allWords: VocabularyWord[]): RootFamily[] {
  const cached = cachedFamiliesByRef.get(allWords);
  if (cached) return cached;

  const groups = new Map<string, RootFamily>();
  const classicalWordSets: Array<Set<string>> = [];

  // 1. Group by classical stems (deduplicating repeated words across categories)
  for (const stemDef of CLASSICAL_STEMS) {
    const bestByWord = new Map<string, VocabularyWord>();
    for (const w of allWords) {
      const rw = w.etymology?.rootWord || '';
      const rm = w.etymology?.rootMeaning || '';
      if (!matchesStem(stemDef, rw, rm)) continue;

      const wordKey = w.word.trim().toLowerCase();
      const prev = bestByWord.get(wordKey);
      if (!prev || w.toeicFrequency > prev.toeicFrequency) {
        bestByWord.set(wordKey, w);
      }
    }

    if (bestByWord.size >= 2) {
      const ids = Array.from(bestByWord.values()).map((w) => w.id);
      classicalWordSets.push(new Set(ids));
      groups.set(stemDef.stem.toLowerCase(), {
        root: stemDef.stem,
        rootMeaning: stemDef.meaning,
        origin: stemDef.origin,
        words: ids,
      });
    }
  }

  // 2. Also group by cleaned exact rootWord where >= 2 distinct words share it
  const exactMap = new Map<
    string,
    { meaning: string; origin: string; bestByWord: Map<string, VocabularyWord> }
  >();
  for (const w of allWords) {
    const rawRoot = w.etymology?.rootWord;
    if (!rawRoot) continue;
    const cleanRoot = cleanExactRootKey(rawRoot);
    if (!cleanRoot || cleanRoot.length < 3 || cleanRoot.length > 32) continue;

    const wordKey = w.word.trim().toLowerCase();
    const existing = exactMap.get(cleanRoot);
    if (existing) {
      const prev = existing.bestByWord.get(wordKey);
      if (!prev || w.toeicFrequency > prev.toeicFrequency) {
        existing.bestByWord.set(wordKey, w);
      }
    } else {
      exactMap.set(cleanRoot, {
        meaning: w.etymology?.rootMeaning || cleanRoot,
        origin: normalizeOrigin(w.etymology?.origin),
        bestByWord: new Map([[wordKey, w]]),
      });
    }
  }

  for (const [root, data] of exactMap.entries()) {
    if (data.bestByWord.size < 2 || groups.has(root)) continue;

    // Skip exact-root families already covered by a classical stem (e.g. audire -> aud)
    const coveredByClassicalKey = CLASSICAL_STEMS.some((s) => matchesStem(s, root, ''));
    const ids = Array.from(data.bestByWord.values()).map((w) => w.id);
    const subsetOfClassical = classicalWordSets.some((set) => ids.every((id) => set.has(id)));
    if (coveredByClassicalKey || subsetOfClassical) continue;

    groups.set(root, {
      root,
      rootMeaning: data.meaning,
      origin: data.origin,
      words: ids,
    });
  }

  const result = Array.from(groups.values()).sort((a, b) => b.words.length - a.words.length);
  cachedFamiliesByRef.set(allWords, result);
  return result;
}

export function findRootFamily(rootKey: string, allWords: VocabularyWord[]): RootFamily | undefined {
  const families = getRootFamilies(allWords);
  const normalized = rootKey.trim().toLowerCase();
  if (!normalized) return families[0];
  return (
    families.find((f) => f.root.toLowerCase() === normalized) ||
    families.find((f) =>
      f.root
        .split('/')
        .map((part) => part.trim().toLowerCase())
        .includes(normalized)
    ) ||
    families.find((f) => f.root.toLowerCase().includes(normalized)) ||
    families[0]
  );
}
