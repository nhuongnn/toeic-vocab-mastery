'use client';

import React, { useState, useEffect, useRef, useCallback, forwardRef, useImperativeHandle, useId } from 'react';
import { usePathname } from 'next/navigation';
import { Film, Play, ExternalLink, Sparkles, Volume2, Globe, RefreshCw, Languages, X, Search, Maximize } from 'lucide-react';
import { useSpeech } from '@/hooks/useSpeech';
import { useTranslate } from '@/hooks/useTranslate';
import { getCambridgeUrl, getOxfordUrl } from '@/lib/dictionary';

export interface VideoSectionHandle {
  playYouGlish: () => void;
  replay: () => void;
  togglePlayback: () => void;
  previous: () => void;
  next: () => void;
  fullscreen: () => void;
  stop: () => void;
}

interface VideoSectionProps {
  video?: {
    youtubeId?: string;
    timestamp?: number;
    description: string;
  };
  word: string;
  category?: string;
}

type AccentType = 'all' | 'us' | 'uk' | 'aus';

interface YouGlishWidget {
  fetch: (query: string, lang: string, accent?: string) => void;
  replay: () => void;
  play: () => void;
  pause: () => void;
  next: () => void;
  previous: () => void;
}

declare global {
  interface Window {
    YG?: { Widget: new (container: HTMLElement, options: { width: number; height: number; components: number; events: { onPlayerStateChange: (event: { state: number }) => void } }) => YouGlishWidget };
    onYouglishAPIReady?: () => void;
  }
}

