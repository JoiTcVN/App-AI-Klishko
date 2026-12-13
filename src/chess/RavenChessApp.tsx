import {useCallback, useEffect, useRef, useState} from 'react';
import {
  BarChart3,
  Crown,
  History,
  Menu,
  Puzzle,
  Settings,
  Swords,
  UserCheck,
} from 'lucide-react';
import {
  createChessGameRecord,
  DEFAULT_CHESS_PROFILE,
  DEFAULT_CHESS_SETTINGS,
  deleteChessGameRecord,
  loadChessPuzzleProgress,
  saveChessProfile,
  saveChessPuzzleProgress,
  saveChessSettings,
  subscribeChessGames,
  subscribeChessProfile,
  subscribeChessSettings,
  updateChessGameAccuracy,
} from '../services/chessFirestore';
import {TIME_CONTROL_PRESETS} from './assets/witcherPieceManifest';
import {AiLobby} from './components/AiLobby';
import {ChessAnalysis} from './components/ChessAnalysis';
import {ChessGameView} from './components/ChessGameView';
import {ChessHistoryAndProfile} from './components/ChessHistoryAndProfile';
import {ChessHome} from './components/ChessHome';
import {ChessPuzzles} from './components/ChessPuzzles';
import {ChessSettingsPanel} from './components/ChessSettingsPanel';
import {MultiplayerLobby} from './components/MultiplayerLobby';
import {RavenLogo} from './components/RavenLogo';
import {chessSocketClient} from './multiplayer/chessSocketClient';
import {
  AiDifficultyId,
  ChessGameMode,
  ChessGameRecord,
  ChessProfileStats,
  ChessPuzzleProgress,
  ChessScreen,
  ChessSettingsPrefs,
  MultiplayerRoomState,
  PieceColor,
  TimeControlConfig,
} from './types/chess';
import {chessSound} from './utils/soundEffects';

interface RavenChessAppProps {
  uid: string;
  displayName: string;
  photoURL?: string;
  pendingRoomId?: string | null;
  onConsumePendingRoomId?: () => void;
  onOpenMobileMenu?: () => void;
  onNotify?: (toast: {title: string; body: string; tone: 'success' | 'error' | 'info'}) => void;
}

