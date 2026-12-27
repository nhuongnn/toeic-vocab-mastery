/**
 * Gets the programs that save YouTube videos for offline use: yt-dlp, and ffmpeg and Deno when the machine has
 * none. yt-dlp needs Deno to run YouTube's own script.
 * They go into .videos/bin, which git ignores. Run it again to update yt-dlp when downloads start to fail.
 *
 *   npm run setup:videos
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const YTDLP = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download';
const FFMPEG = 'https://github.com/yt-dlp/FFmpeg-Builds/releases/latest/download';
const DENO = 'https://github.com/denoland/deno/releases/latest/download';
const bin = path.resolve(import.meta.dirname ?? path.dirname(new URL(import.meta.url).pathname), '../../.videos/bin');

const target = {
  'linux-x64': { ytdlp: 'yt-dlp_linux', ffmpeg: 'ffmpeg-master-latest-linux64-gpl.tar.xz', deno: 'deno-x86_64-unknown-linux-gnu.zip' },
  'linux-arm64': { ytdlp: 'yt-dlp_linux_aarch64', ffmpeg: 'ffmpeg-master-latest-linuxarm64-gpl.tar.xz', deno: 'deno-aarch64-unknown-linux-gnu.zip' },
}[`${process.platform}-${process.arch}`];

if (!target) {
  console.log('Máy này không phải Linux. Hãy cài yt-dlp, ffmpeg và deno bằng trình quản lý gói, app sẽ tự nhận ra:');
  console.log(process.platform === 'darwin' ? '  brew install yt-dlp ffmpeg deno' : '  winget install yt-dlp.yt-dlp Gyan.FFmpeg DenoLand.Deno');
  process.exit(1);
}

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Downloads a file and compares it with the checksum list of the same release. */
async function getChecked(base, name, sums) {
  console.log(`Đang tải ${name}...`);
  const [file, list] = await Promise.all([get(`${base}/${name}`), get(`${base}/${sums}`)]);
  const row = list.toString().split('\n').find((line) => line.trim().split(/\s+/)[1] === name);
  if (!row) throw new Error(`Không thấy ${name} trong ${sums}`);
  if (createHash('sha256').update(file).digest('hex') !== row.trim().split(/\s+/)[0]) throw new Error(`${name} sai mã kiểm tra, đã bỏ.`);
  return file;
}

function install(source, name) {
  chmodSync(source, 0o755);
  renameSync(source, path.join(bin, name));
}

mkdirSync(bin, { recursive: true });
const temporary = mkdtempSync(path.join(bin, 'tmp-'));
try {
  const isMissing = (name, flag) => !existsSync(path.join(bin, name)) && spawnSync(name, [flag]).status !== 0;
  await Promise.all([
    getChecked(YTDLP, target.ytdlp, 'SHA2-256SUMS').then((file) => {
      writeFileSync(path.join(temporary, 'yt-dlp'), file);
      install(path.join(temporary, 'yt-dlp'), 'yt-dlp');
    }),
    isMissing('ffmpeg', '-version') &&
      getChecked(FFMPEG, target.ffmpeg, 'checksums.sha256').then((file) => {
        const archive = path.join(temporary, 'ffmpeg.tar.xz');
        writeFileSync(archive, file);
        const inside = `${target.ffmpeg.replace('.tar.xz', '')}/bin/ffmpeg`;
        execFileSync('tar', ['-xJf', archive, '-C', temporary, inside]);
        copyFileSync(path.join(temporary, inside), path.join(temporary, 'ffmpeg'));
        install(path.join(temporary, 'ffmpeg'), 'ffmpeg');
      }),
    isMissing('deno', '--version') &&
      getChecked(DENO, target.deno, `${target.deno}.sha256sum`).then((file) => {
        const archive = path.join(temporary, 'deno.zip');
        writeFileSync(archive, file);
        // unzip is missing on some systems that do have Python.
        const unpacked = spawnSync('unzip', ['-oq', archive, 'deno', '-d', temporary]).status === 0;
        if (!unpacked) execFileSync('python3', ['-I', '-m', 'zipfile', '-e', archive, temporary]);
        install(path.join(temporary, 'deno'), 'deno');
      }),
  ]);
  console.log(`Xong. yt-dlp ${execFileSync(path.join(bin, 'yt-dlp'), ['--version']).toString().trim()}`);
  console.log('Giờ mở app trên máy này và bấm "Tải về máy" ở một video.');
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
