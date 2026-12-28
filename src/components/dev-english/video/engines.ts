/** The two ways a video is played, behind one interface: YouTube's embedded player and a saved file. */

export interface Engine {
  getTime: () => number;
  /** Seconds, 0 while unknown. */
  getDuration: () => number;
  seek: (seconds: number) => void;
  play: () => void;
  pause: () => void;
  setRate: (rate: number) => void;
  destroy: () => void;
}

export type EngineProblem = 'blocked' | 'missing' | 'offline';

export interface EngineEvents {
  onReady: () => void;
  onPlaying: (playing: boolean) => void;
  /** The video was played to its end. */
  onEnded: () => void;
  onProblem: (problem: EngineProblem) => void;
  /** The position moved. Unlike a timer, this also comes on time while the screen is off. */
  onTime?: () => void;
}

export interface FileSource {
  url: string;
  /** Phones pause a video when the screen goes off, but not a sound. */
  soundOnly: boolean;
}

/** Shown on the lock screen. */
export interface MediaInfo {
  title: string;
  author: string;
  artwork: string;
}

interface YouTubePlayer {
  getCurrentTime: () => number;
  getDuration: () => number;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  setPlaybackRate: (rate: number) => void;
  destroy: () => void;
}

interface YouTubeApi {
  Player: new (
    element: HTMLElement,
    options: {
      width: string;
      height: string;
      videoId: string;
      playerVars: Record<string, string | number>;
      events: {
        onReady: () => void;
        onStateChange: (event: { data: number }) => void;
        onError: (event: { data: number }) => void;
      };
    }
  ) => YouTubePlayer;
}

declare global {
  interface Window {
    YT?: Partial<YouTubeApi>;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const LOAD_TIMEOUT_MS = 15_000;
let api: Promise<YouTubeApi> | null = null;

function loadApi(): Promise<YouTubeApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT as YouTubeApi);
  api ??= new Promise<YouTubeApi>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      clearTimeout(timer);
      // Let the next visit try again.
      api = null;
      script.remove();
      reject(new Error('YouTube player did not load'));
    };
    const timer = setTimeout(fail, LOAD_TIMEOUT_MS);
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      previous?.();
      resolve(window.YT as YouTubeApi);
    };
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = fail;
    document.head.append(script);
  });
  return api;
}

const ENDED = 0;
const PLAYING = 1;
const BUFFERING = 3;

export function createYouTubeEngine(host: HTMLElement, videoId: string, startAt: number, events: EngineEvents): Engine {
  let player: YouTubePlayer | null = null;
  let ready = false;
  let destroyed = false;
  // The API replaces this element with its iframe, so React must not own it.
  const slot = document.createElement('div');
  host.append(slot);

  loadApi().then(
    ({ Player }) => {
      if (destroyed) return;
      player = new Player(slot, {
        width: '100%',
        height: '100%',
        videoId,
        playerVars: { playsinline: 1, rel: 0, hl: 'en', start: Math.floor(startAt), origin: window.location.origin },
        events: {
          onReady: () => {
            ready = true;
            if (!destroyed) events.onReady();
          },
          onStateChange: ({ data }) => {
            if (destroyed) return;
            if (data !== BUFFERING) events.onPlaying(data === PLAYING);
            if (data === ENDED) events.onEnded();
          },
          // 101 and 150: the owner does not allow the video on other sites.
          onError: ({ data }) => {
            if (!destroyed) events.onProblem(data === 101 || data === 150 || data === 153 ? 'blocked' : 'missing');
          },
        },
      });
    },
    () => {
      if (!destroyed) events.onProblem('offline');
    }
  );

  const run = (action: (player: YouTubePlayer) => void) => {
    if (player && ready) action(player);
  };
  return {
    getTime: () => (player && ready ? player.getCurrentTime() || 0 : startAt),
    getDuration: () => (player && ready ? player.getDuration() || 0 : 0),
    seek: (seconds) => run((it) => it.seekTo(seconds, true)),
    play: () => run((it) => it.playVideo()),
    pause: () => run((it) => it.pauseVideo()),
    setRate: (rate) => run((it) => it.setPlaybackRate(rate)),
    destroy: () => {
      destroyed = true;
      player?.destroy();
      host.replaceChildren();
    },
  };
}

