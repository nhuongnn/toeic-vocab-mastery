import assert from 'node:assert';
import { describe, it } from 'node:test';
import { podcastShows } from '../../data/dev-english/podcasts.ts';
import { pickEpisodes } from '../dev-english/podcast/caption-job.ts';
import { findShow, getListenHref, getPlayedUrl, getSoundFile, isEpisodeId, parseEpisodeLink, parseEpisodes, searchEpisodes } from '../dev-english/podcast/episodes.ts';
import { fillGap, findGaps } from '../dev-english/podcast/gaps.ts';
import { isConstant, readFormat, readFrames } from '../dev-english/podcast/mp3.ts';
import { buildMp4Header, readRange } from '../dev-english/podcast/mp4.ts';
import { isStuck, keepWhole, toCues, transcribePart } from '../dev-english/podcast/transcribe.ts';
import { createEmptyProgress, isProgressEmpty, parseProgress } from '../dev-english/progress.ts';
import { mergeProgress, syncProgress } from '../dev-english/sync.ts';
import { findAnswer, isSummaryId, joinLines, matchesCaptions, readSummarySource } from '../dev-english/video/summary.ts';
import { getOwnKey } from '../dev-english/video/own-parts.ts';
import { splitParts } from '../dev-english/video/transcript.ts';
import { findRecord, forgetRecord, setLearning, updateVideo } from '../dev-english/video/notes.ts';

const item = (fields) => `<item>${fields}</item>`;
const SOFT = item(`<title>Episode 543: Why isn&apos;t everyone &amp; co</title><pubDate>Mon, 28 Dec 2026 12:00:00 +0000</pubDate><itunes:duration>25:46</itunes:duration>
  <enclosure url="https://dts.podtrac.com/redirect.mp3/download.softskills.audio/sse-543.mp3?source=rss" length="1" type="audio/mpeg"/>
  <description>&lt;p&gt;In this episode, Dave and Jamison answer these questions:&lt;/p&gt; &lt;li&gt;I don&amp;#39;t know&lt;/li&gt;</description>`);
const news = (number, date, host = 'cdn.changelog.com') =>
  item(`<title>News ${number}</title><link>https://changelog.com/news/${number}</link><pubDate>${date}</pubDate><itunes:duration>1:08:33</itunes:duration>
  <enclosure type="audio/mpeg" length="1" url="https://op3.dev/e/https://pscrb.fm/rss/p/https://${host}/uploads/news/${number}/changelog-news-${number}.mp3"/><description>About ${number}</description>`);

describe('Dev English podcasts: episodes', () => {
  it('has shows with unique ids that are allowed in a link', () => {
    assert.strictEqual(new Set(podcastShows.map(({ id }) => id)).size, podcastShows.length);
    for (const { id } of podcastShows) assert.ok(isEpisodeId(`${id}/1`));
  });

  it('never takes a YouTube id or an unknown show for an episode', () => {
    for (const id of ['aPqG5OIbiJo', 'news', 'other/1', 'news/', 'news/../x', '']) assert.ok(!isEpisodeId(id), id);
  });

  it('finds the episode in links of both sites', () => {
    const links = {
      "https://softskills.audio/2026/12/28/episode-543-why-isn't-everyone/": 'softskills/543',
      'https://softskills.audio/2016/03/01/episode-1-a/': 'softskills/001',
      'https://download.softskills.audio/sse-035-rerun.mp3': 'softskills/035-rerun',
      'changelog.com/news/185': 'news/185',
      'https://changelog.com/podcast/696#t=12': 'podcast/696',
      'https://changelog.com/interviews/696': 'podcast/696',
      'news/185': 'news/185',
    };
    for (const [link, id] of Object.entries(links)) assert.strictEqual(parseEpisodeLink(link), id, link);
    for (const link of ['https://changelog.com/softskills/1', 'https://changelog.com/news', 'https://evil.com/news/185', 'hello']) {
      assert.strictEqual(parseEpisodeLink(link), null, link);
    }
  });

  it('reads a feed: real sound file, decoded texts, newest first', () => {
    const [soft] = parseEpisodes(SOFT, findShow('softskills'));
    assert.deepStrictEqual(soft, {
      id: 'softskills/543',
      title: "Episode 543: Why isn't everyone & co",
      show: 'Soft Skills Engineering',
      publishedAt: '2026-12-28T12:00:00.000Z',
      duration: 1546,
      excerpt: "I don't know",
      url: 'https://softskills.audio/episodes/',
      audioUrl: 'https://download.softskills.audio/sse-543.mp3',
    });
    const list = parseEpisodes(news(1, 'Mon, 05 Jan 2026 12:00:00 +0000') + news(2, 'Mon, 12 Jan 2026 12:00:00 +0000'), findShow('news'));
    assert.deepStrictEqual(list.map(({ id, duration }) => [id, duration]), [['news/2', 4113], ['news/1', 4113]]);
    assert.strictEqual(list[0].audioUrl, 'https://cdn.changelog.com/uploads/news/2/changelog-news-2.mp3');
  });

  it('leaves out sound files of other hosts', () => {
    assert.deepStrictEqual(parseEpisodes(news(3, 'Mon, 05 Jan 2026 12:00:00 +0000', 'evil.com'), findShow('news')), []);
  });

  it('searches titles, numbers and descriptions', () => {
    const list = parseEpisodes(SOFT, findShow('softskills'));
    assert.strictEqual(searchEpisodes(list, 'EVERYONE 543').length, 1);
    assert.strictEqual(searchEpisodes(list, 'know').length, 1);
    assert.strictEqual(searchEpisodes(list, 'postgres').length, 0);
    assert.strictEqual(getListenHref('news/2', 12.7), '/dev-english/podcasts/listen?e=news/2&t=12');
  });
});

