import { describe, it } from 'node:test';
import assert from 'node:assert';
import { formatTime, parseVideoId } from '../dev-english/video/youtube.ts';
import { parseFeed } from '../dev-english/video/feed.ts';
import { parseRange } from '../dev-english/video/range.ts';
import { findLineAt, getWordsPerMinute, parseCaptionText, parseJson3, splitParts } from '../dev-english/video/transcript.ts';
import { buildGapLines } from '../dev-english/video/practice.ts';
import { findGrammar, findPhrases, findRepeated } from '../dev-english/video/insights.ts';
import { createNote, deleteNote, findDueCards, findItem, saveNote, updateVideo } from '../dev-english/video/notes.ts';
import { getOverallPercent, isLocalRequest, isOwnPage } from '../dev-english/video/library-server.ts';
import { pickEnglish } from '../dev-english/video/captions-server.ts';
import { agreement, parseAiRows, splitSeconds } from '../dev-english/video/ai-captions.ts';
import { cardId, createEmptyProgress, introduceItem, isProgressEmpty, parseBackup, parseProgress } from '../dev-english/progress.ts';
import { checkTypedItem, itemUsedIn, splitGaps } from '../dev-english/text.ts';

const line = (text, start = 0, end = start + 3) => ({ text, start, end });
const said = (lines, { line: at, from, to }) => lines[at].text.split(' ').slice(from, to).join(' ');

describe('Dev English video: links', () => {
  it('finds the id in every form of a YouTube link', () => {
    for (const link of [
      'aPqG5OIbiJo',
      'https://www.youtube.com/watch?v=aPqG5OIbiJo&t=12s',
      'https://www.youtube.com/watch?list=PL1&v=aPqG5OIbiJo',
      'https://youtu.be/aPqG5OIbiJo?si=abc',
      'm.youtube.com/watch?v=aPqG5OIbiJo',
      'https://www.youtube.com/shorts/aPqG5OIbiJo',
      'https://www.youtube.com/live/aPqG5OIbiJo?feature=share',
      ' https://www.youtube-nocookie.com/embed/aPqG5OIbiJo ',
    ]) {
      assert.strictEqual(parseVideoId(link), 'aPqG5OIbiJo', link);
    }
  });

  it('refuses other sites and broken ids', () => {
    for (const link of ['', 'hello', 'https://evil.com/watch?v=aPqG5OIbiJo', 'https://youtube.com/@Fireship', 'https://youtu.be/../../etc']) {
      assert.strictEqual(parseVideoId(link), null, link);
    }
  });

  it('writes times the way YouTube does', () => {
    assert.deepStrictEqual([5, 65, 3725].map(formatTime), ['0:05', '1:05', '1:02:05']);
  });
});

describe('Dev English video: feed and files', () => {
  it('reads the channel feed and leaves out Shorts', () => {
    const entry = (id, path) =>
      `<entry><yt:videoId>${id}</yt:videoId><title>A &amp; B</title><link rel="alternate" href="https://www.youtube.com/${path}"/>` +
      `<author><name>Dan</name></author><published>2026-12-01T00:00:00+00:00</published></entry>`;
    const videos = parseFeed(`<feed>${entry('aaaaaaaaaaa', 'watch?v=aaaaaaaaaaa')}${entry('bbbbbbbbbbb', 'shorts/bbbbbbbbbbb')}</feed>`);
    assert.deepStrictEqual(videos, [{ id: 'aaaaaaaaaaa', title: 'A & B', author: 'Dan', publishedAt: '2026-12-01T00:00:00+00:00' }]);
  });

  it('reads byte ranges', () => {
    assert.strictEqual(parseRange(null, 100), null);
    assert.deepStrictEqual(parseRange('bytes=0-', 100), { first: 0, last: 99 });
    assert.deepStrictEqual(parseRange('bytes=10-500', 100), { first: 10, last: 99 });
    assert.deepStrictEqual(parseRange('bytes=-20', 100), { first: 80, last: 99 });
    assert.strictEqual(parseRange('bytes=100-', 100), 'invalid');
  });

  it('only lets the app on this machine change files', () => {
    const ask = (headers) => new Request('http://localhost:3000/x', { headers });
    assert.ok(isLocalRequest(ask({ host: 'localhost:3000' })));
    assert.ok(!isLocalRequest(ask({ host: 'example.com' })));
    assert.ok(!isLocalRequest(ask({ host: 'localhost.evil.com' })));
    assert.ok(isOwnPage(ask({ host: 'localhost:3000', origin: 'http://localhost:3000' })));
    assert.ok(!isOwnPage(ask({ host: 'localhost:3000', origin: 'https://evil.com' })));
    assert.ok(!isOwnPage(ask({ host: 'localhost:3000' })));
    process.env.VERCEL = '1';
    assert.ok(!isLocalRequest(ask({ host: 'localhost:3000' })));
    delete process.env.VERCEL;
  });

  it('never reports a download as finished before the files are joined', () => {
    assert.deepStrictEqual([getOverallPercent(0, 50), getOverallPercent(0, 100), getOverallPercent(1, 100)], [45, 90, 99]);
  });
});

