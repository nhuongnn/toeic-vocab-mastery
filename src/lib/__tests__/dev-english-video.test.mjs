import { describe, it } from 'node:test';
import assert from 'node:assert';
import { formatTime, parseVideoId } from '../dev-english/video/youtube.ts';
import { pickVideos } from '../dev-english/video/caption-job.ts';
import { mergeProgress } from '../dev-english/sync.ts';
import { addChannel, listChannels, parseChannelIds, parseChannelInput, removeChannel } from '../dev-english/video/channels.ts';
import { parseFeed, parseFeedName, parsePlaylist } from '../dev-english/video/feed.ts';
import { parseRange } from '../dev-english/video/range.ts';
import { findLineAt, getWordsPerMinute, parseCaptionText, parseJson3, splitParts } from '../dev-english/video/transcript.ts';
import { findStress } from '../dev-english/video/stress.ts';
import { getOwnKey, listOwnParts, parseTime, pickLines } from '../dev-english/video/own-parts.ts';
import { addSummaries, joinLines, readSummaryAnswer, readSummaryRequest } from '../dev-english/video/summary.ts';
import { buildGapLines } from '../dev-english/video/practice.ts';
import { findGrammar, findPhrases, findRepeated } from '../dev-english/video/insights.ts';
import { createNote, deleteNote, findDueCards, findItem, saveNote, setLearning, updateVideo } from '../dev-english/video/notes.ts';
import { getOverallPercent, isLocalRequest, isOwnPage } from '../dev-english/video/library-server.ts';
import { pickEnglish } from '../dev-english/video/captions-server.ts';
import { agreement, isCrammed, parseAiRows, splitSeconds } from '../dev-english/video/ai-captions.ts';
import { readReceived } from '../dev-english/video/received.ts';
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

  it('reads a part of a playlist and how to ask for the next one', () => {
    const entry = (contentId, more = {}) => ({
      lockupViewModel: {
        contentId,
        contentType: 'LOCKUP_CONTENT_TYPE_VIDEO',
        metadata: {
          lockupMetadataViewModel: {
            title: { content: 'A & B' },
            metadata: { contentMetadataViewModel: { metadataRows: [{ metadataParts: [{ text: { content: 'Dan' } }] }] } },
          },
        },
        ...more,
      },
    });
    const answer = {
      contents: [
        entry('aaaaaaaaaaa'),
        entry('bbbbbbbbbbb', { badge: { badgeStyle: 'BADGE_MEMBERS_ONLY' } }),
        entry('PL123', { contentType: 'LOCKUP_CONTENT_TYPE_PLAYLIST' }),
        { innertubeCommand: { continuationCommand: { token: 'more' } } },
      ],
    };
    assert.deepStrictEqual(parsePlaylist(answer), { videos: [{ id: 'aaaaaaaaaaa', title: 'A & B', author: 'Dan' }], next: 'more' });
    assert.deepStrictEqual(parsePlaylist({}), { videos: [], next: null });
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

describe('Dev English video: channels, marks and the caption job', () => {
  const ID = 'UCc98QQw1D-y38wg6mO3w4MQ';

  it('understands every form of a channel link', () => {
    const path = (value) => ({ kind: 'path', path: value });
    const cases = {
      [ID]: { kind: 'id', id: ID },
      [`https://www.youtube.com/channel/${ID}/videos`]: { kind: 'id', id: ID },
      '@danvega': path('/@danvega'),
      danvega: path('/@danvega'),
      'youtube.com/@Java.Brains': path('/@Java.Brains'),
      'https://m.youtube.com/@danvega/videos?x=1': path('/@danvega'),
      'https://www.youtube.com/c/Fireship': path('/c/Fireship'),
      'https://youtu.be/6dutPp422mE': { kind: 'video', videoId: '6dutPp422mE' },
      'https://evil.example/@danvega': null,
      'https://www.youtube.com/feed/trending': null,
      'youtube.com': null,
      '': null,
    };
    for (const [input, expected] of Object.entries(cases)) assert.deepStrictEqual(parseChannelInput(input), expected, input);
  });

  it('adds and removes channels, and keeps them when progress is read again', () => {
    const added = addChannel(createEmptyProgress(), 'UCaaaaaaaaaaaaaaaaaaaaaa', { name: 'New', addedAt: '2026-12-28T00:00:00.000Z' });
    assert.deepStrictEqual(parseProgress(JSON.stringify(added)).channels, added.channels);
    assert.deepStrictEqual(removeChannel(added, 'UCaaaaaaaaaaaaaaaaaaaaaa').channels, {});
    // One of the built-in channels is not added twice.
    assert.deepStrictEqual(addChannel(createEmptyProgress(), ID, { name: 'Dan', addedAt: '2026-12-28T00:00:00.000Z' }).channels, {});
  });

  it('deletes a built-in channel, also after saving and syncing, and brings it back', () => {
    const now = new Date('2026-12-29T00:00:00.000Z');
    const start = createEmptyProgress();
    const without = removeChannel(start, ID, now);
    const saved = parseProgress(JSON.stringify(without));
    const { shown, added, deleted } = listChannels(saved);
    assert.ok(!shown.some(({ id }) => id === ID));
    assert.deepStrictEqual(added, []);
    assert.deepStrictEqual(deleted.map(({ id }) => id), [ID]);
    assert.strictEqual(listChannels(mergeProgress(start, saved, start)).deleted.length, 1);
    const back = addChannel(saved, ID, { name: 'Dan', addedAt: '2026-12-29T01:00:00.000Z' });
    assert.deepStrictEqual(back.channels, {});
    assert.strictEqual(listChannels(mergeProgress(saved, back, saved)).deleted.length, 0);
  });

  it('marks a video as being learned, and forgets one that was never opened', () => {
    const info = { title: 'T', author: 'A' };
    const marked = setLearning(createEmptyProgress(), 'v', true, info);
    assert.strictEqual(parseProgress(JSON.stringify(marked)).videos.v.learning, true);
    assert.deepStrictEqual(setLearning(marked, 'v', false, info).videos, {});
    const watched = updateVideo(marked, 'v', () => ({ time: 30 }));
    assert.strictEqual(watched.videos.v.learning, true);
    assert.strictEqual(setLearning(watched, 'v', false, info).videos.v.time, 30);
  });

  it('reads a list of channel ids and refuses a wrong one', () => {
    const [a, b] = ['a', 'b'].map((letter) => `UC${letter.repeat(22)}`);
    assert.deepStrictEqual(parseChannelIds(a), [a]);
    assert.deepStrictEqual(parseChannelIds(`${a},${b},${a}`), [a, b]);
    for (const wrong of ['', `${a},`, `${a},x`]) assert.strictEqual(parseChannelIds(wrong), null, wrong);
    const many = Array.from({ length: 31 }, (_, at) => `UC${String(at).padStart(22, '0')}`);
    assert.strictEqual(parseChannelIds(many.join()), null);
  });

  it('takes the name of the channel from its feed', () => {
    assert.strictEqual(parseFeedName('<feed><title>Tom &amp; Co</title><entry><title>Video</title></entry></feed>'), 'Tom & Co');
  });

  it('picks the newest videos without captions and leaves hopeless ones alone', () => {
    const now = Date.parse('2026-12-28T00:00:00Z');
    const video = (id, day) => ({ id, title: id, author: '', publishedAt: `2026-12-${day}T00:00:00Z` });
    const job = (status, attempts, minutesAgo) => ({ status, attempts, ai_seconds: 0, updated_at: new Date(now - minutesAgo * 60_000).toISOString() });
    const jobs = new Map([
      ['long', job('skipped', 1, 9999)],
      ['justFailed', job('failed', 1, 5)],
      ['failedYesterday', job('failed', 1, 1440)],
      ['failedThrice', job('failed', 3, 1440)],
      ['cutOff', job('running', 1, 30)],
    ]);
    const videos = [video('old', '01'), video('new', '27'), video('new', '27'), video('has', '26'), ...[...jobs.keys()].map((id) => video(id, '10'))];
    assert.deepStrictEqual(pickVideos(videos, new Set(['has']), jobs, now).map(({ id }) => id), ['new', 'failedYesterday', 'cutOff', 'old']);
  });

  it('leaves out videos older than 30 days', () => {
    const now = Date.parse('2026-12-27T23:00:00Z');
    const video = (id, publishedAt) => ({ id, title: id, author: 'A', publishedAt });
    const videos = [
      video('february', '2026-02-18T16:00:00+00:00'),
      video('justOver', '2026-11-27T22:59:00+00:00'),
      video('justInside', '2026-11-27T23:01:00+00:00'),
      video('today', '2026-12-27T15:00:00+00:00'),
    ];
    assert.deepStrictEqual(pickVideos(videos, new Set(), new Map(), now).map(({ id }) => id), ['today', 'justInside']);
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

  it('drops rows that only say that nobody speaks', () => {
    const cues = parseAiRows('0:01 | One.\n0:05 | NONE\n0:09 | None of them work.', 0, 60);
    assert.deepStrictEqual(cues.map(({ text }) => text), ['One.', 'None of them work.']);
  });

  it('notices sentences squeezed into a moment', () => {
    const row = (start) => ({ text: 'He was dialed into a Unix server', start, end: start + 1 });
    assert.ok(isCrammed([row(10), row(10.5), row(11), row(15)]));
    assert.ok(!isCrammed([row(10), row(10.5), row(15)]));
    assert.ok(!isCrammed([row(10), row(12), row(14)]));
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
      assert.ok(parts.every(({ from, to }) => to > from && to - from <= (duration <= 2400 ? 120 : 180)));
    }
  });
});

describe('Dev English video: captions from the phone', () => {
  const sent = { title: ' T ', author: 'A', duration: 9.2, source: 'auto', lines: [line('Hello there.', 0), line('Bye now.', 4)] };

  it('reads what the app sends', () => {
    assert.deepStrictEqual(readReceived('aPqG5OIbiJo', { ...sent, extra: 1 }), { ...sent, videoId: 'aPqG5OIbiJo', title: 'T', duration: 10 });
    assert.strictEqual(readReceived('aPqG5OIbiJo', { ...sent, duration: 0 }).duration, 7);
  });

  it('refuses what cannot be captions of YouTube', () => {
    for (const change of [
      { source: 'ai' },
      { source: 'pasted' },
      { lines: [] },
      { lines: 'text' },
      { lines: [null] },
      { lines: [line('', 0)] },
      { lines: [line('Late.', 5), line('Early.', 1)] },
      { lines: [line('Backwards.', 5, 2)] },
      { lines: [{ text: 'No time.' }] },
    ]) {
      assert.strictEqual(readReceived('aPqG5OIbiJo', { ...sent, ...change }), null);
    }
    assert.strictEqual(readReceived('aPqG5OIbiJo', null), null);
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

describe('Dev English video: stressed words', () => {
  const pick = (text, ...kinds) => text.split(' ').filter((_, at) => kinds.includes(findStress(text)[at])).join(' ');

  it('keeps the words that carry the content and drops the small ones', () => {
    const text = 'It can build a working Linux desktop inside a browser tab in 10 minutes,';
    assert.strictEqual(pick(text, 'content', 'focus'), 'build working Linux desktop inside browser tab 10 minutes,');
    assert.strictEqual(pick(text, 'focus'), '10 minutes,');
  });

  it('finds the main word of each group, numbers and negatives', () => {
    assert.strictEqual(pick("5.5 didn't finish and said the time limit was too short,", 'focus'), "5.5 didn't finish short,");
    assert.strictEqual(pick('while 5.5 just gave up.', 'focus'), '5.5 up.');
  });

  it('marks something even in a sentence of small words, and nothing in an empty one', () => {
    assert.strictEqual(pick('So you know what I mean?', 'focus'), 'mean?');
    assert.deepStrictEqual(findStress(''), []);
    assert.deepStrictEqual(findStress('— …'), ['weak', 'weak']);
  });
});

describe('Dev English video: parts the learner chose', () => {
  const lines = Array.from({ length: 10 }, (_, at) => line('words', at * 5, at * 5 + 4.5));

  it('takes whole sentences, and at least one', () => {
    assert.deepStrictEqual(pickLines(lines, 11, 30), { from: 2, to: 6 });
    assert.deepStrictEqual(pickLines(lines, 40, 3), { from: 8, to: 9 });
    assert.deepStrictEqual(pickLines(lines, 900, 999), { from: 9, to: 10 });
  });

  it('finds them again among the records, also with other captions', () => {
    const key = getOwnKey(lines, { from: 2, to: 6 });
    assert.strictEqual(key, '10-29.5');
    const found = listOwnParts(lines, ['0', '1', key, '0-4.5', 'x-y']);
    assert.deepStrictEqual(found.map(({ part }) => part), [{ from: 0, to: 1 }, { from: 2, to: 6 }]);
    const shifted = lines.map((it) => ({ ...it, start: it.start + 0.4, end: it.end + 0.4 }));
    assert.deepStrictEqual(listOwnParts(shifted, [key])[0].part, { from: 2, to: 6 });
    assert.deepStrictEqual(listOwnParts([], [key]), []);
  });

  it('reads typed times', () => {
    assert.deepStrictEqual(['1:05', '65', '1:02:05', '', 'abc', '1:'].map(parseTime), [65, 65, 3725, null, null, null]);
  });
});

describe('Dev English video: summaries', () => {
  const both = (text) => ({ en: text, vi: `${text} vi` });

  it('refuses requests that are empty, damaged or too long', () => {
    const good = { title: 'A', parts: ['one two'], whole: false };
    assert.deepStrictEqual(readSummaryRequest({ ...good, userId: 'x' }), good);
    for (const bad of [null, {}, { ...good, parts: [] }, { ...good, parts: [' '] }, { ...good, parts: [1] }, { ...good, parts: ['a'.repeat(200_001)] }]) {
      assert.strictEqual(readSummaryRequest(bad), null);
    }
    assert.strictEqual(joinLines([line('a b'), line('c'), line('d')], { from: 0, to: 2 }), 'a b c');
  });

  it('matches parts by number, also when one is missing', () => {
    const answer = readSummaryAnswer(
      { overall: both('all'), parts: [{ part: 3, ...both('three') }, { part: 1, ...both('one') }, { part: 2, en: 'two' }, null] },
      { parts: ['', '', ''], whole: true }
    );
    assert.deepStrictEqual(answer, { overall: both('all'), parts: [both('one'), null, both('three')] });
    const known = addSummaries({ parts: { old: both('old'), a: both('before') } }, ['a', 'b', 'c'], answer);
    assert.deepStrictEqual(known, { overall: both('all'), parts: { old: both('old'), a: both('one'), c: both('three') } });
  });

  it('is of no use without what was asked for', () => {
    assert.strictEqual(readSummaryAnswer({ parts: [{ part: 1, ...both('one') }] }, { parts: [''], whole: true }), null);
    assert.strictEqual(readSummaryAnswer({ parts: [] }, { parts: [''], whole: false }), null);
    assert.strictEqual(readSummaryAnswer(null, { parts: [''], whole: false }), null);
  });
});
