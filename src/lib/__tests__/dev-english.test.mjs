import { describe, it } from 'node:test';
import assert from 'node:assert';
import { checkDictation, checkTypedItem, itemUsedIn, sameWords, splitExample, toTokens } from '../dev-english/text.ts';
import { correctByRule, mergeCorrections } from '../dev-english/corrections.ts';
import {
  cardId,
  createEmptyProgress,
  dueCardIds,
  getChatStats,
  getDictationPercent,
  getItemStatus,
  getNextSession,
  introduceItems,
  parseProgress,
  reviewCard,
  splitCardId,
  updateSession,
} from '../dev-english/progress.ts';
import { getScriptedReply, toAiHistory } from '../dev-english/chat-prompt.ts';
import { answerCard, startDeck } from '../dev-english/flip-deck.ts';
import { getByteRange, id3Size } from '../dev-english/clip-audio.ts';
import { devItems, devSessions, getChatItems, getDevItem } from '../../data/dev-english/index.ts';

describe('Dev English: comparing text', () => {
  it('treats contractions, missing apostrophes, casing and punctuation as the same words', () => {
    assert.ok(sameWords("I didn't see it.", 'i did not see it'));
    assert.ok(sameWords("It wasn't getting called", 'it wasnt getting called'));
    assert.ok(sameWords("it's failing", 'its failing'));
    assert.ok(sameWords('a gray background', 'a grey background'));
    assert.ok(!sameWords('I fixed it', 'I fix it'));
    assert.deepStrictEqual(toTokens("I'm gonna"), ['i', 'am', 'going', 'to']);
  });

  it('marks missed words in a dictation but forgives fillers', () => {
    const result = checkDictation('I was trying to figure out like an issue', 'i was try to figure out an issue');
    assert.deepStrictEqual(result.words.filter((word) => !word.ok).map((word) => word.text), ['trying']);
    assert.strictEqual(result.total, 8);
    assert.strictEqual(result.correct, 7);
  });

  it('handles an empty answer and extra words', () => {
    assert.strictEqual(checkDictation('It was only out in production.', '').correct, 0);
    const extra = checkDictation('It was only out in production.', 'and it was only really out in production');
    assert.strictEqual(extra.correct, extra.total);
  });

  it('splits an example around its target', () => {
    assert.deepStrictEqual(splitExample("I'll [[look into]] it."), {
      full: "I'll look into it.", before: "I'll ", target: 'look into', after: ' it.',
    });
  });
});