describe('Dev English video: transcript', () => {
  it('prefers written English captions to recognised ones', () => {
    const tracks = [{ languageCode: 'ar', kind: 'asr' }, { languageCode: 'en', kind: 'asr' }, { languageCode: 'en-GB' }];
    assert.strictEqual(pickEnglish(tracks), tracks[2]);
    assert.strictEqual(pickEnglish(tracks.slice(0, 2)), tracks[1]);
    assert.strictEqual(pickEnglish(tracks.slice(0, 1)), undefined);
  });

  it('joins rolling captions into sentences with their own times', () => {
    const seg = (utf8, tOffsetMs) => ({ utf8, tOffsetMs });
    const lines = parseJson3({
      events: [
        { tStartMs: 0, dDurationMs: 99000 },
        { tStartMs: 1000, dDurationMs: 3000, segs: [seg('So'), seg(' this', 200), seg(' is', 400), seg(' how', 600)] },
        { tStartMs: 1900, dDurationMs: 10, aAppend: 1, segs: [seg('\n')] },
        { tStartMs: 2000, dDurationMs: 3000, segs: [seg('it'), seg(' works.', 200), seg(' Now', 1500), seg(' we', 1700), seg(' deploy', 1900)] },
      ],
    });
    assert.deepStrictEqual(lines.map(({ text }) => text), ['So this is how it works.', 'Now we deploy']);
    assert.strictEqual(lines[0].start, 1);
    assert.strictEqual(lines[1].start, 3.5);
    assert.ok(lines[0].end <= lines[1].start);
  });

  it('cuts long speech without punctuation and keeps every word', () => {
    const words = Array.from({ length: 60 }, (_, i) => (i % 11 === 0 ? 'and' : `word${i}`));
    const lines = parseJson3({ events: [{ tStartMs: 0, dDurationMs: 30000, segs: [{ utf8: words.join(' ') }] }] });
    assert.ok(lines.every(({ text }) => text.split(' ').length <= 16));
    assert.strictEqual(lines.map(({ text }) => text).join(' '), words.join(' '));
  });

  it('reads srt, vtt and text copied from the transcript panel', () => {
    const srt = '1\n00:00:01,000 --> 00:00:03,000\nHello <i>there</i> everyone.\n\n2\n00:00:03,500 --> 00:00:05,000\n[Music] Welcome back again.\n';
    const vtt = 'WEBVTT\n\n00:01.000 --> 00:03.000 align:start\nHello there everyone.\n\n00:03.500 --> 00:05.000\nWelcome back again.\n';
    const panel = '0:01\nHello there everyone.\n0:03\n3 secondsWelcome back again.';
    for (const text of [srt, vtt, panel]) {
      assert.deepStrictEqual(parseCaptionText(text).map((entry) => entry.text), ['Hello there everyone.', 'Welcome back again.']);
    }
    assert.deepStrictEqual(parseCaptionText('no times here'), []);
  });

  it('covers the whole video with parts of about a minute', () => {
    const lines = Array.from({ length: 50 }, (_, i) => line('one two three four', i * 4, i * 4 + 4));
    const parts = splitParts(lines);
    assert.strictEqual(parts[0].from, 0);
    assert.strictEqual(parts.at(-1).to, 50);
    parts.slice(1).forEach((part, at) => assert.strictEqual(part.from, parts[at].to));
    assert.strictEqual(getWordsPerMinute(lines), 60);
    assert.deepStrictEqual(splitParts([]), []);
  });

  it('finds the sentence at a time', () => {
    const lines = [line('a', 1), line('b', 4), line('c', 7)];
    assert.deepStrictEqual([0, 1, 5, 99].map((time) => findLineAt(lines, time)), [-1, 0, 1, 2]);
  });
});

