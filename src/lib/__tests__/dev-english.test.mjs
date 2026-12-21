import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  checkDictation,
  checkTypedItem,
  itemUsedIn,
  sameWords,
  solveDrill,
  splitExample,
  splitGaps,
  toTokens,
} from '../dev-english/text.ts';
import { correctByRule, countErrors, mergeCorrections } from '../dev-english/corrections.ts';
import { explainMistakes, findMistakeTopics, getErrorType, groupMistakes } from '../dev-english/mistakes.ts';
import {
  cardId,
  createEmptyProgress,
  dueCardIds,
  getCardItemId,
  getChatStats,
  getItemStatus,
  getListeningScore,
  getNextSession,
  getOpenSteps,
  introduceItem,
  parseBackup,
  parseProgress,
  reviewCard,
  updateSession,
} from '../dev-english/progress.ts';
import { getScriptedReply, toAiHistory } from '../dev-english/chat-prompt.ts';
import { answerCard, startDeck } from '../dev-english/flip-deck.ts';
import { checkGap, getGapHint, getSoundTip, isSwallowed, scoreLines } from '../dev-english/gaps.ts';
import { getByteRange, id3Size } from '../dev-english/clip-audio.ts';
import { createTapDetector, resolveShortcut } from '../dev-english/shortcuts.ts';
import { devItems, devSessions, getChatItems, getDevItem, mistakeTopics } from '../../data/dev-english/index.ts';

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

  it('splits a line around its gaps', () => {
    assert.deepStrictEqual(splitGaps('[[At least]] a day. Maybe [[a day and a half]].'), {
      parts: ['', ' a day. Maybe ', '.'], gaps: ['At least', 'a day and a half'], full: 'At least a day. Maybe a day and a half.',
    });
    assert.deepStrictEqual(splitGaps('No gaps.'), { parts: ['No gaps.'], gaps: [], full: 'No gaps.' });
  });

  it('shows a solved drill without the base verbs in brackets', () => {
    const drill = { sentence: '___ for ___. (I, wait, you)', blanks: [["i'm waiting"], ['you']] };
    assert.strictEqual(solveDrill(drill), "I'm waiting for you.");
  });
});