describe('Dev English: corrections', () => {
  const cases = [
    ['how to fix this error?', 'how do I fix this error?'],
    ["it didn't worked on my machine", "it didn't work on my machine"],
    ['did you deployed it?', 'did you deploy it?'],
    ['i am agree with you', 'i agree with you'],
    ['we discussed about the api', 'we discussed the api'],
    ['can you explain me how it works?', 'can you explain to me how it works?'],
    ['i very like this approach', 'i really like this approach'],
    ['what you mean?', 'what do you mean?'],
    ['sorry, what you mean?', 'sorry, what do you mean?'],
    ['he dont know', "he doesn't know"],
    ['i am waiting your review', 'i am waiting for your review'],
    ['today i will continue to writing the docs', 'today i will continue writing the docs'],
  ];
  for (const [wrong, right] of cases) {
    it(`fixes "${wrong}"`, () => assert.strictEqual(correctByRule(wrong)?.fixed, right));
  }

  it('leaves correct and casual messages alone', () => {
    const fine = [
      'idk, lemme check the logs', "not sure why it's failing on CI tbh", 'i see what you mean', 'is that what you want?', 'so what you want is a queue?',
      "I'm not sure what they want, can you ask?", 'here is how to fix it', 'any idea how to fix this?', 'wdym by stale?',
      "I didn't see it", 'did you see the logs?', 'we agree', 'can you explain the flow to me?', 'what broke?',
    ];
    for (const text of fine) assert.strictEqual(correctByRule(text), null, text);
    for (const text of [
      'waiting for your review',
      'still waiting my turn',
      'i waited the whole afternoon',
      'continue to ping the server',
      'continue to staging',
      'i will continue to work on it',
    ]) {
      assert.strictEqual(correctByRule(text), null, text);
    }
  });

  it('ignores AI corrections that only touch chat style', () => {
    assert.strictEqual(mergeCorrections('its working now thanks', { fixed: "It's working now, thanks.", why: 'x' }), null);
    assert.strictEqual(mergeCorrections('looks good', null), null);
    assert.strictEqual(mergeCorrections('it turns out that was easier', { fixed: 'it turned out that was easier' }), null);
    assert.strictEqual(mergeCorrections('still waiting for review', { fixed: 'still waiting for a review', level: 'optional' }), null);
    const restyled = [
      ['should be done by friday', 'it should be done by friday'],
      ['yep all good now', "yep, it's all good now"],
      ['working on it now', "I'm working on it now"],
      ['can you review it later?', 'could you review it later?'],
      ['tests pass locally but CI is red', 'the tests pass locally, but CI is red'],
      ['not sure, only fails sometimes', 'not sure, it only fails sometimes'],
      ['prob a flaky test', "it's probably a flaky test"],
      ['want me to revert it?', 'do you want me to revert it?'],
      ['thanks, learned a lot', 'thanks, I learned a lot'],
      ['was working on it all day', 'I was working on it all day'],
      ['idk, lemme check', "I don't know, let me check."],
    ];
    for (const [text, fixed] of restyled) assert.strictEqual(mergeCorrections(text, { fixed, why: 'x' }), null, text);
    // Real mistakes that also only need an extra word.
    for (const [text, fixed] of [
      ['i need make a change', 'i need to make a change'],
      ['i am having issue with it', 'i am having an issue with it'],
      ['it because of the cache', "it's because of the cache"],
      ['i fixed bug in login page', 'i fixed the bug in the login page'],
      ['he going to check', 'he is going to check'],
      ['i stuck on it', 'i was stuck on it'],
    ]) {
      assert.ok(mergeCorrections(text, { fixed, why: 'x' }), text);
    }
    assert.ok(mergeCorrections('i working on it', { fixed: "i'm working on it", why: 'x' }));
    assert.ok(mergeCorrections('is working now', { fixed: 'it is working now', why: 'x' }));
    assert.strictEqual(mergeCorrections('turns out he fix it', { fixed: 'turned out he fixed it', why: 'x' }).fixed, 'turned out he fixed it');
    assert.strictEqual(mergeCorrections('looks good', { fixed: 42 }), null);
  });

  it('drops a correction that belongs to another message', () => {
    const ai = { fixed: 'i think it started after the last release', why: 'x', errorType: 'tense' };
    assert.strictEqual(mergeCorrections('no, i cannot reproduce it on staging', ai), null);
    for (const [wrong, fixed] of [
      ['the server is error', 'the server has an error'],
      ['i am working here since 2022', 'i have been working here since 2022'],
      ['he go', 'he went'],
    ]) {
      assert.strictEqual(mergeCorrections(wrong, { fixed, why: 'x' })?.fixed, fixed);
    }
  });

  it('keeps the AI sentence but prefers the prepared explanation', () => {
    const merged = mergeCorrections('how to fix this errors?', { fixed: 'how do I fix these errors?', why: 'muddled', errorType: 'other' });
    assert.strictEqual(merged.fixed, 'how do I fix these errors?');
    assert.strictEqual(merged.errorType, 'question');
    assert.ok(!merged.whyVi.includes('muddled'));
  });

  it('falls back to a safe type when the AI invents one', () => {
    const merged = mergeCorrections('the server is error', { fixed: 'the server has an error', why: 'Vì…', errorType: 'grammar' });
    assert.strictEqual(merged.errorType, 'other');
    assert.strictEqual(merged.whyVi, 'Vì…');
    const unmarked = mergeCorrections('what time you are free?', { fixed: 'what time are you free?', why: 'Dung cau truc dao ngu', errorType: 'question' });
    assert.strictEqual(unmarked.whyVi, 'Cách đặt câu hỏi.');
  });
});