export const VideoSection = forwardRef<VideoSectionHandle, VideoSectionProps>(function VideoSection(
  { video, word },
  ref
) {
  const pathname = usePathname();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isYouGlishPaused, setIsYouGlishPaused] = useState(false);
  const [accent, setAccent] = useState<AccentType>('all');
  const [activeTab, setActiveTab] = useState<'immersion' | 'custom'>('immersion');
  const [customUrl, setCustomUrl] = useState('');
  const [customVideoId, setCustomVideoId] = useState<string | null>(video?.youtubeId || null);
  const [translatedDesc, setTranslatedDesc] = useState<string | null>(null);
  const [translateError, setTranslateError] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const playerId = useId().replace(/:/g, '');

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const youglishHostRef = useRef<HTMLDivElement | null>(null);
  const youGlishWidgetRef = useRef<YouGlishWidget | null>(null);
  const pendingTrackRef = useRef<'next' | 'previous' | null>(null);
  const prevWordRef = useRef(word);
  const prevPathnameRef = useRef(pathname);

  const { speak } = useSpeech();
  const { translate } = useTranslate();
  const cleanWord = word.trim().toLowerCase().replace(/['’]/g, '').replace(/\s+/g, '-');

  // Safely and completely stop the playing video/audio
  const stopVideo = useCallback(() => {
    youGlishWidgetRef.current?.pause();
    if (iframeRef.current) {
      try {
        // Send pause/stop command via YouTube iframe API
        iframeRef.current.contentWindow?.postMessage(
          JSON.stringify({ event: 'command', func: 'stopVideo', args: [] }),
          '*'
        );
        iframeRef.current.contentWindow?.postMessage(
          JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
          '*'
        );
        // Blank out the src to immediately kill the audio/video thread in the browser
        iframeRef.current.src = 'about:blank';
      } catch {
        // Ignore cross-origin errors
      }
    }
    setIsPlaying(false);
  }, []);

  // Automatically stop video whenever the word or pathname changes
  useEffect(() => {
    if (prevWordRef.current !== word || prevPathnameRef.current !== pathname) {
      prevWordRef.current = word;
      prevPathnameRef.current = pathname;
      stopVideo();
      setCustomVideoId(video?.youtubeId || null);
      setCustomUrl('');
      setTranslatedDesc(null);
    }
  }, [word, pathname, video?.youtubeId, stopVideo]);

  // Clean up and stop video on component unmount
  useEffect(() => {
    return () => {
      stopVideo();
    };
  }, [stopVideo]);

  // Intercept navigation link clicks (e.g. Next/Prev word, Navbar items) to instantly stop audio
  useEffect(() => {
    const handleLinkClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement)?.closest('a');
      if (
        target &&
        target.href &&
        !target.href.startsWith('#') &&
        target.target !== '_blank'
      ) {
        stopVideo();
      }
    };

    const handlePopState = () => {
      stopVideo();
    };

    document.addEventListener('click', handleLinkClick, { capture: true });
    window.addEventListener('popstate', handlePopState);

    return () => {
      document.removeEventListener('click', handleLinkClick, { capture: true });
      window.removeEventListener('popstate', handlePopState);
    };
  }, [stopVideo]);

  // Parse YouTube video ID from URL or ID
  const extractYouTubeId = (url: string): string | null => {
    if (!url) return null;
    const trimmed = url.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
      return trimmed;
    }
    const match = trimmed.match(
      /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/
    );
    return match ? match[1] : null;
  };

  const playYouGlish = useCallback(() => {
    setActiveTab('immersion');
    setIsPlaying(true);
  }, []);

  const replayVideo = useCallback(() => {
    if (activeTab === 'immersion' && youGlishWidgetRef.current) {
      youGlishWidgetRef.current.replay();
      return;
    }
    setIsPlaying(true);
    setIframeKey((prev) => prev + 1);
  }, [activeTab]);

  const toggleYouGlishPlayback = useCallback(() => {
    if (activeTab !== 'immersion' || !youGlishWidgetRef.current) return;
    if (isYouGlishPaused) youGlishWidgetRef.current.play();
    else youGlishWidgetRef.current.pause();
  }, [activeTab, isYouGlishPaused]);

  const moveYouGlishTrack = useCallback((direction: 'next' | 'previous') => {
    if (activeTab !== 'immersion') setActiveTab('immersion');
    if (!isPlaying) setIsPlaying(true);
    if (youGlishWidgetRef.current) youGlishWidgetRef.current[direction]();
    else pendingTrackRef.current = direction;
  }, [activeTab, isPlaying]);

  const enterFullscreen = useCallback(() => {
    const player = playerContainerRef.current;
    if (player?.requestFullscreen) void player.requestFullscreen().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!isPlaying || activeTab !== 'immersion' || !youglishHostRef.current) return;
    const container = youglishHostRef.current;
    let disposed = false;
    const mountWidget = () => {
      if (disposed || !window.YG || !container.isConnected) return;
      container.replaceChildren();
      const widget = new window.YG.Widget(container, {
        width: Math.max(container.clientWidth, 320),
        height: Math.max(container.clientHeight, 560),
        components: 9,
        events: {
          onPlayerStateChange: (event) => setIsYouGlishPaused(event.state === 2),
        },
      });
      youGlishWidgetRef.current = widget;
      widget.fetch(cleanWord, 'english', accent === 'all' ? undefined : accent);
      if (pendingTrackRef.current) {
        widget[pendingTrackRef.current]();
        pendingTrackRef.current = null;
      }
    };
    window.onYouglishAPIReady = mountWidget;
    if (window.YG) mountWidget();
    else if (!document.querySelector('script[src="https://youglish.com/public/emb/widget.js"]')) {
      const script = document.createElement('script');
      script.src = 'https://youglish.com/public/emb/widget.js';
      script.async = true;
      document.head.appendChild(script);
    }
    return () => {
      disposed = true;
      youGlishWidgetRef.current = null;
      if (window.onYouglishAPIReady === mountWidget) delete window.onYouglishAPIReady;
    };
  }, [isPlaying, activeTab, cleanWord, accent]);

  useImperativeHandle(
    ref,
    () => ({
      playYouGlish,
      replay: replayVideo,
      togglePlayback: toggleYouGlishPlayback,
      previous: () => moveYouGlishTrack('previous'),
      next: () => moveYouGlishTrack('next'),
      fullscreen: enterFullscreen,
      stop: stopVideo,
    }),
    [playYouGlish, replayVideo, toggleYouGlishPlayback, moveYouGlishTrack, enterFullscreen, stopVideo]
  );

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYouTubeId(customUrl);
    if (id) {
      setCustomVideoId(id);
      setIsPlaying(true);
    }
  };

  const runTranslateDescription = async (skipCache = false) => {
    if (!video?.description) return;
    setIsTranslating(true);
    setTranslateError(null);
    try {
      const data = await translate(video.description, {
        from: 'en',
        to: 'vi',
        skipCache,
      });
      if (data.translatedText) {
        setTranslatedDesc(data.translatedText);
      }
    } catch (err) {
      console.error('Translation error:', err);
      setTranslateError('Lỗi dịch tiếng Việt');
    } finally {
      setIsTranslating(false);
    }
  };

  const handleTranslateDescription = async () => {
    if (!video?.description) return;
    if (translatedDesc) {
      setTranslatedDesc(null); // toggle off
      setTranslateError(null);
      return;
    }

    await runTranslateDescription(false);
  };

  // Clean word for YouGlish lookup
  // URL for YouGlish in new window
  const youGlishUrl = `https://youglish.com/pronounce/${encodeURIComponent(
    cleanWord
  )}/english/${accent}`;

  // Official YouGlish Embedded Player URL (using official /emb=1&e_id= path recognized by YouGlish)
  const youGlishEmbedUrl = `https://youglish.com/pronounce/${encodeURIComponent(
    cleanWord
  )}/english/${accent}/emb=1&e_id=yg_${encodeURIComponent(cleanWord)}&e_comp=8415`;

  // Custom YouTube video embed (when a valid YouTube ID is provided)
  const directYouTubeUrl = customVideoId
    ? `https://www.youtube-nocookie.com/embed/${customVideoId}?start=${video?.timestamp || 0}&autoplay=1&rel=0`
    : null;

  const currentEmbedUrl = activeTab === 'custom' ? directYouTubeUrl : youGlishEmbedUrl;

  const accentLabels: { key: AccentType; label: string; badge: string }[] = [
    { key: 'all', label: 'Tất cả (All)', badge: 'Đa dạng' },
    { key: 'us', label: 'Mỹ (US)', badge: 'TOEIC phổ biến' },
    { key: 'uk', label: 'Anh (UK)', badge: 'Chuẩn BBC' },
    { key: 'aus', label: 'Úc (AUS)', badge: 'TOEIC Part 3-4' },
  ];

  return (
    <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 text-rose-400">
          <Film className="w-5 h-5 flex-shrink-0" />
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-100">
              Video & Multimedia Immersion
            </h3>
            <p className="text-[11px] text-slate-400">
              Xem video ngữ cảnh thực tế của người bản xứ trên YouTube
              <span className="hidden sm:inline text-slate-500">
                {' '}
                · Phím <kbd className="font-mono text-slate-300">G</kbd> phát YouGlish · Phím{' '}
                <kbd className="font-mono text-slate-300">L</kbd> phát lại ·{' '}
                <kbd className="font-mono text-slate-300">K</kbd> phát/tạm dừng ·{' '}
                <kbd className="font-mono text-slate-300">[</kbd>/<kbd className="font-mono text-slate-300">]</kbd> video trước/sau ·{' '}
                <kbd className="font-mono text-slate-300">F</kbd> toàn màn hình
              </span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-rose-400/90 bg-rose-500/10 border border-rose-500/20 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
            <svg className="w-3 h-3 fill-rose-500" viewBox="0 0 24 24">
              <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
            </svg>
            YouTube Embedded
          </span>
        </div>
      </div>

      {/* Tabs & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-800/60">
        <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab('immersion')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'immersion'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Ngữ cảnh bản xứ (YouGlish)
          </button>
          <button
            onClick={() => setActiveTab('custom')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'custom'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Video tùy chọn
          </button>
        </div>

        {/* Accent Selector & YouGlish Action (for Immersion tab) */}
        {activeTab === 'immersion' && (
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-[11px] text-slate-400 mr-1 flex items-center gap-1">
                <Globe className="w-3 h-3 text-slate-500" /> Giọng:
              </span>
              {accentLabels.map((item) => (
                <button
                  key={item.key}
                  onClick={() => {
                    setAccent(item.key);
                    setIframeKey((prev) => prev + 1);
                  }}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-all ${
                    accent === item.key
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      : 'bg-slate-950/70 text-slate-400 hover:text-slate-200 border border-slate-800/80'
                  }`}
                  title={item.badge}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <a
              href={youGlishUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-semibold transition-all shadow-sm group"
              title="Mở ngữ cảnh YouGlish trong tab mới (không bị chặn bảo mật iframe)"
            >
              <span>Mở YouGlish ({accentLabels.find((a) => a.key === accent)?.label})</span>
              <ExternalLink className="w-3 h-3 text-amber-400/80 group-hover:translate-x-0.5 transition-transform" />
            </a>
          </div>
        )}
      </div>

      {/* Custom Video Input Form (for Custom tab) */}
      {activeTab === 'custom' && (
        <form onSubmit={handleCustomSubmit} className="flex gap-2">
          <input
            type="text"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="Dán link YouTube (ví dụ: https://www.youtube.com/watch?v=...) hoặc video ID"
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-rose-500"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5 flex-shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>Xem video</span>
          </button>
        </form>
      )}

      {/* Video Player Display Container */}
      <div className="space-y-3">
        <div ref={playerContainerRef} className={`relative w-full rounded-xl overflow-hidden bg-slate-950 border border-slate-800 shadow-xl group ${activeTab === 'immersion' ? 'h-[min(78vh,760px)] min-h-[560px]' : 'aspect-[16/10] sm:aspect-video'}`}>
          {isPlaying ? (
            <div className="relative w-full h-full">
              {activeTab === 'immersion' ? (
                <div ref={youglishHostRef} id={`youglish-${playerId}`} className="w-full h-full" />
              ) : currentEmbedUrl ? (
                <iframe
                  ref={iframeRef}
                  key={`${activeTab}-${accent}-${iframeKey}-${customVideoId}`}
                  src={currentEmbedUrl}
                  title={`Native usage of ${word}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-slate-400 space-y-2">
                  <Film className="w-10 h-10 text-slate-600" />
                  <p className="text-xs">Chưa có video YouTube nào được chọn.</p>
                  <p className="text-[11px] text-slate-500">
                    Vui lòng chuyển sang tab <strong>&ldquo;Ngữ cảnh bản xứ&rdquo;</strong> hoặc dán link YouTube để xem.
                  </p>
                </div>
              )}

              {/* Action Toolbar on Top Right of Player */}
              <div className="absolute top-2 right-2 flex items-center gap-1.5 z-20">
                {activeTab === 'immersion' && <>
                  <button onClick={() => moveYouGlishTrack('previous')} className="p-1.5 rounded-lg bg-slate-900/90 text-slate-200 border border-slate-700" title="Video trước ([)" aria-label="Video trước">‹</button>
                  <button onClick={() => moveYouGlishTrack('next')} className="p-1.5 rounded-lg bg-slate-900/90 text-slate-200 border border-slate-700" title="Video tiếp theo (])" aria-label="Video tiếp theo">›</button>
                </>}
                <button onClick={enterFullscreen} className="p-1.5 rounded-lg bg-slate-900/90 text-slate-200 border border-slate-700" title="Toàn màn hình video (F)" aria-label="Toàn màn hình video (F)"><Maximize className="w-3.5 h-3.5" /></button>
                <a
                  href={youGlishUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-amber-300 border border-amber-500/40 shadow-md backdrop-blur text-[11px] font-semibold transition-colors flex items-center gap-1"
                  title="Mở ngữ cảnh YouGlish trong tab mới"
                >
                  <span>YouGlish</span>
                  <ExternalLink className="w-3 h-3 text-amber-400" />
                </a>
                <button
                  onClick={replayVideo}
                  className="relative p-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-700/60 shadow-md backdrop-blur transition-colors"
                  title="Phát lại video (Phím L)"
                  aria-label="Phát lại video (Phím L)"
                  aria-keyshortcuts="l"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <kbd className="hidden sm:inline-flex items-center justify-center min-w-4 h-4 px-0.5 text-[9px] font-mono font-bold rounded bg-slate-950/95 text-rose-200 border border-rose-400/50 absolute -bottom-1 -right-1">
                    L
                  </kbd>
                </button>
                <button
                  onClick={stopVideo}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-700/60 shadow-md backdrop-blur transition-colors"
                  title="Đóng video"
                  aria-label="Close video"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            /* Poster & Preview Screen */
            <div className="w-full h-full flex flex-col items-center justify-center relative bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-6 text-center">
              {/* Radial background decoration */}
              <div className="absolute inset-0 bg-radial from-rose-500/10 via-transparent to-transparent opacity-70" />

              <div className="relative z-10 flex flex-col items-center max-w-md space-y-3">
                <button
                  onClick={playYouGlish}
                  className="relative w-16 h-16 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-600/40 hover:scale-110 active:scale-95 transition-all duration-200"
                  aria-label="Xem video YouGlish (Phím G)"
                  aria-keyshortcuts="g"
                  title="Xem video YouGlish (Phím G)"
                >
                  <Play className="w-7 h-7 fill-white translate-x-0.5" />
                  <kbd className="hidden sm:inline-flex items-center justify-center min-w-5 h-5 px-1 text-[10px] font-mono font-bold rounded-md bg-slate-950/90 text-rose-200 border border-rose-400/50 shadow absolute -bottom-1 -right-1">
                    G
                  </kbd>
                </button>

                <div>
                  <h4 className="text-base font-bold text-white tracking-wide flex items-center justify-center gap-2">
                    Xem người bản xứ phát âm <span className="text-rose-400 uppercase italic">&ldquo;{word}&rdquo;</span> trên YouGlish
                  </h4>
                  <p className="text-xs text-slate-400 mt-1">
                    Hàng nghìn trích đoạn video YouTube thực tế kèm phụ đề tương tác YouGlish.
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1 flex-wrap justify-center">
                  <button
                    onClick={playYouGlish}
                    className="px-4 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5"
                    aria-keyshortcuts="g"
                    title="Xem video YouGlish (Phím G)"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>Xem video YouGlish</span>
                    <kbd className="inline-flex items-center justify-center min-w-4 h-4 px-1 text-[10px] font-mono font-bold rounded bg-rose-950/50 text-rose-100 border border-rose-300/40">
                      G
                    </kbd>
                  </button>

                  <a
                    href={youGlishUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-xs font-semibold border border-amber-500/30 transition-colors flex items-center gap-1.5"
                    title="Mở ngữ cảnh YouGlish trong tab mới (không bị chặn bảo mật)"
                  >
                    <span>Mở YouGlish</span>
                    <ExternalLink className="w-3 h-3 text-amber-400" />
                  </a>

                  <button
                    onClick={() => speak(word)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700/80 transition-colors flex items-center gap-1.5"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-rose-400" />
                    <span>Nghe audio</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Listening Focus & Notes */}
        {video?.description && (
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-300 space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-400 font-semibold">
                <Sparkles className="w-4 h-4 flex-shrink-0" />
                <span>Mục tiêu lắng nghe (Listening Focus):</span>
              </div>
              <div className="flex items-center gap-2.5">
                {(translatedDesc || translateError) && !isTranslating && (
                  <button
                    type="button"
                    onClick={() => runTranslateDescription(true)}
                    className={`inline-flex items-center gap-1 text-[11px] transition-colors ${
                      translateError
                        ? 'text-rose-400 hover:text-rose-300 font-semibold'
                        : 'text-slate-400 hover:text-indigo-300'
                    }`}
                    title={translateError ? 'Thử dịch lại' : 'Dịch lại (bỏ qua cache)'}
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{translateError ? 'Thử lại' : 'Dịch lại'}</span>
                  </button>
                )}
                <button
                  onClick={handleTranslateDescription}
                  disabled={isTranslating}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-indigo-300 transition-colors disabled:opacity-50"
                >
                  <Languages className="w-3 h-3 text-indigo-400" />
                  <span>
                    {isTranslating
                      ? 'Đang dịch...'
                      : translatedDesc
                      ? 'Hiện tiếng Anh'
                      : 'Dịch tiếng Việt'}
                  </span>
                </button>
              </div>
            </div>

            {translateError ? (
              <p className="text-rose-400 pl-6 leading-relaxed">{translateError}</p>
            ) : (
              <p className="text-slate-300 pl-6 leading-relaxed">
                {translatedDesc || video.description}
              </p>
            )}
          </div>
        )}

        {/* External YouTube Quick Search Links */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="flex items-center gap-2 text-slate-400">
            <Search className="w-3.5 h-3.5 text-slate-500" />
            <span>Mở rộng tìm kiếm:</span>
          </div>

          <div className="flex items-center gap-3">
            <a
              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                `${word} english pronunciation in context`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-rose-400 hover:text-rose-300 font-semibold transition-colors"
            >
              <span>Tìm &ldquo;{word}&rdquo; trên YouTube</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <span className="text-slate-700">•</span>

            <a
              href={youGlishUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-orange-400 hover:text-orange-300 transition-colors"
              title="Tra cứu phát âm ngữ cảnh trên YouGlish"
            >
              <span>YouGlish</span>
              <ExternalLink className="w-3 h-3" />
            </a>

            <span className="text-slate-700">•</span>

            <a
              href={getCambridgeUrl(word)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 transition-colors"
              title="Tra cứu trên Cambridge Dictionary"
            >
              <span>Cambridge</span>
              <ExternalLink className="w-3 h-3" />
            </a>

            <span className="text-slate-700">•</span>

            <a
              href={getOxfordUrl(word)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 transition-colors"
              title="Tra cứu trên Oxford Learner's Dictionaries"
            >
              <span>Oxford</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
});
