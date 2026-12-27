import { spawn, type ChildProcess } from 'node:child_process';
import { constants } from 'node:fs';
import { access, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { SavedVideo, VideoDownload, VideoLibrary, VideoLine, VideoTranscript } from '@/types/dev-english';
import { parseJson3 } from './transcript';
import { VIDEO_ID } from './youtube';

/**
 * Videos kept on the learner's own disk, one folder each. Only the app running on that machine can do this:
 * the deployed site has no disk, and must never download for strangers.
 */

const ROOT = path.join(/* turbopackIgnore: true */ process.cwd(), '.videos');
const BIN = path.join(ROOT, 'bin');
const VIDEO_FILE = 'video.mp4';
const AUDIO_FILE = 'audio.m4a';
const META_FILE = 'meta.json';
const TRANSCRIPT_FILE = 'transcript.json';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function getHostname(host: string | null): string | null {
  try {
    return host ? new URL(`http://${host}`).hostname : null;
  } catch {
    return null;
  }
}

/** The app runs on this machine and is opened from it. */
export function isLocalRequest(request: Request): boolean {
  if (process.env.VERCEL) return false;
  return LOCAL_HOSTS.has(getHostname(request.headers.get('host')) ?? '');
}

/** Any website can send a request to localhost, so changes are only taken from the app's own pages. */
export function isOwnPage(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin || !isLocalRequest(request)) return false;
  try {
    return new URL(origin).host === request.headers.get('host');
  } catch {
    return false;
  }
}

function getFolder(id: string): string {
  // The id becomes part of a path, so it is checked again here.
  if (!VIDEO_ID.test(id)) throw new Error('invalid video id');
  return path.join(ROOT, id);
}

async function findTool(name: string): Promise<string | null> {
  const file = process.platform === 'win32' ? `${name}.exe` : name;
  const folders = [BIN, ...(process.env.PATH ?? '').split(path.delimiter).filter(Boolean)];
  for (const folder of folders) {
    const full = path.join(/* turbopackIgnore: true */ folder, file);
    if (await access(full, constants.X_OK).then(() => true, () => false)) return full;
  }
  return null;
}

async function findTools(): Promise<{ ytdlp: string; ffmpeg: string; deno: string } | null> {
  const [ytdlp, ffmpeg, deno] = await Promise.all(['yt-dlp', 'ffmpeg', 'deno'].map(findTool));
  return ytdlp && ffmpeg && deno ? { ytdlp, ffmpeg, deno } : null;
}

/** yt-dlp runs YouTube's own script in Deno. Without it, YouTube often answers 403 halfway. */
const getCommonArgs = (deno: string | null) => [
  '--ignore-config',
  '--no-playlist',
  ...(deno ? ['--js-runtimes', `deno:${deno}`] : []),
];

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as T;
  } catch {
    return null;
  }
}

interface Job extends VideoDownload {
  process: ChildProcess | null;
  cancelled: boolean;
}

/** Kept on globalThis: the dev server loads this module again after every change. */
const store = globalThis as typeof globalThis & { devVideoJobs?: Map<string, Job> };
const jobs = (store.devVideoJobs ??= new Map());

export async function readLibrary(): Promise<VideoLibrary> {
  const names = await readdir(ROOT).catch(() => [] as string[]);
  const saved = await Promise.all(
    names.filter((name) => VIDEO_ID.test(name)).map((id) => readJson<SavedVideo>(path.join(ROOT, id, META_FILE)))
  );
  return {
    enabled: true,
    ready: (await findTools()) !== null,
    saved: saved.filter((video): video is SavedVideo => video !== null).sort((a, b) => b.savedAt.localeCompare(a.savedAt)),
    downloads: [...jobs.values()].map(({ id, title, percent, status, errorVi }) => ({ id, title, percent, status, errorVi })),
  };
}

export async function findVideoFile(id: string): Promise<{ file: string; size: number } | null> {
  const folder = getFolder(id);
  // meta.json is written last, so without it the file may be incomplete.
  if (!(await readJson(path.join(folder, META_FILE)))) return null;
  const file = path.join(folder, VIDEO_FILE);
  const info = await stat(file).catch(() => null);
  return info ? { file, size: info.size } : null;
}