describe('Dev English: progress', () => {
  const now = new Date('2026-12-15T13:00:00Z');
  const day = 24 * 60 * 60 * 1000;

  it('schedules new items for tomorrow and never resets known ones', () => {
    const first = introduceItems(createEmptyProgress(), ['dev:end-up'], now);
    assert.deepStrictEqual(Object.keys(first.cards), ['dev:end-up#listen', 'dev:end-up#type']);
    assert.deepStrictEqual(dueCardIds(first, now), []);
    assert.strictEqual(dueCardIds(first, new Date(now.getTime() + day)).length, 2);
    const again = introduceItems(first, ['dev:end-up'], new Date(now.getTime() + 3 * day));
    assert.deepStrictEqual(again.cards, first.cards);
  });

  it('brings a missed card back tomorrow and rests a remembered one for 6 days', () => {
    const id = cardId('dev:end-up', 'type');
    let progress = reviewCard(introduceItems(createEmptyProgress(), ['dev:end-up'], now), id, true);
    assert.strictEqual(progress.cards[id].interval, 6);
    progress = reviewCard(progress, id, false);
    assert.strictEqual(progress.cards[id].interval, 1);
    assert.deepStrictEqual(splitCardId(id), { itemId: 'dev:end-up', skill: 'type' });
  });

  it('calls a phrase known only after both cards outlast the 6-day rest', () => {
    const [listen, type] = ['listen', 'type'].map((skill) => cardId('dev:end-up', skill));
    let progress = createEmptyProgress();
    const status = () => getItemStatus(progress, 'dev:end-up');
    const recall = (id, correct = true) => { progress = reviewCard(progress, id, correct); };
    assert.strictEqual(status(), 'new');
    progress = introduceItems(progress, ['dev:end-up'], now);
    assert.strictEqual(status(), 'learning');
    recall(listen);
    recall(type);
    recall(listen);
    assert.strictEqual(status(), 'learning');
    recall(type);
    assert.strictEqual(status(), 'known');
    recall(type, false);
    assert.strictEqual(status(), 'learning');
    // A card forgotten once grows more slowly, but the same three recalls still count.
    for (let i = 0; i < 3; i += 1) recall(type);
    assert.strictEqual(status(), 'known');
  });

  it('survives a reload and ignores damaged data', () => {
    const progress = updateSession(createEmptyProgress(), 'w3d1', () => ({ step: 2, gist: 'x' }), now);
    assert.deepStrictEqual(parseProgress(JSON.stringify(progress)), progress);
    assert.deepStrictEqual(parseProgress('{oops'), createEmptyProgress());
    assert.deepStrictEqual(parseProgress('{"version":2}'), createEmptyProgress());
    const odd = parseProgress(JSON.stringify({ version: 1, cards: { a: 5 }, sessions: { s: { step: 99, chat: 'no' }, t: null } }));
    assert.deepStrictEqual(odd.cards, {});
    assert.strictEqual(odd.sessions.s.step, 4);
    assert.deepStrictEqual(odd.sessions.s.chat, []);
  });

  it('summarises a chat from what was really typed', () => {
    const correction = { fixed: 'I deployed yesterday', whyVi: '', errorType: 'tense' };
    const chat = [
      { id: '1', from: 'partner', text: 'What happened?', revealed: true },
      { id: '2', from: 'me', text: 'turns out i deploy yesterday', correction, replySeconds: 10 },
      { id: '3', from: 'me', text: 'ended up rolling it back', correction, dismissed: true, replySeconds: 20 },
    ];
    const stats = getChatStats(chat, devItems);
    assert.strictEqual(stats.words, 10);
    assert.strictEqual(stats.errors, 1);
    assert.strictEqual(stats.errorsPer100Words, 10);
    assert.strictEqual(stats.averageReplySeconds, 15);
    assert.strictEqual(stats.reveals, 1);
    assert.deepStrictEqual(stats.usedItemIds.sort(), ['dev:end-up', 'dev:roll-back', 'dev:turns-out']);
  });

  it('has no dictation score before any line is checked', () => {
    assert.strictEqual(getDictationPercent(undefined), null);
  });

  it('continues with the first unfinished session', () => {
    const done = updateSession(createEmptyProgress(), 'w3d1', () => ({ status: 'done' }), now);
    assert.strictEqual(getNextSession(done, devSessions).id, 'w3d2');
  });

  it('never repeats the last scripted line', () => {
    const { chat } = devSessions[0];
    const lines = Array.from({ length: chat.goalTurns + 1 }, (_, turn) => getScriptedReply(chat, turn));
    assert.strictEqual(new Set(lines).size, lines.length);
  });

  it('starts AI history with the learner', () => {
    assert.strictEqual(toAiHistory([{ from: 'partner', text: 'Hi' }, { from: 'me', text: 'hey' }])[0].role, 'user');
  });
});

