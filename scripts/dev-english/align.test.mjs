import { describe, it } from 'node:test';
import assert from 'node:assert';
import { estimateStart, locatePassage, timedTokens } from './align.mjs';

/** One word per second, each lasting half a second. */
const speak = (text, offset = 0) =>
  timedTokens(text.split(' ').map((word, i) => ({ word, start: i, end: i + 0.5 })), offset);

describe('locatePassage', () => {
  it('uses the opening words next to the passage, not the same words said earlier', () => {
    const found = locatePassage(
      'I was trying to think of mine',
      speak('and I was like no I was trying to think of mine so yeah'),
    );
    assert.strictEqual(found.start, 5);
    assert.strictEqual(found.end, 11.5);
    assert.strictEqual(found.matchRatio, 1);
  });

  it('tolerates words the recogniser heard differently', () => {
    const found = locatePassage('we deployed it on Friday night', speak('so we deploy it on Friday night ok'));
    assert.strictEqual(found.start, 1);
    assert.strictEqual(found.end, 6.5);
    assert.ok(found.matchRatio > 0.8 && found.matchRatio < 1);
  });

  it('does not include silence glued to the first word', () => {
    const tokens = timedTokens([
      { word: 'I', start: 0, end: 3 },
      { word: 'fixed', start: 3, end: 3.4 },
      { word: 'it', start: 3.4, end: 3.6 },
    ]);
    assert.strictEqual(locatePassage('I fixed it', tokens).start, 2.4);
  });
});

describe('estimateStart', () => {
  it('interpolates between the marks around the passage', () => {
    const markdown = `\\[01:00\\]${'a'.repeat(90)}TARGET${'b'.repeat(84)}\\[03:00\\]`;
    const { time } = estimateStart(markdown, 'TARGET');
    assert.ok(Math.abs(time - 120) < 8, `got ${time}`);
  });
});