/** MPEG 1 layer III, 128 kbit/s, 44.1 kHz: 417 bytes and 1152 samples a frame. */
const SIZE = 417;
const SECONDS = 1152 / 44100;
function mp3(count, { tag = 0, info = false } = {}) {
  const bytes = new Uint8Array(tag + (count + Number(info)) * SIZE);
  if (tag) bytes.set([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, (tag - 10) >> 7, (tag - 10) & 127]);
  for (let at = tag; at < bytes.length; at += SIZE) bytes.set([0xff, 0xfb, 0x90, 0x00], at);
  if (info) bytes.set([0x58, 0x69, 0x6e, 0x67], tag + 36);
  return bytes;
}

describe('Dev English podcasts: cutting the sound', () => {
  it('counts frames after the tag and the info frame', () => {
    const frames = readFrames(mp3(10, { tag: 300, info: true }), true);
    assert.strictEqual(frames.length, 10);
    assert.strictEqual(frames[0].from, 300 + SIZE);
    assert.strictEqual(frames[0].time, 0);
    assert.ok(Math.abs(frames[9].time - 9 * SECONDS) < 1e-9);
  });

  it('finds the first whole frame of a piece from the middle, and drops the cut one at the end', () => {
    const frames = readFrames(mp3(10).slice(100, 9 * SIZE + 50), false);
    assert.strictEqual(frames[0].from, SIZE - 100);
    assert.strictEqual(frames.length, 8);
  });

  it('leaves the sentence that was cut to the next part', () => {
    const part = [{ text: 'a', start: 0, end: 90 }, { text: 'b', start: 90, end: 170 }, { text: 'c', start: 172, end: 180 }];
    assert.deepStrictEqual(keepWhole(part, 180, false), { kept: part.slice(0, 2), next: 171.8 });
    assert.deepStrictEqual(keepWhole(part, 180, true), { kept: part, next: 180 });
    // Otherwise the same part would be asked for forever.
    const long = [{ text: 'a', start: 0, end: 5 }, { text: 'b', start: 5, end: 180 }];
    assert.deepStrictEqual(keepWhole(long, 180, false), { kept: long, next: 180 });
  });

  it('joins pieces of one word and moves the times', () => {
    const words = [[' version', 0, 1], [' 7', 1, 2], ['.0', 2, 3]].map(([word, start, end]) => ({ word, start, end }));
    assert.deepStrictEqual(toCues([{ text: '', start: 0, end: 3, words }], 100), [
      { text: 'version', start: 100, end: 101 },
      { text: '7.0', start: 101, end: 103 },
    ]);
  });

  it('notices when Whisper repeats itself, but not ordinary repetition', () => {
    const say = (text) => [{ text, start: 0, end: 1 }];
    assert.ok(isStuck(say('so ' + 'good '.repeat(9))));
    assert.ok(isStuck(say("it's kind of cool that ".repeat(5))));
    assert.ok(!isStuck(say('no no no no, that is very very good. Ship it, ship it, ship it!')));
  });

  it('writes an episode down part by part until the end of the file', async (context) => {
    // 7 minutes of silence-like frames.
    const file = mp3(Math.ceil(420 / SECONDS), { tag: 300 });
    const heard = [];
    context.mock.method(globalThis, 'fetch', async (url, init) => {
      if (String(url).includes('api.cloudflare.com')) {
        const sound = Buffer.from(JSON.parse(init.body).audio, 'base64');
        const seconds = readFrames(new Uint8Array(sound), false).length * SECONDS;
        heard.push(seconds);
        const segments = [];
        for (let at = 0; at < seconds; at += 7) segments.push({ text: ` Part ${heard.length} at ${at}.`, start: at, end: Math.min(seconds, at + 7) });
        return Response.json({ success: true, result: { segments } });
      }
      const from = Number(init.headers.Range.match(/\d+/)[0]);
      if (from >= file.length) return new Response(null, { status: 416 });
      return new Response(file.slice(from), { status: 206, headers: { 'content-range': `bytes ${from}-${file.length - 1}/${file.length}` } });
    });
    let place = { byte: 0, time: 0 };
    const cues = [];
    for (let run = 0; run < 5; run += 1) {
      const part = await transcribePart('https://cdn.changelog.com/a.mp3', place, 'Show. Title');
      cues.push(...part.cues);
      place = part.next;
      if (part.done) break;
    }
    assert.strictEqual(heard.length, 3);
    assert.ok(Math.abs(place.time - 420) < 0.1);
    cues.slice(1).forEach((cue, at) => assert.ok(cue.start >= cues[at].end - 0.5 && cue.start - cues[at].end < 0.5));
  });
});

