/**
 * Check whether Whisper hears your real mistakes, using your own voice.
 *
 *   node scripts/dev-english/speak-check.mjs
 *
 * You read 15 short sentences, some wrong on purpose. Recordings go to Cloudflare for
 * transcription and are deleted from this machine when the script ends.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { loadEnv, toWords, transcribe } from './lib.mjs';
import { sentences } from './verbatim-sentences.mjs';

const MIN_WRONG_KEPT = 8;
const MAX_FALSE_ALARMS = 1;

const env = loadEnv();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'speak-check-'));
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
// Closing the terminal must delete the recordings too, so turn these signals into a normal exit.
rl.on('SIGINT', () => process.exit(130));
process.on('SIGHUP', () => process.exit(129));
process.on('SIGTERM', () => process.exit(143));

process.on('uncaughtException', (err) => {
  console.error(`\n${err.message}\n`);
  process.exit(1);
});

async function record(file) {
  const recorder = spawn('arecord', ['-q', '-f', 'S16_LE', '-r', '16000', '-c', '1', file], {
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let stderr = '';
  recorder.stderr.on('data', (chunk) => (stderr += chunk));
  const closed = new Promise((resolve, reject) => {
    recorder.on('error', reject);
    recorder.on('close', resolve);
  });
  closed.catch(() => {});
  await rl.question('   ● Đang thu. Đọc xong thì nhấn Enter. ');
  recorder.kill('SIGINT');
  await closed;
  if (!fs.existsSync(file) || fs.statSync(file).size < 1000) {
    throw new Error(`Không thu được âm thanh. ${stderr.trim()}`);
  }
  return fs.readFileSync(file);
}

console.log(`\nBạn sẽ đọc ${sentences.length} câu. Nhiều câu CỐ Ý SAI: hãy đọc đúng y như chữ hiện ra, đừng tự sửa.`);
console.log('Bản thu được gửi tới Cloudflare để chuyển thành chữ, rồi xoá khỏi máy khi kết thúc.\n');

const tally = { wrongKept: 0, wrongTotal: 0, falseAlarms: 0, rightTotal: 0 };
for (const [index, sentence] of sentences.entries()) {
  console.log(`${index + 1}/${sentences.length}  ${sentence.say}`);
  await rl.question('   Nhấn Enter để bắt đầu thu. ');
  const audio = await record(path.join(dir, `${index}.wav`));
  const { text } = await transcribe(env, audio);
  const kept = ` ${toWords(text).join(' ')} `.includes(` ${sentence.expect} `);
  if (sentence.wrong) {
    tally.wrongTotal++;
    if (kept) tally.wrongKept++;
  } else {
    tally.rightTotal++;
    if (!kept) tally.falseAlarms++;
  }
  console.log(`   ${kept ? '✓ giữ nguyên' : '✗ bị đổi   '}  máy nghe: ${text || '(không nghe thấy gì)'}\n`);
}
rl.close();

const passed = tally.wrongKept >= MIN_WRONG_KEPT && tally.falseAlarms <= MAX_FALSE_ALARMS;
console.log('Kết quả');
console.log(`  Câu sai được giữ nguyên: ${tally.wrongKept}/${tally.wrongTotal} (cần ít nhất ${MIN_WRONG_KEPT})`);
console.log(`  Câu đúng bị nghe nhầm:   ${tally.falseAlarms}/${tally.rightTotal} (cho phép tối đa ${MAX_FALSE_ALARMS})`);
console.log(passed ? '  ĐẠT: dùng được Whisper để tìm lỗi.\n' : '  CHƯA ĐẠT: cần đổi cách phát hiện lỗi.\n');