const SKIP_SECONDS = 10;

/** Buttons on the lock screen, on headphones and on the keyboard. Returns the way to take them away again. */
function connectMediaKeys(media: HTMLMediaElement, info: MediaInfo): () => void {
  const session = navigator.mediaSession;
  if (!session || typeof MediaMetadata === 'undefined') return () => undefined;
  const jump = (seconds: number) => {
    media.currentTime = Math.max(0, Math.min(media.duration || Infinity, seconds));
  };
  const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
    ['play', () => void media.play().catch(() => undefined)],
    ['pause', () => media.pause()],
    ['seekbackward', ({ seekOffset }) => jump(media.currentTime - (seekOffset ?? SKIP_SECONDS))],
    ['seekforward', ({ seekOffset }) => jump(media.currentTime + (seekOffset ?? SKIP_SECONDS))],
    ['seekto', ({ seekTime }) => jump(seekTime ?? media.currentTime)],
  ];
  const set = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
    try {
      session.setActionHandler(action, handler);
    } catch {
      // This browser does not know the button.
    }
  };
  session.metadata = new MediaMetadata({ title: info.title, artist: info.author, artwork: [{ src: info.artwork }] });
  actions.forEach(([action, handler]) => set(action, handler));
  return () => {
    session.metadata = null;
    actions.forEach(([action]) => set(action, null));
  };
}

export function createFileEngine(
  host: HTMLElement,
  { url, soundOnly }: FileSource,
  startAt: number,
  /** The title is often known only after the player was made. */
  getInfo: () => MediaInfo,
  events: EngineEvents
): Engine {
  const video = document.createElement(soundOnly ? 'audio' : 'video');
  video.controls = true;
  video.preload = 'metadata';
  if (video instanceof HTMLVideoElement) {
    video.playsInline = true;
    video.className = 'h-full w-full';
  } else {
    video.className = 'absolute inset-x-3 bottom-3 w-[calc(100%-1.5rem)]';
    const picture = document.createElement('img');
    picture.src = getInfo().artwork;
    picture.alt = '';
    picture.className = 'h-full w-full object-cover opacity-60';
    host.append(picture);
  }
  let disconnect = () => {};
  let destroyed = false;
  const on = (name: string, action: () => void) =>
    video.addEventListener(name, () => {
      if (!destroyed) action();
    });
  on('loadedmetadata', () => {
    if (startAt > 0) video.currentTime = startAt;
    events.onReady();
  });
  on('timeupdate', () => events.onTime?.());
  on('play', () => {
    disconnect();
    disconnect = connectMediaKeys(video, getInfo());
    events.onPlaying(true);
  });
  on('pause', () => events.onPlaying(false));
  on('ended', () => {
    events.onPlaying(false);
    events.onEnded();
  });
  on('error', () => events.onProblem('missing'));
  video.src = url;
  host.append(video);
  return {
    getTime: () => (video.readyState >= HTMLMediaElement.HAVE_METADATA ? video.currentTime : startAt),
    getDuration: () => (Number.isFinite(video.duration) ? video.duration : 0),
    seek: (seconds) => {
      video.currentTime = seconds;
    },
    // Rejected when a pause comes right after, which is what was asked for.
    play: () => void video.play().catch(() => undefined),
    pause: () => video.pause(),
    setRate: (rate) => {
      video.playbackRate = rate;
    },
    destroy: () => {
      destroyed = true;
      disconnect();
      video.pause();
      // Closes the connection, so the file is free to be deleted.
      video.removeAttribute('src');
      video.load();
      host.replaceChildren();
    },
  };
}