describe('Dev English podcasts: progress', () => {
  const at = (minute) => new Date(Date.UTC(2027, 0, 2, 8, minute));
  const listen = (progress, time, minute) => updateVideo(progress, 'news/185', () => ({ title: 'News', time }), at(minute));

  it('keeps episodes apart from videos, and reads them back', () => {
    const progress = updateVideo(listen(createEmptyProgress(), 30, 1), 'aPqG5OIbiJo', () => ({ title: 'Video' }), at(1));
    assert.deepStrictEqual([Object.keys(progress.podcasts), Object.keys(progress.videos)], [['news/185'], ['aPqG5OIbiJo']]);
    const read = parseProgress(JSON.stringify(progress));
    assert.strictEqual(findRecord(read, 'news/185').time, 30);
    assert.ok(!isProgressEmpty({ ...createEmptyProgress(), podcasts: read.podcasts }));
    assert.deepStrictEqual(Object.keys(forgetRecord(read, 'news/185').podcasts), []);
    assert.deepStrictEqual(parseProgress(JSON.stringify({ version: 1 })).podcasts, {});
  });

  it('forgets an episode that was marked but never opened', () => {
    const info = { title: 'News', author: 'Changelog' };
    const marked = setLearning(createEmptyProgress(), 'news/1', true, info);
    assert.ok(marked.podcasts['news/1'].learning);
    assert.deepStrictEqual(setLearning(marked, 'news/1', false, info).podcasts, {});
    assert.strictEqual(setLearning(setLearning(listen(createEmptyProgress(), 30, 1), 'news/185', true, info), 'news/185', false, info).podcasts['news/185'].time, 30);
  });

  it('joins the practised parts of two devices', () => {
    const base = listen(createEmptyProgress(), 1, 1);
    const part = (key, minute) => updateVideo(base, 'news/185', ({ parts }) => ({ parts: { ...parts, [key]: { after: 'most' } } }), at(minute));
    assert.deepStrictEqual(Object.keys(mergeProgress(base, part('0', 2), part('1', 3)).podcasts['news/185'].parts).sort(), ['0', '1']);
  });

  it('puts the episodes back after an app that does not know them saved', async () => {
    let base = null;
    let progress = listen(createEmptyProgress(), 30, 1);
    const store = { read: () => progress, update: (change) => (progress = change(progress)), readBase: () => base, writeBase: (next) => (base = next) };
    let row = null;
    const remote = {
      readRevision: async () => row?.revision ?? null,
      read: async () => structuredClone(row),
      insert: async (data) => ((row = { revision: 1, data: structuredClone(data) }), true),
      replace: async (data, revision) => ((row = { revision: revision + 1, data: structuredClone(data) }), true),
    };
    await syncProgress('me', store, remote);
    delete row.data.podcasts;
    row.revision += 1;
    await syncProgress('me', store, remote);
    assert.strictEqual(progress.podcasts['news/185'].time, 30);
    assert.strictEqual(row.data.podcasts['news/185'].time, 30);
  });
});