describe('Dev English: flip cards', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  it('shuffles without losing or repeating a card', () => {
    const deck = startDeck(ids);
    assert.deepStrictEqual([...deck.queue].sort(), ids);
    assert.notDeepStrictEqual(startDeck(ids, () => 0).queue, ids);
    assert.deepStrictEqual(ids, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  });

  it('brings a forgotten card back after five others until it is remembered', () => {
    const inOrder = () => 0.999;
    let deck = answerCard(startDeck(ids, inOrder), false);
    assert.deepStrictEqual(deck.queue, ['b', 'c', 'd', 'e', 'f', 'a', 'g', 'h']);
    while (deck.queue.length > 1) deck = answerCard(deck, true);
    deck = answerCard(deck, false);
    assert.deepStrictEqual(deck.queue, ['h']);
    deck = answerCard(answerCard(deck, false), true);
    assert.deepStrictEqual(deck, { queue: [], missed: ['a', 'h'], total: 8, answered: 11 });
    assert.strictEqual(answerCard(deck, true), deck);
  });
});

describe('Dev English: clip audio', () => {
  it('reads the size of the leading tag', () => {
    const head = Uint8Array.from([0x49, 0x44, 0x33, 4, 0, 0, 0, 38, 38, 78]);
    assert.strictEqual(id3Size(head), 38 * 128 * 128 + 38 * 128 + 78 + 10);
    assert.strictEqual(id3Size(Uint8Array.from([0xff, 0xfb, 0x90, 0, 0, 0, 0, 0, 0, 0])), 0);
  });

  it('maps seconds to bytes after the tag', () => {
    assert.deepStrictEqual(getByteRange(1000, 128, 10, 20), { first: 161000, last: 321000 });
  });
});

describe('Dev English: content', () => {
  const unique = (values) => new Set(values).size === values.length;

  it('has unique ids everywhere', () => {
    assert.ok(unique(devItems.map((item) => item.id)));
    assert.ok(unique(devSessions.map((session) => session.id)));
    assert.ok(unique(devSessions.flatMap((session) => session.itemIds)));
    assert.ok(unique(devSessions.flatMap((session) => session.grammar.drills.map((drill) => drill.id))));
    // The listening card asks for the meaning, so two items must never share one.
    assert.ok(unique(devItems.map((item) => item.meaningVi)));
  });

  for (const item of devItems) {
    it(`${item.id}: example contains the item and accepts its own answer`, () => {
      const { full, target } = splitExample(item.example);
      assert.notStrictEqual(full, item.example, 'missing [[ ]]');
      assert.ok(itemUsedIn(item, full), 'match does not find the example');
      assert.ok(checkTypedItem(item, target));
      assert.ok(checkTypedItem(item, full));
      assert.strictEqual(correctByRule(full), null);
    });
  }

  for (const session of devSessions) {
    it(`${session.id}: is complete`, () => {
      for (const id of session.itemIds) assert.ok(getDevItem(id), id);
      assert.ok(getChatItems(session).length >= 10);

      const { clip } = session;
      assert.match(clip.audioUrl, /^https:\/\/cdn\.changelog\.com\/.+\.mp3$/);
      const dictation = clip.lines.filter((line) => line.dictation);
      assert.ok(dictation.length >= 3 && dictation.every((line) => !line.unclear));
      clip.lines.forEach((line, index) => {
        assert.ok(line.end > line.start, line.text);
        if (index > 0) assert.ok(line.start > clip.lines[index - 1].start, line.text);
      });

      for (const drill of session.grammar.drills) {
        assert.strictEqual(drill.sentence.split('___').length - 1, drill.blanks.length, drill.id);
      }

      // Scripted mode must be able to run the whole chat, and its sample answers must be clean.
      assert.strictEqual(session.chat.scripted.length, session.chat.goalTurns);
      for (const turn of session.chat.scripted) assert.strictEqual(correctByRule(turn.sampleReply), null, turn.sampleReply);
    });

    it(`${session.id}: sample answers use this session's phrases`, () => {
      const text = session.chat.scripted.map((turn) => turn.sampleReply).join(' \n ');
      const used = getChatItems(session).filter((item) => itemUsedIn(item, text));
      assert.ok(used.length >= 5, `only ${used.length}: ${used.map((item) => item.id)}`);
    });
  }
});