/** The sound of a saved video, taken out of it once. */
export async function extractAudio(id: string): Promise<{ file: string; size: number; title: string } | null> {
  const folder = getFolder(id);
  const [video, meta, ffmpeg] = await Promise.all([findVideoFile(id), readJson<SavedVideo>(path.join(folder, META_FILE)), findTool('ffmpeg')]);
  if (!video || !meta) return null;
  const file = path.join(folder, AUDIO_FILE);
  if (!(await stat(file).catch(() => null))) {
    if (!ffmpeg) return null;
    // Under another name first, so a half-written file is never handed out.
    const part = path.join(folder, `audio-${Date.now()}.part.m4a`);
    const extract = (codec: string) =>
      new Promise<boolean>((resolve) => {
        const args = ['-loglevel', 'error', '-y', '-i', video.file, '-vn', '-c:a', codec, '-movflags', '+faststart', part];
        const child = spawn(ffmpeg, args, { stdio: 'ignore' });
        child.on('error', () => resolve(false));
        child.on('close', (code) => resolve(code === 0));
      });
    // A few videos have sound that does not fit into this kind of file as it is.
    if (!(await extract('copy')) && !(await extract('aac'))) {
      await rm(part, { force: true });
      return null;
    }
    await rename(part, file);
  }
  return { file, size: (await stat(file)).size, title: meta.title };
}

export async function readSavedTranscript(id: string): Promise<VideoTranscript | null> {
  return readJson<VideoTranscript>(path.join(getFolder(id), TRANSCRIPT_FILE));
}

/** Video and sound come as two files. The first is by far the larger. */
export function getOverallPercent(fileIndex: number, percent: number): number {
  return Math.min(99, Math.floor(fileIndex === 0 ? percent * 0.9 : 90 + percent * 0.09));
}

function explainFailure(output: string): string {
  if (/private video|sign in|members-only|confirm your age/i.test(output)) {
    return 'YouTube yêu cầu đăng nhập để xem video này, nên không tải được.';
  }
  if (/not available|unavailable|removed/i.test(output)) return 'Video này không còn hoặc không xem được ở khu vực của bạn.';
  if (/resolve|timed out|network|connection/i.test(output)) return 'Mất kết nối khi tải. Bấm tải lại để chạy tiếp phần còn thiếu.';
  if (/no space left/i.test(output)) return 'Ổ đĩa đã đầy.';
  return 'Không tải được. Nếu video nào cũng lỗi, hãy chạy lại "npm run setup:videos" để cập nhật công cụ tải.';
}

export type StartResult = 'started' | 'busy' | 'saved' | 'no-tools';