export function RavenChessApp({
  uid,
  displayName,
  photoURL,
  pendingRoomId,
  onConsumePendingRoomId,
  onOpenMobileMenu,
  onNotify,
}: RavenChessAppProps) {
  const [screen, setScreen] = useState<ChessScreen>('home');
  const [profile, setProfile] = useState<ChessProfileStats>(() => DEFAULT_CHESS_PROFILE(uid));
  const [settings, setSettings] = useState<ChessSettingsPrefs>(() => DEFAULT_CHESS_SETTINGS(uid));
  const [games, setGames] = useState<ChessGameRecord[]>([]);
  const [puzzleProgress, setPuzzleProgress] = useState<Record<string, ChessPuzzleProgress>>({});

  // Active Game Session Config
  const [gameSessionKey, setGameSessionKey] = useState<number>(1);
  const [activeMode, setActiveMode] = useState<ChessGameMode>('local');
  const [aiDifficultyId, setAiDifficultyId] = useState<AiDifficultyId>('intermediate');
  const [playerColor, setPlayerColor] = useState<PieceColor>('w');
  const [activeTimeControl, setActiveTimeControl] = useState<TimeControlConfig>(
    TIME_CONTROL_PRESETS[5],
  );
  const [activeRoom, setActiveRoom] = useState<MultiplayerRoomState | null>(null);
  const [analysisTarget, setAnalysisTarget] = useState<ChessGameRecord | null>(null);
  const [deepLinkJoining, setDeepLinkJoining] = useState(false);

  const profileRef = useRef(profile);
  profileRef.current = profile;

  // Sync Web Audio sound settings
  useEffect(() => {
    chessSound.setConfig(settings.soundEnabled, settings.soundVolume);
  }, [settings.soundEnabled, settings.soundVolume]);

  // Firestore Subscriptions scoped strictly to signed-in UID
  useEffect(() => {
    if (!uid) return;
    setProfile(DEFAULT_CHESS_PROFILE(uid));
    setSettings(DEFAULT_CHESS_SETTINGS(uid));
    setGames([]);

    const unsubProfile = subscribeChessProfile(uid, setProfile, (err) => {
      onNotify?.({title: 'Lỗi hồ sơ Raven Chess', body: err.message, tone: 'error'});
    });
    const unsubSettings = subscribeChessSettings(uid, setSettings, (err) => {
      onNotify?.({title: 'Lỗi cài đặt Raven Chess', body: err.message, tone: 'error'});
    });
    const unsubGames = subscribeChessGames(uid, setGames, (err) => {
      onNotify?.({title: 'Lỗi lịch sử ván cờ', body: err.message, tone: 'error'});
    });

    loadChessPuzzleProgress(uid)
      .then(setPuzzleProgress)
      .catch(() => undefined);

    return () => {
      unsubProfile();
      unsubSettings();
      unsubGames();
    };
  }, [uid]);

  // Handle /chess/room/ROOM_ID deep link
  useEffect(() => {
    if (!uid || !pendingRoomId) return;
    let cancelled = false;
    setDeepLinkJoining(true);

    chessSocketClient
      .joinRoom({
        roomId: pendingRoomId,
        displayName,
        photoURL,
        elo: profileRef.current.currentElo,
      })
      .then((room) => {
        if (cancelled) return;
        const mappedMode: ChessGameMode =
          room.kind === 'friend'
            ? 'friend'
            : room.matchMode === 'ranked'
              ? 'matchmaking_ranked'
              : room.matchMode === 'quick'
                ? 'matchmaking_quick'
                : room.matchMode === 'custom'
                  ? 'matchmaking_custom'
                  : 'matchmaking_casual';
        setActiveRoom(room);
        setActiveMode(mappedMode);
        setActiveTimeControl(room.timeControl);
        setPlayerColor(room.players.b?.uid === uid ? 'b' : 'w');
        setGameSessionKey((k) => k + 1);
        setScreen('game');
      })
      .catch((err) => {
        if (cancelled) return;
        onNotify?.({
          title: 'Không thể vào phòng đấu',
          body: err instanceof Error ? err.message : 'Phòng không tồn tại hoặc đã đầy.',
          tone: 'error',
        });
        setScreen('friend-lobby');
      })
      .finally(() => {
        if (!cancelled) {
          setDeepLinkJoining(false);
          onConsumePendingRoomId?.();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [uid, pendingRoomId]);

  const handleUpdateSettings = useCallback(
    (partial: Partial<ChessSettingsPrefs>) => {
      setSettings((prev) => {
        const next: ChessSettingsPrefs = {
          ...prev,
          ...partial,
          uid,
          updatedAt: new Date().toISOString(),
        };
        void saveChessSettings(uid, next);
        return next;
      });
    },
    [uid],
  );

  const handleNavigate = (target: ChessScreen) => {
    if (target === 'game') {
      // Launch Local Pass & Play directly from Home card
      const defaultTc =
        TIME_CONTROL_PRESETS.find((t) => t.id === settings.defaultTimeControlId) ??
        TIME_CONTROL_PRESETS[5];
      setActiveRoom(null);
      setActiveMode('local');
      setPlayerColor('w');
      setActiveTimeControl(defaultTc);
      setGameSessionKey((k) => k + 1);
    }
    setScreen(target);
  };

  const handleStartAiGame = (cfg: {
    difficultyId: AiDifficultyId;
    playerColor: PieceColor;
    timeControl: TimeControlConfig;
  }) => {
    setActiveRoom(null);
    setActiveMode('ai');
    setAiDifficultyId(cfg.difficultyId);
    setPlayerColor(cfg.playerColor);
    setActiveTimeControl(cfg.timeControl);
    setGameSessionKey((k) => k + 1);
    setScreen('game');
  };

  const handleEnterOnlineRoom = (room: MultiplayerRoomState) => {
    const mappedMode: ChessGameMode =
      room.kind === 'friend'
        ? 'friend'
        : room.matchMode === 'ranked'
          ? 'matchmaking_ranked'
          : room.matchMode === 'quick'
            ? 'matchmaking_quick'
            : room.matchMode === 'custom'
              ? 'matchmaking_custom'
              : 'matchmaking_casual';
    setActiveRoom(room);
    setActiveMode(mappedMode);
    setActiveTimeControl(room.timeControl);
    setPlayerColor(room.players.b?.uid === uid ? 'b' : 'w');
    setGameSessionKey((k) => k + 1);
    setScreen('game');
  };

  const handleGameFinished = useCallback(
    (gameInput: Omit<ChessGameRecord, 'createdAt' | 'updatedAt'>, eloDelta?: number) => {
      void createChessGameRecord(uid, gameInput).catch((err) => {
        onNotify?.({
          title: 'Không thể lưu ván cờ',
          body: err instanceof Error ? err.message : 'Lỗi Firestore',
          tone: 'error',
        });
      });

      const cur = profileRef.current;
      const isDraw = gameInput.result === 'draw';
      const isLocal = gameInput.mode === 'local';
      const playerWon =
        !isLocal &&
        ((gameInput.playerColor === 'w' && gameInput.result === 'white_win') ||
          (gameInput.playerColor === 'b' && gameInput.result === 'black_win'));
      const playerLost = !isLocal && !isDraw && !playerWon;

      const delta = typeof eloDelta === 'number' ? eloDelta : 0;
      const nextElo = Math.max(400, cur.currentElo + delta);
      const nextHighest = Math.max(cur.highestElo, nextElo);
      const openingCounts = {...(cur.openingCounts || {})};
      const op = gameInput.openingName || 'Khai cuộc tự do';
      openingCounts[op] = (openingCounts[op] || 0) + 1;

      const nextHistory =
        delta !== 0 || cur.eloHistory.length === 0
          ? [
              ...(cur.eloHistory || []).slice(-95),
              {
                date: new Date().toISOString(),
                elo: nextElo,
                delta,
                mode: gameInput.mode,
              },
            ]
          : cur.eloHistory;

      const updatedProfile: ChessProfileStats = {
        ...cur,
        currentElo: nextElo,
        highestElo: nextHighest,
        gamesPlayed: cur.gamesPlayed + 1,
        wins: cur.wins + (playerWon ? 1 : 0),
        losses: cur.losses + (playerLost ? 1 : 0),
        draws: cur.draws + (isDraw ? 1 : 0),
        totalPlayTimeSec: cur.totalPlayTimeSec + Math.max(0, gameInput.durationSec),
        openingCounts,
        eloHistory: nextHistory,
        updatedAt: new Date().toISOString(),
      };

      setProfile(updatedProfile);
      void saveChessProfile(uid, updatedProfile);
    },
    [uid, onNotify],
  );

  const handleRecordPuzzleAttempt = useCallback(
    (puzzleId: string, solved: boolean) => {
      const prev = puzzleProgress[puzzleId];
      const wasSolvedBefore = Boolean(prev?.solved);
      const nextAttempts = (prev?.attempts ?? 0) + 1;
      const nextSolved = wasSolvedBefore || solved;

      const entry: ChessPuzzleProgress = {
        id: puzzleId,
        uid,
        solved: nextSolved,
        attempts: nextAttempts,
        lastAttemptAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setPuzzleProgress((map) => ({...map, [puzzleId]: entry}));
      void saveChessPuzzleProgress(uid, puzzleId, nextSolved, nextAttempts);

      const cur = profileRef.current;
      const updatedProfile: ChessProfileStats = {
        ...cur,
        puzzlesAttempted: cur.puzzlesAttempted + 1,
        puzzlesSolved: cur.puzzlesSolved + (!wasSolvedBefore && solved ? 1 : 0),
        updatedAt: new Date().toISOString(),
      };
      setProfile(updatedProfile);
      void saveChessProfile(uid, updatedProfile);
    },
    [uid, puzzleProgress],
  );

  const navButtons: Array<{id: ChessScreen; label: string; icon: typeof Crown}> = [
    {id: 'home', label: 'Sảnh Chính', icon: Crown},
    {id: 'ai-lobby', label: 'Đấu AI', icon: Swords},
    {id: 'friend-lobby', label: 'Bạn Bè / Online', icon: UserCheck},
    {id: 'puzzles', label: 'Câu Đố', icon: Puzzle},
    {id: 'history', label: 'Lịch Sử', icon: History},
    {id: 'profile', label: 'Hồ Sơ', icon: BarChart3},
    {id: 'settings', label: 'Cài Đặt', icon: Settings},
  ];

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 rounded-2xl border border-[#A58A56]/25 bg-[#0F0E0D] p-3.5 sm:p-5 text-[#E6E0D2] shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
      {/* Top Bar inside Raven Chess Arena */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#A58A56]/20 pb-3.5">
        <div className="flex items-center gap-3">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Mở menu điều hướng"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#1B1A17] text-[#E6E0D2] lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setScreen('home')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <RavenLogo className="h-9 w-9 shrink-0" />
            <div>
              <div className="font-['Cinzel',serif] text-base font-bold tracking-wider text-[#E6E0D2]">
                RAVEN CHESS
              </div>
              <div className="text-[10px] tracking-[0.18em] text-[#A58A56]">
                THE WITCHER EDITION
              </div>
            </div>
          </button>
        </div>

        <nav className="flex flex-wrap items-center gap-1" aria-label="Điều hướng Raven Chess">
          {navButtons.map((btn) => {
            const Icon = btn.icon;
            const active =
              screen === btn.id ||
              (btn.id === 'friend-lobby' && screen === 'matchmaking-lobby');
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setScreen(btn.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#A58A56] text-[#101010] font-bold'
                    : 'text-[#B8B8B8] hover:bg-white/5 hover:text-[#E6E0D2]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{btn.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {deepLinkJoining && (
        <div className="rounded-xl border border-[#A58A56]/40 bg-[#1A1814] px-4 py-3 text-xs text-[#E6E0D2]">
          Đang kết nối vào phòng đấu theo liên kết mời...
        </div>
      )}

      {screen === 'home' && (
        <ChessHome
          profile={profile}
          displayName={displayName}
          onNavigate={handleNavigate}
          recentGamesCount={games.length}
        />
      )}

      {screen === 'ai-lobby' && (
        <AiLobby
          defaultTimeControlId={settings.defaultTimeControlId}
          onBack={() => setScreen('home')}
          onStartAiGame={handleStartAiGame}
        />
      )}

      {(screen === 'friend-lobby' || screen === 'matchmaking-lobby') && (
        <MultiplayerLobby
          initialTab={screen === 'matchmaking-lobby' ? 'matchmaking' : 'friend'}
          displayName={displayName}
          photoURL={photoURL}
          elo={profile.currentElo}
          initialJoinRoomId={pendingRoomId}
          onBack={() => setScreen('home')}
          onEnterRoom={handleEnterOnlineRoom}
        />
      )}

      {screen === 'game' && (
        <ChessGameView
          key={gameSessionKey}
          mode={activeMode}
          playerUid={uid}
          playerDisplayName={displayName}
          playerElo={profile.currentElo}
          aiDifficultyId={aiDifficultyId}
          initialPlayerColor={playerColor}
          timeControl={activeTimeControl}
          initialRoom={activeRoom}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onGameFinished={handleGameFinished}
          onOpenAnalysis={(g) => {
            setAnalysisTarget(g);
            setScreen('analysis');
          }}
          onExit={() => setScreen('home')}
        />
      )}

      {screen === 'puzzles' && (
        <ChessPuzzles
          settings={settings}
          puzzleProgress={puzzleProgress}
          onRecordPuzzleAttempt={handleRecordPuzzleAttempt}
          onBack={() => setScreen('home')}
        />
      )}

      {(screen === 'history' || screen === 'profile') && (
        <ChessHistoryAndProfile
          tab={screen}
          displayName={displayName}
          photoURL={photoURL}
          profile={profile}
          games={games}
          onSwitchTab={(t) => setScreen(t)}
          onAnalyzeGame={(g) => {
            setAnalysisTarget(g);
            setScreen('analysis');
          }}
          onDeleteGame={(id) => {
            void deleteChessGameRecord(uid, id);
          }}
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'analysis' && (
        <ChessAnalysis
          game={analysisTarget}
          games={games}
          settings={settings}
          onSelectGame={setAnalysisTarget}
          onSaveAccuracy={(gameId, wAcc, bAcc) => {
            void updateChessGameAccuracy(uid, gameId, wAcc, bAcc);
          }}
          onBack={() => setScreen('history')}
        />
      )}

      {screen === 'settings' && (
        <ChessSettingsPanel
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onBack={() => setScreen('home')}
        />
      )}
    </div>
  );
}