describe('Dev English: summaries shared by all learners', () => {
  const lines = Array.from({ length: 50 }, (_, at) => ({ text: `Sentence ${at}.`, start: at * 4.1, end: at * 4.1 + 4 }));
  const all = splitParts(lines);
  const keys = all.map((part) => getOwnKey(lines, part));
  const parts = all.map((part) => joinLines(lines, part));

  it('accepts only what is said in the captions', () => {
    assert.ok(matchesCaptions(lines, keys, { parts, whole: true }));
    assert.ok(!matchesCaptions(lines, keys, { parts: ['Made up.', ...parts.slice(1)], whole: true }));
    assert.ok(!matchesCaptions(lines, keys.slice(1), { parts: parts.slice(1), whole: true }));
    const own = { from: 3, to: 7 };
    assert.ok(matchesCaptions(lines, [getOwnKey(lines, own)], { parts: [joinLines(lines, own)], whole: false }));
    assert.ok(!matchesCaptions(lines, [getOwnKey(lines, own)], { parts: ['Made up.'], whole: false }));
    for (const key of ['999-1000', 'x', '', '12.3-0']) assert.ok(!matchesCaptions(lines, [key], { parts: [parts[0]], whole: false }), key);
    assert.ok(!matchesCaptions([], keys, { parts, whole: true }));
  });

  it('uses a stored summary only when nothing is missing', () => {
    const gist = { en: 'a', vi: 'b' };
    const known = { overall: gist, parts: Object.fromEntries(keys.map((key) => [key, gist])) };
    assert.strictEqual(findAnswer(known, keys, true).parts.length, keys.length);
    assert.strictEqual(findAnswer({ parts: known.parts }, keys, true), null);
    assert.strictEqual(findAnswer({ parts: known.parts }, [keys[0]], false).overall, undefined);
    assert.strictEqual(findAnswer(known, [...keys, '1-2'], true), null);
  });

  it('still takes requests of the Android app, which name no video', () => {
    assert.strictEqual(readSummarySource({ title: '', parts }, parts.length), null);
    assert.strictEqual(readSummarySource({ videoId: 'news/185', keys: ['1-2'] }, 2), null);
    assert.deepStrictEqual(readSummarySource({ videoId: 'aPqG5OIbiJo', keys: ['1-2'] }, 1), { id: 'aPqG5OIbiJo', keys: ['1-2'] });
    assert.ok(!isSummaryId('../x'));
  });
});

describe('Dev English podcasts: nightly captions', () => {
  const now = Date.parse('2027-01-02T15:00:00Z');
  const episode = (id, publishedAt) => ({ id, publishedAt });

  it('finishes what was started, then takes the newest', () => {
    const episodes = [
      episode('softskills/542', '2026-12-21T12:00:00.000Z'),
      episode('softskills/543', '2026-12-28T12:00:00.000Z'),
      episode('news/185', '2026-12-29T12:00:00.000Z'),
      episode('news/184', '2026-12-22T12:00:00.000Z'),
      episode('softskills/530', '2026-09-01T12:00:00.000Z'),
    ];
    const captions = {
      'softskills/500': { reached: 180, done: false },
      'news/185': { reached: 513, done: true },
      'podcast/696': { reached: 180, done: false },
    };
    assert.deepStrictEqual(pickEpisodes(episodes, captions, now), ['softskills/500', 'softskills/543', 'news/184', 'softskills/542']);
    assert.deepStrictEqual(pickEpisodes([], {}, now), []);
  });
});

