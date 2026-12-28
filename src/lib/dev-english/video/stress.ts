import { splitWords } from './notes';

/**
 * Which words of a sentence a speaker normally stresses, worked out from the text alone: English stresses the
 * words that carry the content, and most of all the last one of each group. Nothing here listens to the sound.
 */

/** weak: said quickly and quietly. content: carries meaning. focus: the word to catch in its group. */
export type Stress = 'weak' | 'content' | 'focus';

const toSet = (words: string) => new Set(words.split(/\s+/));

const WEAK = toSet(
  `a an the this that these those i you he she it we they me him her us them my your his its our their mine yours
  myself yourself itself themselves am is are was were be been being have has had having do does did done can could
  will would shall should may might must of to in on at by for from with into onto about as than and or but so if
  because when while where which who whom whose what how that's there here then also just very too some any such
  gonna wanna gotta um uh oh ah ok okay yeah well like up out off down over back away through around until since
  though although between during per via let's`
);

/** Verbs and fillers with little meaning of their own. Stressed only when their group has nothing better. */
const LIGHT = toSet(
  `get gets got getting gotten go goes going went gone make makes made making take takes took taken taking let lets
  put puts say says said saying know knows knew think thinks thought want wants wanted need needs look looks looking
  see sees saw seen come comes came give gives gave use used thing things stuff kind sort lot lots bit way ways
  really actually basically pretty quite maybe probably now even still already again much many more most other
  another one ones something anything everything someone anyone everyone right mean means guess sure please`
);

const NEGATIVE = toSet(`not no never none nothing nobody nowhere without neither nor cannot`);
/** "gave up", "shut it down": the small word is stressed when the group ends with it. */
const PARTICLES = toSet('up out off down over back away');
const JOINERS = toSet('and but or so because which that when if where while then than');

const toKey = (word: string) => word.toLowerCase().replace(/[’‘`]/g, "'").replace(/^[^a-z0-9]+|[^a-z0-9%]+$/g, '');
const dropEnding = (key: string) => key.replace(/'(?:s|m|re|ve|ll|d)$/, '');

type Rank = 'weak' | 'light' | 'content' | 'strong';

function rankWord(key: string): Rank {
  if (NEGATIVE.has(key) || /n't$/.test(key) || /\d/.test(key)) return 'strong';
  const base = dropEnding(key);
  if (!base || WEAK.has(key) || WEAK.has(base)) return 'weak';
  return LIGHT.has(key) || LIGHT.has(base) ? 'light' : 'content';
}

/** One entry for each word that splitWords finds. */
export function findStress(text: string): Stress[] {
  const words = splitWords(text);
  const keys = words.map(toKey);
  const ranks = keys.map(rankWord);
  const result = ranks.map<Stress>((rank) => (rank === 'strong' ? 'focus' : rank === 'content' ? 'content' : 'weak'));

  const close = (from: number, to: number) => {
    const last = to - 1;
    if (PARTICLES.has(keys[last]) && last > from && ranks[last - 1] !== 'weak') result[last] = 'focus';
    else {
      const best = Math.max(ranks.lastIndexOf('content', last), ranks.lastIndexOf('strong', last));
      const chosen = best >= from ? best : ranks.lastIndexOf('light', last);
      if (chosen >= from) result[chosen] = 'focus';
    }
  };
  let from = 0;
  words.forEach((word, at) => {
    const ended = at === words.length - 1 || /[.,?!;:…]["')\]]*$/.test(word);
    const joined = JOINERS.has(keys[at + 1]) && ranks.slice(from, at + 1).some((rank) => rank === 'content' || rank === 'strong');
    if (!ended && !joined) return;
    close(from, at + 1);
    from = at + 1;
  });
  return result;
}