describe('Dev English video: captions by AI', () => {
  it('reads rows, and drops chatter, impossible times and rows that go back', () => {
    const answer = 'Here you go:\n0:00.5 | Hello there everyone.\n- 0:02 | Welcome back.\n0:01 | Too early.\n9:59 | Too late.\n0:20 | Bye | for now.';
    const cues = parseAiRows(answer, 0, 60);
    assert.deepStrictEqual(cues.map(({ text, start }) => [start, text]), [[0.5, 'Hello there everyone.'], [2, 'Welcome back.'], [20, 'Bye | for now.']]);
    // The silence after a sentence is not a part of it.
    assert.ok(cues[1].end < 5);
    assert.ok(cues.every(({ start, end }) => end > start));
  });

  it('accepts times counted from the start of the part', () => {
    assert.deepStrictEqual(parseAiRows('0:01 | One.\n1:00 | Two.', 600, 1200).map(({ start }) => start), [601, 660]);
    assert.deepStrictEqual(parseAiRows('10:01 | One.\n1:01:00 | Two.', 600, 4000).map(({ start }) => start), [601, 3660]);
  });

  it('notices when one answer is some seconds off', () => {
    const rows = ['So this is the first one', 'And here comes another sentence', 'We are done with the demo'];
    const cues = (shift) => rows.map((text, at) => ({ text, start: at * 5 + shift, end: at * 5 + shift + 2 }));
    assert.strictEqual(agreement(cues(0), cues(0.8)), 1);
    assert.strictEqual(agreement(cues(0), cues(8)), 0);
    assert.strictEqual(agreement([], []), 1);
  });

  it('covers the whole video with short parts', () => {
    for (const duration of [30, 600, 1073, 3600]) {
      const parts = splitSeconds(duration);
      assert.strictEqual(parts[0].from, 0);
      assert.strictEqual(parts.at(-1).to, duration);
      parts.slice(1).forEach((part, at) => assert.strictEqual(part.from, parts[at].to));
      assert.ok(parts.every(({ from, to }) => to > from && to - from <= 360));
    }
  });
});