describe('Dev English podcasts: sound that jumps to the right moment', () => {
  it('points at every frame behind the header', () => {
    const sizes = Array.from({ length: 120 }, (_, at) => 200 + at);
    const header = buildMp4Header(sizes, { rate: 48_000, samples: 1152, channels: 2 });
    const at = header.indexOf('stco');
    assert.strictEqual(header.readUInt32BE(at + 8), 3);
    const sum = (count) => sizes.slice(0, count).reduce((total, size) => total + size, 0);
    assert.deepStrictEqual([0, 1, 2].map((chunk) => header.readUInt32BE(at + 12 + chunk * 4)), [0, 50, 100].map((count) => header.length + sum(count)));
    assert.strictEqual(header.readUInt32BE(header.length - 8), sum(120) + 8);
    assert.strictEqual(header.subarray(-4).toString(), 'mdat');
  });

  it('reads the ranges browsers send', () => {
    assert.deepStrictEqual(readRange(null, 100), { from: 0, to: 99 });
    assert.deepStrictEqual(readRange('bytes=0-', 100), { from: 0, to: 99 });
    assert.deepStrictEqual(readRange('bytes=10-500', 100), { from: 10, to: 99 });
    assert.deepStrictEqual(readRange('bytes=-10', 100), { from: 90, to: 99 });
    assert.strictEqual(readRange('bytes=100-', 100), null);
  });

  it('only sends files of Soft Skills Engineering through the server', () => {
    const audioUrl = 'https://download.softskills.audio/sse-538.mp3';
    assert.strictEqual(getSoundFile('softskills/538'), audioUrl);
    assert.strictEqual(getPlayedUrl({ id: 'softskills/538', audioUrl }), '/api/dev-english/podcasts/sound?e=softskills/538');
    for (const id of ['news/185', 'softskills/../x', 'softskills/a.b', '']) assert.strictEqual(getSoundFile(id), null);
    assert.strictEqual(getPlayedUrl({ id: 'news/185', audioUrl: 'https://cdn.changelog.com/a.mp3' }), 'https://cdn.changelog.com/a.mp3');
  });

  it('knows a constant bitrate and the format of a frame', () => {
    const frame = (mark) => Buffer.concat([Buffer.from([0xff, 0xfb, 0x94, 0xc4]), Buffer.alloc(32), Buffer.from(mark), Buffer.alloc(100)]);
    assert.ok(isConstant(frame('Info')));
    assert.ok(!isConstant(frame('Xing')));
    assert.deepStrictEqual(readFormat(frame('Xing'), 0), { rate: 48_000, samples: 1152, channels: 1 });
  });
});

describe('Dev English podcasts: speech that Whisper skipped', () => {
  const say = (text, start, step = 0.4) => text.split(' ').map((word, at) => ({ text: word, start: start + at * step, end: start + (at + 1) * step }));
  const join = (words) => words.map(({ text }) => text).join(' ');
  const lost = 'Thank you for this podcast. I am a staff engineer and I have been very happy until now.';

  it('finds long times without words, also at both ends', () => {
    const words = [...say('one two', 6), ...say('three four', 30)];
    assert.deepStrictEqual(findGaps(words, 60, 3).map(({ from, to }) => [Math.round(from), Math.round(to)]), [[0, 6], [7, 30], [31, 60]]);
    assert.deepStrictEqual(findGaps(words, 60, 1).map(({ from }) => Math.round(from)), [31]);
    assert.deepStrictEqual(findGaps(say('one two', 0), 3, 3), []);
  });

  it('puts them back without saying anything twice', () => {
    // "Got it." was said before the lost words, but Whisper gave it a time behind them.
    const words = [...say('This comes from Justin.', 10), ...say('Got it. A recent change moved this.', 30)];
    const heard = [...say('from Justin.', 10.8), ...say(`Got it. ${lost}`, 12, 0.8), ...say('A recent change moved', 30.6)];
    const filled = fillGap(words, heard, { from: 11.6, to: 30 });
    assert.strictEqual(join(filled), `This comes from Justin. Got it. ${lost} A recent change moved this.`);
    filled.slice(1).forEach((word, at) => assert.ok(word.start >= filled[at].start));
  });

  it('keeps what is there when the gap is music, and fills an end', () => {
    const words = [...say('This is the news.', 10), ...say('Welcome back to it.', 30)];
    assert.strictEqual(fillGap(words, say('Thank you.', 15), { from: 11.6, to: 30 }), words);
    assert.strictEqual(fillGap(words, [], { from: 11.6, to: 30 }), words);
    assert.strictEqual(join(fillGap(words, say(lost, 32, 0.8), { from: 31.6, to: 48 })), `This is the news. Welcome back to it. ${lost}`);
  });
});