describe('Dev English: gaps in the listening', () => {
  const statuses = (right, typed) => checkGap(right, typed).words.map(({ text, status }) => `${text}:${status}`);

  it('forgives spelling but not another word or ending', () => {
    for (const [right, typed] of [
      ['not familiar', 'not familier'], ['was an issue', 'was an issus'], ['only happens', 'only happnes'],
      ["it's fixed", 'its fixed'], ["it's fixed", 'it is fixed'], ['At least', 'at least'], ["I'm moving on", 'i am moving on'], ['the data is', "the data's"], ['waiting on the', 'wating on the'],
    ]) {
      assert.ok(checkGap(right, typed).ok, typed);
    }
    for (const [right, typed] of [
      ['finished the', 'finish the'], ['finished the', 'finishes the'], ['works fine', 'words fine'], ['spent most of', 'spend most of'],
      ['Which file', 'which found'], ['was testing', 'was texting'], ['every time', 'ever time'], ['the docs', 'the docks'],
      ['still failing', 'still falling'], ['was the', 'was the the'], ['the rest of', ''],
    ]) {
      assert.ok(!checkGap(right, typed).ok, typed);
    }
  });

  it('finds the swallowed words in the real answers of week 3', () => {
    assert.deepStrictEqual(statuses('the rest of', 'rest'), ['the:missed', 'rest:heard', 'of:missed']);
    assert.deepStrictEqual(statuses('is still failing', 'still failing'), ['is:missed', 'still:heard', 'failing:heard']);
    assert.deepStrictEqual(statuses("it's fixed", 'it fix'), ["it's:ending", 'fixed:ending']);
    assert.deepStrictEqual(statuses('a day and a half', 'a day and half'), ['a:heard', 'day:heard', 'and:heard', 'a:missed', 'half:heard']);
    assert.deepStrictEqual(statuses("it's fixed", 'it is fix'), ["it's:heard", 'fixed:ending']);
    assert.deepStrictEqual(statuses('At least', 'A least'), ['At:ending', 'least:heard']);
    assert.deepStrictEqual(statuses('look into it', 'look into'), ['look:heard', 'into:heard', 'it:missed']);
    for (const [right, typed] of [['the rest of', 'rest'], ["it's fixed", 'it fix'], ['At least', 'A least'], ['the wrong', 'wrong']]) {
      assert.ok(isSwallowed([checkGap(right, typed)]), right);
    }
    assert.ok(!isSwallowed([checkGap('Which file', 'which found')]));
    assert.ok(!isSwallowed([checkGap('not familiar', 'not familier')]));
    for (const typed of ['banana', 'banana a', 'him', '']) {
      assert.strictEqual(isSwallowed([checkGap('them a', typed)]), typed === '', typed);
    }
  });

  it('explains the sound and hints without giving the word away', () => {
    const [the, , of] = checkGap('the rest of', 'rest').words;
    assert.match(getSoundTip(the), /\/ðə\//);
    assert.match(getSoundTip(of), /\/əv\//);
    assert.match(getSoundTip(checkGap('fixed', 'fix').words[0]), /-ed/);
    assert.match(getSoundTip(checkGap("it's", 'it').words[0]), /'s/);
    assert.strictEqual(getSoundTip(checkGap('file', 'found').words[0]), null);
    assert.strictEqual(getSoundTip(checkGap('fix', 'fixed').words[0]), null);
    assert.strictEqual(getGapHint([checkGap('the rest of', 'rest')]), 'Gần đúng rồi: thiếu 2 từ ngắn bị đọc lướt.');
    assert.strictEqual(getGapHint([checkGap("it's fixed", 'it fix')]), 'Gần đúng rồi: sai âm cuối của 2 từ.');
    assert.strictEqual(getGapHint([checkGap('waiting on the', 'waiting in the')]), 'Gần đúng rồi: nhầm 1 từ ngắn bị đọc lướt.');
    for (const [right, typed] of [['Which file', 'which found'], ['them a', 'banana'], ['as soon as', 'is soon banana']]) {
      assert.strictEqual(getGapHint([checkGap(right, typed)]), 'Có từ chưa đúng.', typed);
    }
  });

  it('counts saved answers again with the same rules', () => {
    const lines = [{ text: 'Hi.' }, { text: 'I am [[not familiar]] with it.' }, { text: 'Is [[the rest of]] it ready?' }];
    const gaps = { 1: { typed: ['not familier'], correct: 0, total: 1, slow: true }, 2: { typed: ['rest'], correct: 0, total: 1, slow: true } };
    assert.deepStrictEqual(scoreLines(lines, gaps), { correct: 1, total: 2, helpedLines: 1 });
    assert.deepStrictEqual(scoreLines(lines, undefined), { correct: 0, total: 0, helpedLines: 0 });
    const hinted = { 1: { typed: ['not familiar'], correct: 1, total: 1, slow: false, hinted: true }, 2: { typed: ['the rest of'], correct: 1, total: 1 } };
    assert.deepStrictEqual(scoreLines(lines, hinted), { correct: 2, total: 2, helpedLines: 1 });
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
    ['I still working on that', 'I am still working on that'],
    ['we testing it now', 'we are testing it now'],
    ['I will inform you when every thing ready', 'I will inform you when everything is ready'],
    ['I wrote a guide, so everyone able to use it', 'I wrote a guide, so everyone is able to use it'],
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
      'am I missing something?',
      "why aren't we testing this?",
      'are we using the new api?',
      'was I doing it wrong?',
      'I ping them daily',
      'I got everything ready',
      'is everything ready?',
      'when are you free?',
      "I'm still working on it",
      'he is not doing it',
      'I bring it up when it happens',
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

  it('explains familiar mistakes itself instead of trusting the AI', () => {
    const why = (wrong, fixed) => mergeCorrections(wrong, { fixed, why: 'phải thêm "s" thành "seemes"', level: 'wrong' }).whyVi;
    assert.match(why('it seem fine', 'it seems fine'), /"it" là số ít.*"seems"/);
    assert.match(why('i spended a day on it', 'i spent a day on it'), /"spend" là "spent"/);
    assert.match(why('i fixed bug', 'i fixed the bug'), /Thiếu "the" trước "bug"/);
    assert.match(why('the network misconfigured', 'the network was misconfigured'), /Thiếu "was"/);
    assert.strictEqual(explainMistakes('about 80 percentage of it', 'about 80 percent of it'), null);
  });

  it('names the mistake by comparing the sentences', () => {
    for (const [wrong, fixed, topics] of [
      ['while I was looking at bug, I realized the network misconfigured', 'while I was looking at the bug, I realized the network was misconfigured', ['be', 'article']],
      ['I manage to find it', 'I managed to find it', ['past']],
      ['sorry, its broken', "sorry, it's broken", []],
      ['it slow', "it's slow", ['be']],
      ['it is slow yesterday', 'it was slow yesterday', []],
      ['the network was misconfigure', 'the network was misconfigured', []],
      ['I did about 80 percentage', 'I did about 80 percent', []],
      ['what time you are free?', 'what time are you free?', []],
    ]) {
      assert.deepStrictEqual(findMistakeTopics(wrong, fixed), topics, wrong);
    }
    assert.strictEqual(getErrorType('it slow', { fixed: "it's slow", whyVi: '', errorType: 'other' }), 'missing-be');
    const correction = { fixed: 'I am on it', whyVi: '', errorType: 'other' };
    const groups = groupMistakes([
      { id: '1', from: 'me', text: 'I on it', correction },
      { id: '2', from: 'me', text: 'I on it', correction, dismissed: true },
      { id: '3', from: 'partner', text: 'I on it' },
    ]);
    assert.deepStrictEqual(groups, { be: [{ original: 'I on it', fixed: 'I am on it' }], article: [], past: [] });
  });

  it('adds the native wording only when it says something new', () => {
    const merge = (natural) => mergeCorrections('i fixed bug in login page', { fixed: 'i fixed the bug in the login page', natural, level: 'wrong' });
    assert.strictEqual(merge('fixed the login bug').natural, 'fixed the login bug');
    for (const same of [null, 42, '', 'I fixed the bug in the login page.', 'x '.repeat(200)]) assert.strictEqual(merge(same).natural, undefined);
  });

  it('counts every repaired place, not every message', () => {
    for (const [wrong, fixed, count] of [
      ['It seem we used a thrid party library that not work in firefox', "It seems we used a third-party library that doesn't work in Firefox", 3],
      ['while I was looking at bug, I realized the network misconfigured', 'while I was looking at the bug, I realized the network was misconfigured', 2],
      ['I still working on that', "I'm still working on that", 1],
      ['how to fix this error?', 'how do I fix this error?', 1],
      ['its broken, i deploy new one', "it's broken, I deployed a new one", 1],
      ['idk, the build fail', "I don't know, the build failed", 1],
      ['the the build is red', 'the build is red', 1],
      ['I tried it again again', 'I tried it again', 1],
      ['same words', 'Same words.', 1],
    ]) {
      assert.strictEqual(countErrors(wrong, fixed), count, wrong);
    }
  });

  it('falls back to a safe type when the AI invents one', () => {
    const merged = mergeCorrections('i did 80 percentage', { fixed: 'i did 80 percent', why: 'Vì…', errorType: 'grammar' });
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
    const first = introduceItem(createEmptyProgress(), 'dev:end-up', true, now);
    assert.deepStrictEqual(Object.keys(first.cards), ['dev:end-up#type']);
    assert.deepStrictEqual(dueCardIds(first, now), []);
    assert.strictEqual(dueCardIds(first, new Date(now.getTime() + day)).length, 1);
    const again = introduceItem(first, 'dev:end-up', false, new Date(now.getTime() + 3 * day));
    assert.deepStrictEqual(again.cards, first.cards);
  });

  it('brings a missed card back tomorrow and rests a remembered one for 6 days', () => {
    const id = cardId('dev:end-up');
    let progress = reviewCard(introduceItem(createEmptyProgress(), 'dev:end-up', true, now), id, true);
    assert.strictEqual(progress.cards[id].interval, 6);
    progress = reviewCard(progress, id, false);
    assert.strictEqual(progress.cards[id].interval, 1);
    assert.strictEqual(getCardItemId(id), 'dev:end-up');
  });

  it('asks for a phrase missed while learning two days in a row, without calling it forgotten', () => {
    const id = cardId('dev:end-up');
    let progress = introduceItem(createEmptyProgress(), 'dev:end-up', false, now);
    assert.strictEqual(dueCardIds(progress, new Date(now.getTime() + day)).length, 1);
    assert.strictEqual(progress.cards[id].easinessFactor, 2.5);
    progress = reviewCard(progress, id, true);
    assert.strictEqual(progress.cards[id].interval, 1);
    progress = reviewCard(progress, id, true);
    assert.strictEqual(progress.cards[id].interval, 6);
  });

  it('lets a forgotten card become easy again', () => {
    const id = cardId('dev:end-up');
    let progress = introduceItem(createEmptyProgress(), 'dev:end-up', true, now);
    const ease = () => progress.cards[id].easinessFactor;
    for (let i = 0; i < 5; i += 1) progress = reviewCard(progress, id, true);
    assert.strictEqual(ease(), 2.5);
    progress = reviewCard(progress, id, false);
    const low = ease();
    assert.ok(low < 2.5);
    progress = reviewCard(progress, id, true);
    assert.ok(ease() > low);
    for (let i = 0; i < 10; i += 1) progress = reviewCard(progress, id, true);
    assert.ok(ease() >= 2.5 && ease() < 2.6, String(ease()));
  });

  it('keeps one card per phrase from progress saved with two', () => {
    const card = (repetitions) => ({ repetitions, interval: 6, easinessFactor: 1.96, nextReview: now.toISOString(), history: [] });
    const saved = { version: 1, cards: { 'dev:end-up#listen': card(2), 'dev:end-up#type': card(1) }, sessions: {} };
    const { cards } = parseProgress(JSON.stringify(saved));
    assert.deepStrictEqual(Object.keys(cards), ['dev:end-up#type']);
    assert.strictEqual(cards['dev:end-up#type'].repetitions, 1);
  });

  it('reads a backup and refuses a file without progress', () => {
    const progress = introduceItem(createEmptyProgress(), 'dev:end-up', true, now);
    assert.deepStrictEqual(parseBackup(JSON.stringify(progress)), progress);
    for (const raw of ['', '{oops', '[]', '{"version":1}', '{"name":"toeic"}', JSON.stringify(createEmptyProgress())]) {
      assert.strictEqual(parseBackup(raw), null, raw);
    }
  });

  it('calls a phrase known only after it outlasts the 6-day rest', () => {
    const type = cardId('dev:end-up');
    let progress = createEmptyProgress();
    const status = () => getItemStatus(progress, 'dev:end-up');
    const recall = (id, correct = true) => { progress = reviewCard(progress, id, correct); };
    assert.strictEqual(status(), 'new');
    progress = introduceItem(progress, 'dev:end-up', true, now);
    assert.strictEqual(status(), 'learning');
    recall(type);
    assert.strictEqual(status(), 'learning');
    recall(type);
    assert.strictEqual(status(), 'known');
    recall(type, false);
    assert.strictEqual(status(), 'learning');
    // A card forgotten once needs the same three recalls again.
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

  it('keeps a session saved by the first version and asks for the new listening part', () => {
    const [session] = devSessions;
    const old = {
      version: 1,
      cards: {},
      sessions: {
        [session.id]: {
          status: 'done', step: 4, gist: '', relisten: 'little', chat: [], chatEnded: true, retyped: {},
          dictation: { 1: { input: 'I was', correct: 2, total: 8 } },
          typedItems: Object.fromEntries(session.itemIds.map((id) => [id, true])),
          drills: Object.fromEntries(session.grammar.drills.map(({ id }) => [id, true])),
        },
      },
    };
    const progress = parseProgress(JSON.stringify(old));
    const record = progress.sessions[session.id];
    assert.deepStrictEqual(record.listening, {});
    assert.deepStrictEqual(progress.mistakeDrills, {});
    assert.deepStrictEqual(getListeningScore(session, record), { correct: 0, total: 0, helpedLines: 0 });
    assert.deepStrictEqual(getOpenSteps(session, record), ['listen']);
    const heard = updateSession(progress, session.id, () => ({
      listening: { dialogue: { gist: 1, gistSlow: true, relisten: 'half', gaps: { 1: { typed: ['was working on'], correct: 1, total: 1, slow: true }, 3: { typed: ['not familier'], correct: 0, total: 1 }, 5: { typed: ['most of'], correct: 0, total: 1 } } } },
    }), now);
    assert.deepStrictEqual(parseProgress(JSON.stringify(heard)), heard);
    assert.deepStrictEqual(getOpenSteps(session, heard.sessions[session.id]), []);
    // "familier" was marked wrong when it was saved, but it was heard.
    assert.deepStrictEqual(getListeningScore(session, heard.sessions[session.id]), { correct: 2, total: 3, helpedLines: 1 });
  });

  it('asks for six phrases a session, not the whole list', () => {
    const [session] = devSessions;
    const typed = (count) => ({ ...updateSession(createEmptyProgress(), session.id, () => ({
      typedItems: Object.fromEntries(session.itemIds.slice(0, count).map((id) => [id, false])),
      drills: Object.fromEntries(session.grammar.drills.map(({ id }) => [id, false])),
    }), now).sessions[session.id] });
    assert.ok(getOpenSteps(session, typed(5)).includes('learn'));
    assert.ok(!getOpenSteps(session, typed(6)).includes('learn'));
    assert.deepStrictEqual(getOpenSteps(session, undefined), ['listen', 'learn', 'chat', 'wrap']);
  });

  it('summarises a chat from what was really typed', () => {
    const correction = { fixed: 'turns out I deployed yesterday', whyVi: '', errorType: 'tense' };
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

  it('has no listening score before any line is checked', () => {
    assert.deepStrictEqual(getListeningScore(devSessions[0], undefined), { correct: 0, total: 0, helpedLines: 0 });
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
    const lessons = [...devSessions.map((session) => session.grammar), ...mistakeTopics];
    assert.ok(unique(lessons.flatMap((lesson) => lesson.drills.map((drill) => drill.id))));
    // Flip cards ask with the meaning, so two items must never share one.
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
      assert.ok(getChatItems(session).length >= 6);

      const { clip, dialogue } = session;
      for (const { gist } of clip ? [clip, dialogue] : [dialogue]) {
        assert.strictEqual(new Set(gist.options).size, 3);
        assert.ok(gist.options[gist.answer]);
      }
      const gapLines = dialogue.lines.filter((line) => splitGaps(line.text).gaps.length > 0);
      assert.ok(gapLines.length >= 4 && gapLines.length <= 6, `${gapLines.length} lines with gaps`);
      for (const { text, vi } of dialogue.lines) {
        const { full, gaps } = splitGaps(text);
        assert.ok(vi && full.split(' ').length <= 12, full);
        assert.ok(gaps.join(' ').split(' ').length <= 7, full);
        assert.strictEqual(correctByRule(full), null, full);
      }
      if (clip) {
        assert.match(clip.audioUrl, /^https:\/\/cdn\.changelog\.com\/.+\.mp3$/);
        const clipGaps = clip.lines.filter((line) => splitGaps(line.text).gaps.length > 0);
        assert.ok(clipGaps.length >= 3 && clipGaps.every((line) => !line.unclear));
        clip.lines.forEach((line, index) => {
          assert.ok(line.end > line.start, line.text);
          if (index > 0) assert.ok(line.start > clip.lines[index - 1].start, line.text);
        });
      }

      for (const drill of session.grammar.drills) {
        assert.strictEqual(drill.sentence.split('___').length - 1, drill.blanks.length, drill.id);
        assert.strictEqual(correctByRule(solveDrill(drill)), null, drill.id);
      }

      // Scripted mode must be able to run the whole chat, and its sample answers must be clean.
      assert.strictEqual(session.chat.goalTurns, 6);
      assert.strictEqual(session.chat.scripted.length, session.chat.goalTurns);
      for (const turn of session.chat.scripted) assert.strictEqual(correctByRule(turn.sampleReply), null, turn.sampleReply);
    });

    it(`${session.id}: the last scripted line says goodbye instead of asking`, () => {
      assert.ok(!session.chat.scripted.at(-1).partner.includes('?'));
    });

    it(`${session.id}: sample answers use this session's phrases`, () => {
      const text = session.chat.scripted.map((turn) => turn.sampleReply).join(' \n ');
      const used = getChatItems(session).filter((item) => itemUsedIn(item, text));
      assert.ok(used.length >= 5, `only ${used.length}: ${used.map((item) => item.id)}`);
    });
  }

  for (const topic of mistakeTopics) {
    it(`mistake lesson "${topic.id}": every sentence can be solved`, () => {
      assert.strictEqual(topic.drills.length, 10);
      for (const drill of topic.drills) {
        assert.strictEqual(drill.sentence.split('___').length - 1, drill.blanks.length, drill.id);
        assert.strictEqual(correctByRule(solveDrill(drill)), null, drill.id);
      }
    });
  }
});

describe('Dev English: keyboard shortcuts', () => {
  const press = (key, extra = {}) =>
    resolveShortcut({
      key,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      repeat: false,
      isComposing: false,
      target: 'page',
      keyboardFocus: false,
      hasSelection: false,
      ...extra,
    });

  it('names the shortcut of each key', () => {
    assert.strictEqual(press(' '), 'listen');
    assert.strictEqual(press('Enter'), 'next');
    assert.strictEqual(press('3'), '3');
    assert.strictEqual(press('ArrowRight'), 'ArrowRight');
    assert.strictEqual(press('L'), 'l');
    assert.strictEqual(press('0'), null);
    assert.strictEqual(press('Escape'), null);
  });

  it('leaves typing, other parts of the app and browser shortcuts alone', () => {
    assert.strictEqual(press('1', { target: 'field' }), null);
    assert.strictEqual(press('Enter', { target: 'field' }), null);
    assert.strictEqual(press('Enter', { target: 'outside' }), null);
    assert.strictEqual(press('1', { ctrlKey: true }), null);
    assert.strictEqual(press('l', { shiftKey: true }), null);
    assert.strictEqual(press('ArrowLeft', { altKey: true }), null);
    assert.strictEqual(press('Enter', { isComposing: true }), null);
    assert.strictEqual(press('2', { repeat: true }), null);
  });

  it('lets a focused button take Space, and Enter when the keyboard brought the focus there', () => {
    assert.strictEqual(press(' ', { target: 'control' }), null);
    assert.strictEqual(press('Enter', { target: 'control', keyboardFocus: true }), null);
    assert.strictEqual(press('Enter', { target: 'control' }), 'next');
    assert.strictEqual(press('2', { target: 'control', keyboardFocus: true }), '2');
  });

  it('leaves the number keys to the translate menu while text is selected', () => {
    assert.strictEqual(press('1', { hasSelection: true }), null);
    assert.strictEqual(press('Enter', { hasSelection: true }), 'next');
  });

  it('counts a quick tap on Ctrl alone, not Ctrl with another key', () => {
    const ctrl = { key: 'Control', repeat: false, shiftKey: false, altKey: false, metaKey: false };
    const tap = createTapDetector(1000);

    tap.down(ctrl, 0);
    tap.down({ ...ctrl, repeat: true }, 300);
    assert.strictEqual(tap.up(ctrl, 400), true);
    assert.strictEqual(tap.up(ctrl, 500), false, 'one tap is counted once');

    tap.down(ctrl, 0);
    tap.down({ ...ctrl, key: 'c' }, 100);
    assert.strictEqual(tap.up(ctrl, 200), false, 'Ctrl+C');

    tap.down({ ...ctrl, shiftKey: true }, 0);
    assert.strictEqual(tap.up(ctrl, 100), false, 'Shift+Ctrl');

    tap.down(ctrl, 0);
    tap.cancel();
    assert.strictEqual(tap.up(ctrl, 100), false, 'Ctrl+click');

    tap.down(ctrl, 0);
    assert.strictEqual(tap.up(ctrl, 1500), false, 'held too long');
    assert.strictEqual(tap.up({ key: 'a' }, 100), false);
  });
});