describe('Dev English video: practice and suggestions', () => {
  const lines = [
    line("We're going to take a look at how it works under the hood."),
    line('It turns out the cache was invalidated by the scheduler.', 3),
    line('The scheduler has been rewritten, so go ahead and restart the scheduler.', 6),
    line('Um the the Kafka 4 release.', 9),
  ];

  it('puts gaps on words that are swallowed, never on names, numbers or stammering', () => {
    const gaps = buildGapLines(lines, 0, lines.length);
    assert.ok(gaps.length >= 3);
    for (const { index, text } of gaps) {
      const { gaps: missing, full } = splitGaps(text);
      assert.strictEqual(full, lines[index].text);
      assert.ok(missing.every((gap) => !/kafka|\d|^um/i.test(gap)), missing.join());
    }
  });

  it('finds phrases and grammar at the right words', () => {
    const phrases = findPhrases(lines);
    const get = (text) => phrases.find((phrase) => phrase.text === text);
    assert.strictEqual(said(lines, get('take a look at').found[0]), 'take a look at');
    assert.strictEqual(said(lines, get('under the hood').found[0]), 'under the hood.');
    assert.strictEqual(said(lines, get('go ahead and').found[0]), 'go ahead and');
    const grammar = Object.fromEntries(findGrammar(lines).map((entry) => [entry.id, entry.found.map((place) => said(lines, place))]));
    assert.deepStrictEqual(grammar['going-to'], ["We're going to take"]);
    assert.deepStrictEqual(grammar.passive.slice(0, 1), ['was invalidated']);
    assert.ok(grammar['present-perfect'].includes('has been'));
    assert.deepStrictEqual(grammar['indirect-question'], ['at how it works']);
  });

  it('counts uncommon words that keep coming back', () => {
    assert.deepStrictEqual(findRepeated(lines, findPhrases(lines)).map(({ text, found }) => [text, found.length]), [['scheduler', 3]]);
  });
});

describe('Dev English video: notes', () => {
  const now = new Date('2026-12-27T10:00:00Z');
  const make = (extra = {}) =>
    createNote(
      {
        kind: 'phrase', videoId: 'aPqG5OIbiJo', videoTitle: 'A video', line: line('Well, it works (out of the box), right?', 12, 15),
        from: 3, to: 7, meaningVi: ' có sẵn ', useWhenVi: '', exampleVi: 'Dùng được ngay.', ...extra,
      },
      now
    );

  it('keeps punctuation out of the answer and in the sentence', () => {
    const note = make();
    assert.strictEqual(note.text, 'out of the box');
    assert.strictEqual(note.example, 'Well, it works ([[out of the box]]), right?');
    assert.strictEqual(note.meaningVi, 'có sẵn');
    assert.ok(checkTypedItem(note, 'out of the box'));
    assert.ok(itemUsedIn(note, 'It runs out of the box now'));
  });

  it('brings a saved note back tomorrow, and forgets it with its card', () => {
    const note = make();
    const saved = saveNote(createEmptyProgress(), note, now);
    assert.deepStrictEqual(findDueCards(saved, now), []);
    assert.deepStrictEqual(findDueCards(saved, new Date('2026-12-28T10:00:00Z')), [cardId(note.id)]);
    assert.strictEqual(findItem(saved, note.id), note);
    const gone = deleteNote(saved, note.id, now);
    assert.ok(isProgressEmpty(gone));
  });

  it('holds the card back while too many are due', () => {
    let progress = createEmptyProgress();
    for (let i = 0; i < 31; i += 1) progress = saveNote(progress, make({ line: line(`one two three out${i} of the box`) }), new Date('2026-12-01T10:00:00Z'));
    assert.strictEqual(Object.keys(progress.cards).length, 31);
    const note = make({ line: line('one two three brand new shiny thing') });
    const next = saveNote(progress, note, now);
    assert.ok(next.notes[note.id]);
    assert.strictEqual(next.cards[cardId(note.id)], undefined);
    assert.ok(introduceItem(next, note.id, false, now).cards[cardId(note.id)]);
  });

  it('survives saving and loading, and older progress still loads', () => {
    const progress = updateVideo(saveNote(createEmptyProgress(), make(), now), 'aPqG5OIbiJo', () => ({ title: 'A video', time: 42 }), now);
    assert.deepStrictEqual(parseProgress(JSON.stringify(progress)), progress);
    assert.ok(parseBackup(JSON.stringify(progress)));
    const old = parseProgress(JSON.stringify({ version: 1, cards: {}, sessions: {}, updatedAt: now.toISOString() }));
    assert.deepStrictEqual([old.notes, old.videos], [{}, {}]);
    const broken = parseProgress(JSON.stringify({ version: 1, notes: { x: { text: 1 }, y: null }, videos: { z: [] } }));
    assert.deepStrictEqual([broken.notes, broken.videos], [{}, {}]);
  });
});