export async function startDownload(transcript: VideoTranscript): Promise<StartResult> {
  const { videoId: id, title, author, duration } = transcript;
  const tools = await findTools();
  if (!tools) return 'no-tools';
  if (await findVideoFile(id)) return 'saved';
  if (jobs.get(id)?.status === 'running') return 'busy';

  const job: Job = { id, title, percent: 0, status: 'running', process: null, cancelled: false };
  jobs.set(id, job);
  const folder = getFolder(id);
  const fail = (errorVi: string) => {
    if (!job.cancelled) Object.assign(job, { status: 'failed', errorVi });
  };

  try {
    await mkdir(folder, { recursive: true });
    if (transcript.lines.length) await writeFile(path.join(folder, TRANSCRIPT_FILE), JSON.stringify(transcript));
  } catch (err) {
    console.warn('[Dev English] Cannot write to the video folder:', err);
    fail('Không ghi được vào thư mục .videos.');
    return 'started';
  }
  // Deleted while the folder was being made.
  if (job.cancelled) return 'started';

  const child = spawn(
    tools.ytdlp,
    [
      ...getCommonArgs(tools.deno),
      '--ffmpeg-location', tools.ffmpeg,
      // H.264 and AAC play in every browser. 720p keeps code on the screen readable.
      '-f', 'bv*[height<=720][vcodec^=avc1]+ba[ext=m4a]/b[height<=720][ext=mp4]/bv*[height<=720]+ba/b',
      '--merge-output-format', 'mp4',
      '--newline', '--progress',
      '-o', 'video.%(ext)s',
      '--', `https://www.youtube.com/watch?v=${id}`,
    ],
    { cwd: folder, stdio: ['ignore', 'pipe', 'pipe'] }
  );
  job.process = child;
  let fileIndex = -1;
  let errors = '';
  child.stdout.setEncoding('utf8').on('data', (text: string) => {
    for (const row of text.split('\n')) {
      if (row.startsWith('[download] Destination:')) fileIndex += 1;
      const percent = row.match(/^\[download\]\s+([\d.]+)%/);
      if (percent) job.percent = Math.max(job.percent, getOverallPercent(Math.max(0, fileIndex), Number(percent[1])));
    }
  });
  child.stderr.setEncoding('utf8').on('data', (text: string) => {
    errors = (errors + text).slice(-4000);
  });
  child.on('error', (err) => {
    errors += err.message;
    fail(explainFailure(errors));
  });
  child.on('close', async (code) => {
    if (job.cancelled) return;
    try {
      const info = code === 0 ? await stat(path.join(folder, VIDEO_FILE)) : null;
      if (!info) throw new Error(errors || `yt-dlp ended with code ${code}`);
      const meta: SavedVideo = { id, title, author, duration, bytes: info.size, savedAt: new Date().toISOString() };
      const temporary = path.join(folder, `${META_FILE}.tmp`);
      await writeFile(temporary, JSON.stringify(meta));
      await rename(temporary, path.join(folder, META_FILE));
      if (jobs.get(id) === job) jobs.delete(id);
    } catch (err) {
      console.warn(`[Dev English] Download of ${id} failed:`, err instanceof Error ? err.message : err);
      fail(explainFailure(errors));
    }
  });
  return 'started';
}

/** Stops a running download too. */
export async function deleteVideo(id: string): Promise<void> {
  const folder = getFolder(id);
  const job = jobs.get(id);
  if (job) {
    job.cancelled = true;
    const child = job.process;
    if (child && child.exitCode === null && child.signalCode === null) {
      // Wait for the end, or it could write one more file into the deleted folder.
      const closed = new Promise((resolve) => child.once('close', resolve));
      child.kill();
      const force = setTimeout(() => child.kill('SIGKILL'), 3000);
      await closed;
      clearTimeout(force);
    }
    jobs.delete(id);
  }
  await rm(folder, { recursive: true, force: true, maxRetries: 3 });
}

/** Second way to the captions, for when YouTube changes something: yt-dlp follows such changes closely. */
export async function fetchCaptionsWithTool(
  id: string
): Promise<{ lines: VideoLine[]; source: 'manual' | 'auto' } | null> {
  if (process.env.VERCEL || !VIDEO_ID.test(id)) return null;
  const [ytdlp, deno] = await Promise.all(['yt-dlp', 'deno'].map(findTool));
  if (!ytdlp) return null;
  const raw = await new Promise<string>((resolve) => {
    const child = spawn(ytdlp, [...getCommonArgs(deno), '--skip-download', '--dump-json', '--', `https://www.youtube.com/watch?v=${id}`], {
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 40_000,
    });
    let output = '';
    child.stdout.setEncoding('utf8').on('data', (text: string) => (output += text));
    child.on('error', () => resolve(''));
    child.on('close', () => resolve(output));
  });
  try {
    type Tracks = Record<string, { ext: string; url: string }[]>;
    const info = JSON.parse(raw) as { subtitles?: Tracks; automatic_captions?: Tracks };
    for (const [tracks, source] of [[info.subtitles, 'manual'], [info.automatic_captions, 'auto']] as const) {
      const key = Object.keys(tracks ?? {}).filter((code) => /^en\b/i.test(code)).sort()[0];
      const url = key && tracks?.[key].find(({ ext }) => ext === 'json3')?.url;
      if (!url) continue;
      const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
      const lines = res.ok ? parseJson3(await res.json()) : [];
      if (lines.length) return { lines, source };
    }
  } catch (err) {
    console.warn('[Dev English] Captions through yt-dlp failed:', err instanceof Error ? err.message : err);
  }
  return null;
}
