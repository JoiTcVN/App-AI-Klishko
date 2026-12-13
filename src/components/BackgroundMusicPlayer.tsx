import {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Headphones,
  Music2,
  Pause,
  Play,
  Power,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  MusicPreferences,
  MusicTrack,
  SidebarLayoutMode,
} from '../types/note';

interface BackgroundMusicPlayerProps {
  prefs: MusicPreferences;
  onUpdatePrefs: (next: MusicPreferences) => void;
  allowAutoPlay?: boolean;
  sidebarLayout?: SidebarLayoutMode;
  sidebarPosition?: 'left' | 'right';
}

const PRIMARY_TRACK: MusicTrack = {
  id: 'rest-here-weary-traveler',
  title: 'Rest Here, Weary Traveler',
  artist: 'For Great Adventures Lie Ahead',
  genre: 'ambient',
  durationSec: 0,
  kind: 'asset',
  src: '/assets/aistudio/AudioTranscriberAI_Rest_Here_Weary_Traveler__For_Great_Adventures_Lie_Ahead_80955411.mp3',
};

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function BackgroundMusicPlayer({
  prefs,
  onUpdatePrefs,
  allowAutoPlay = false,
  sidebarLayout = 'expanded',
  sidebarPosition = 'left',
}: BackgroundMusicPlayerProps) {
  const [uploadedTracks, setUploadedTracks] = useState<MusicTrack[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string>(PRIMARY_TRACK.id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadedTracksRef = useRef<MusicTrack[]>([]);
  const autoPlayAttemptedRef = useRef(false);

  useEffect(() => {
    uploadedTracksRef.current = uploadedTracks;
  }, [uploadedTracks]);

  const allTracks = useMemo(
    () => [PRIMARY_TRACK, ...uploadedTracks],
    [uploadedTracks],
  );

  const currentTrack = useMemo(
    () => allTracks.find((t) => t.id === currentTrackId) ?? PRIMARY_TRACK,
    [allTracks, currentTrackId],
  );

  const activeAudioSrc =
    currentTrack.kind === 'asset'
      ? (currentTrack.src ?? PRIMARY_TRACK.src)
      : currentTrack.objectUrl;

  // Monitor network connectivity transparently
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Cleanup audio resources on unmount
  useEffect(() => {
    return () => {
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
      uploadedTracksRef.current.forEach((t) => {
        if (t.objectUrl) URL.revokeObjectURL(t.objectUrl);
      });
    };
  }, []);

  // Sync volume, mute, and loop to <audio>
  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.volume = prefs.muted ? 0 : prefs.volume;
      audioElRef.current.muted = prefs.muted;
      audioElRef.current.loop = prefs.repeat;
    }
  }, [prefs.volume, prefs.muted, prefs.repeat]);

  // Stop playback immediately if user disables background music
  useEffect(() => {
    if (!prefs.enabled && isPlaying) {
      setIsPlaying(false);
      audioElRef.current?.pause();
    }
  }, [prefs.enabled, isPlaying]);

  // Optional auto-play only if explicitly enabled in settings
  useEffect(() => {
    if (!allowAutoPlay || !prefs.enabled || autoPlayAttemptedRef.current) return;
    autoPlayAttemptedRef.current = true;
    const audio = audioElRef.current;
    if (!audio || !activeAudioSrc) return;
    audio
      .play()
      .then(() => {
        setIsPlaying(true);
      })
      .catch(() => {
        // Browser autoplay policy blocked silent startup; user can press Play manually
        setIsPlaying(false);
      });
  }, [allowAutoPlay, prefs.enabled, activeAudioSrc]);

  const startTrackPlayback = (track: MusicTrack, resetTime = false) => {
    if (!prefs.enabled) return;
    setPlaybackError(null);

    const src = track.kind === 'asset' ? track.src : track.objectUrl;
    if (!src) {
      setIsPlaying(false);
      setPlaybackError('Tệp âm thanh không khả dụng. Vui lòng thử lại.');
      return;
    }

    const audio = audioElRef.current;
    if (!audio) return;

    const loadedTrackId = audio.getAttribute('data-track-id');
    if (loadedTrackId !== track.id) {
      audio.src = src;
      audio.setAttribute('data-track-id', track.id);
      audio.load();
    } else if (resetTime) {
      audio.currentTime = 0;
    }

    audio.volume = prefs.muted ? 0 : prefs.volume;
    audio.muted = prefs.muted;
    audio.loop = prefs.repeat;

    audio
      .play()
      .then(() => {
        setIsPlaying(true);
      })
      .catch(() => {
        setIsPlaying(false);
        setPlaybackError(
          'Không thể phát tệp âm thanh này (trình duyệt chặn tự phát hoặc file lỗi).',
        );
      });
  };

  const handleTogglePlay = () => {
    if (!prefs.enabled) return;
    if (isPlaying) {
      audioElRef.current?.pause();
      setIsPlaying(false);
    } else {
      startTrackPlayback(currentTrack, false);
    }
  };

  const handleNextTrack = (autoAdvance = false) => {
    if (allTracks.length <= 1) {
      if (autoAdvance && prefs.repeat) {
        startTrackPlayback(currentTrack, true);
      }
      return;
    }
    const currentIdx = allTracks.findIndex((t) => t.id === currentTrack.id);
    let nextIdx = (currentIdx + 1) % allTracks.length;
    if (prefs.shuffle && allTracks.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * allTracks.length);
      } while (nextIdx === currentIdx);
    }
    const nextTrack = allTracks[nextIdx];
    setCurrentTrackId(nextTrack.id);
    setCurrentTime(0);
    setDuration(nextTrack.durationSec);
    if (isPlaying || autoAdvance) {
      startTrackPlayback(nextTrack, true);
    }
  };

  const handlePrevTrack = () => {
    if (allTracks.length <= 1 || currentTime > 3) {
      setCurrentTime(0);
      if (audioElRef.current) {
        audioElRef.current.currentTime = 0;
      }
      if (isPlaying) {
        startTrackPlayback(currentTrack, true);
      }
      return;
    }
    const currentIdx = allTracks.findIndex((t) => t.id === currentTrack.id);
    const prevIdx = (currentIdx - 1 + allTracks.length) % allTracks.length;
    const prevTrack = allTracks[prevIdx];
    setCurrentTrackId(prevTrack.id);
    setCurrentTime(0);
    setDuration(prevTrack.durationSec);
    if (isPlaying) {
      startTrackPlayback(prevTrack, true);
    }
  };

  const handleSeek = (value: number) => {
    setCurrentTime(value);
    if (audioElRef.current) {
      audioElRef.current.currentTime = value;
    }
  };

  const handleUploadFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const added: MusicTrack[] = Array.from(files).map((file, idx) => ({
      id: `upload-${Date.now()}-${idx}`,
      title: file.name.replace(/\.[^/.]+$/, ''),
      artist: 'Tệp âm thanh cá nhân',
      genre: 'ambient',
      durationSec: 0,
      kind: 'uploaded',
      objectUrl: URL.createObjectURL(file),
    }));

    setUploadedTracks((prev) => [...prev, ...added]);
    const first = added[0];
    setCurrentTrackId(first.id);
    setCurrentTime(0);
    setDuration(0);
    setPlaybackError(null);
    if (prefs.enabled) {
      startTrackPlayback(first, true);
    }
    e.target.value = '';
  };

  const progressPercent =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <>
      <audio
        ref={audioElRef}
        src={activeAudioSrc}
        data-track-id={currentTrack.id}
        preload="metadata"
        onLoadedMetadata={() => {
          if (audioElRef.current && Number.isFinite(audioElRef.current.duration)) {
            setDuration(audioElRef.current.duration);
          }
        }}
        onTimeUpdate={() => {
          if (audioElRef.current) {
            setCurrentTime(audioElRef.current.currentTime);
          }
        }}
        onEnded={() => {
          if (prefs.repeat) {
            return;
          }
          if (allTracks.length > 1) {
            handleNextTrack(true);
          } else {
            setIsPlaying(false);
            setCurrentTime(0);
          }
        }}
        onError={() => {
          setIsPlaying(false);
          setPlaybackError('Không thể tải hoặc phát tệp âm thanh này.');
        }}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        onChange={handleUploadFiles}
        className="hidden"
      />

      {/* Docked Player Container (never overlaps notes thanks to main bottom padding) */}
      <div
        className={`fixed bottom-3 left-3 right-3 z-40 pointer-events-none ${
          sidebarPosition === 'right'
            ? sidebarLayout === 'compact'
              ? 'lg:left-6 lg:right-[240px]'
              : 'lg:left-6 lg:right-[284px]'
            : sidebarLayout === 'compact'
              ? 'lg:left-[240px] lg:right-6'
              : 'lg:left-[284px] lg:right-6'
        }`}
      >
        <div className="mx-auto max-w-4xl pointer-events-auto">
          {prefs.minimized ? (
            /* Compact Mini Player Bar */
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-900/12 bg-white/85 px-3.5 py-2.5 shadow-[0_8px_30px_rgba(18,14,8,0.10)] backdrop-blur-xl dark:border-amber-200/20 dark:bg-[#14120E]/88">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePrefs({...prefs, enabled: !prefs.enabled})
                  }
                  aria-label={prefs.enabled ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
                  title={prefs.enabled ? 'Đang bật nhạc nền' : 'Nhạc nền đang tắt'}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                    prefs.enabled
                      ? 'bg-stone-950 text-amber-300 dark:bg-amber-400/18 dark:text-amber-300'
                      : 'bg-stone-900/5 text-stone-400 dark:bg-white/5'
                  }`}
                >
                  <Power className="h-4 w-4" />
                </button>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[13px] font-semibold text-stone-900 dark:text-[#F6F2E9]">
                      {prefs.enabled ? currentTrack.title : 'Nhạc nền đã tắt'}
                    </span>
                    <span className="hidden sm:inline truncate text-[11.5px] text-amber-800 dark:text-amber-300/80">
                      · {currentTrack.artist}
                    </span>
                  </div>
                  <div className="mt-1 h-1 w-32 sm:w-44 overflow-hidden rounded-full bg-stone-900/10 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-600 to-yellow-400 transition-all"
                      style={{width: `${progressPercent}%`}}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handlePrevTrack}
                  disabled={!prefs.enabled}
                  aria-label={allTracks.length > 1 ? 'Bài trước' : 'Phát lại từ đầu'}
                  title={allTracks.length > 1 ? 'Bài trước' : 'Phát lại từ đầu'}
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-700 hover:bg-stone-900/5 disabled:opacity-40 cursor-pointer dark:text-[#EAE4D7] dark:hover:bg-white/10"
                >
                  <SkipBack className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={handleTogglePlay}
                  disabled={!prefs.enabled}
                  aria-label={isPlaying ? 'Tạm dừng' : 'Phát nhạc'}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-950 text-amber-200 hover:bg-stone-800 disabled:opacity-40 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4 ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleNextTrack(false)}
                  disabled={!prefs.enabled || allTracks.length <= 1}
                  aria-label="Bài tiếp theo"
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-700 hover:bg-stone-900/5 disabled:opacity-40 cursor-pointer dark:text-[#EAE4D7] dark:hover:bg-white/10"
                >
                  <SkipForward className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onUpdatePrefs({...prefs, muted: !prefs.muted})}
                  aria-label={prefs.muted ? 'Bật tiếng' : 'Tắt tiếng'}
                  className="hidden sm:flex h-8 w-8 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-900/5 cursor-pointer dark:text-[#C5BEB0] dark:hover:bg-white/10"
                >
                  {prefs.muted || prefs.volume === 0 ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onUpdatePrefs({...prefs, minimized: false})}
                  aria-label="Mở rộng trình phát nhạc"
                  title="Mở rộng"
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-900/5 cursor-pointer dark:text-[#C5BEB0] dark:hover:bg-white/10"
                >
                  <ChevronUp className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            /* Expanded Glassmorphic Music Player */
            <div className="rounded-3xl border border-stone-900/12 bg-white/90 p-4 sm:p-5 shadow-2xl backdrop-blur-2xl dark:border-amber-200/20 dark:bg-[#14120E]/92 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-stone-950 text-amber-300 border border-amber-500/25 dark:bg-amber-400/15 dark:text-amber-300">
                    <Headphones className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-[14.5px] font-bold text-stone-950 dark:text-[#F6F2E9]">
                      {currentTrack.title}
                    </h3>
                    <p className="truncate text-[12px] text-stone-500 dark:text-[#9A9281]">
                      {currentTrack.artist}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-900/12 bg-white/85 px-3 py-1.5 text-[12px] font-medium text-stone-800 hover:bg-white cursor-pointer dark:border-amber-200/20 dark:bg-[#201C16] dark:text-amber-200"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Tải nhạc lên</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePrefs({...prefs, enabled: !prefs.enabled})
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12px] font-semibold cursor-pointer ${
                      prefs.enabled
                        ? 'bg-amber-500/15 text-amber-900 dark:bg-amber-400/20 dark:text-amber-200'
                        : 'bg-stone-900/10 text-stone-600 dark:bg-white/10 dark:text-[#9A9281]'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>{prefs.enabled ? 'Đang bật' : 'Đã tắt'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdatePrefs({...prefs, minimized: true})}
                    aria-label="Thu nhỏ thành Mini Player"
                    title="Thu nhỏ"
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-900/5 cursor-pointer dark:text-[#C5BEB0] dark:hover:bg-white/10"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Error / Offline status */}
              {(playbackError || isOffline) && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[12px] text-amber-900 dark:text-amber-200">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    {playbackError ??
                      'Bạn đang ngoại tuyến. Trình phát cần kết nối mạng nếu tệp âm thanh chưa được lưu đệm.'}
                  </span>
                </div>
              )}

              {/* Seekable Progress Bar */}
              <div className="flex items-center gap-3">
                <span className="font-mono text-[11px] tabular-nums text-stone-500 dark:text-[#9A9281]">
                  {formatTime(currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  value={currentTime}
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  aria-label="Tiến trình phát nhạc"
                  className="h-1.5 flex-1 cursor-pointer accent-amber-600 dark:accent-amber-400"
                />
                <span className="font-mono text-[11px] tabular-nums text-stone-500 dark:text-[#9A9281]">
                  {formatTime(duration)}
                </span>
              </div>

              {/* Controls Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {allTracks.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePrefs({...prefs, shuffle: !prefs.shuffle})
                      }
                      aria-label="Phát ngẫu nhiên"
                      aria-pressed={prefs.shuffle}
                      className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                        prefs.shuffle
                          ? 'bg-amber-500/18 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300'
                          : 'text-stone-500 hover:bg-stone-900/5 dark:text-[#9A9281]'
                      }`}
                    >
                      <Shuffle className="h-4 w-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handlePrevTrack}
                    disabled={!prefs.enabled}
                    aria-label={allTracks.length > 1 ? 'Bài trước' : 'Phát lại từ đầu'}
                    title={allTracks.length > 1 ? 'Bài trước' : 'Phát lại từ đầu'}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-700 hover:bg-stone-900/5 disabled:opacity-40 cursor-pointer dark:text-[#EAE4D7]"
                  >
                    <SkipBack className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    disabled={!prefs.enabled}
                    aria-label={isPlaying ? 'Tạm dừng' : 'Phát nhạc'}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-950 text-[#FAF8F3] hover:bg-stone-800 disabled:opacity-40 cursor-pointer dark:bg-gradient-to-r dark:from-amber-400 dark:to-yellow-500 dark:text-stone-950"
                  >
                    {isPlaying ? (
                      <Pause className="h-4 w-4" />
                    ) : (
                      <Play className="h-4 w-4 ml-0.5" />
                    )}
                  </button>

                  {allTracks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleNextTrack(false)}
                      disabled={!prefs.enabled}
                      aria-label="Bài tiếp theo"
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-700 hover:bg-stone-900/5 disabled:opacity-40 cursor-pointer dark:text-[#EAE4D7]"
                    >
                      <SkipForward className="h-4 w-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePrefs({...prefs, repeat: !prefs.repeat})
                    }
                    aria-label="Lặp lại"
                    aria-pressed={prefs.repeat}
                    className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                      prefs.repeat
                        ? 'bg-amber-500/18 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300'
                        : 'text-stone-500 hover:bg-stone-900/5 dark:text-[#9A9281]'
                    }`}
                  >
                    <Repeat className="h-4 w-4" />
                  </button>
                </div>

                {/* Volume Control */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePrefs({...prefs, muted: !prefs.muted})
                    }
                    aria-label={prefs.muted ? 'Bật tiếng' : 'Tắt tiếng'}
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-900/5 cursor-pointer dark:text-[#C5BEB0]"
                  >
                    {prefs.muted || prefs.volume === 0 ? (
                      <VolumeX className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={prefs.muted ? 0 : prefs.volume}
                    onChange={(e) =>
                      onUpdatePrefs({
                        ...prefs,
                        volume: Number(e.target.value),
                        muted: false,
                      })
                    }
                    aria-label="Âm lượng"
                    className="w-24 cursor-pointer accent-amber-600 dark:accent-amber-400"
                  />
                </div>
              </div>

              {/* Track switcher if user uploaded extra local files */}
              {uploadedTracks.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-900/10 dark:border-white/10">
                  <span className="text-[11.5px] font-medium text-stone-500 dark:text-[#9A9281]">
                    Danh sách phát:
                  </span>
                  {allTracks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setCurrentTrackId(t.id);
                        setCurrentTime(0);
                        setDuration(t.durationSec);
                        startTrackPlayback(t, true);
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] font-medium cursor-pointer ${
                        currentTrack.id === t.id
                          ? 'bg-stone-950 text-[#FAF8F3] dark:bg-amber-400/20 dark:text-amber-200'
                          : 'bg-stone-900/5 text-stone-700 dark:bg-white/5 dark:text-[#C5BEB0]'
                      }`}
                    >
                      <Music2 className="h-3 w-3" />
                      <span className="max-w-[160px] truncate">{t.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
