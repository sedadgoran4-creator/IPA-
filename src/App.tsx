import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileArchive,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { IpaPanel } from './components/IpaPanel';
import { gameAudio } from './game/audio';
import { GameEngine } from './game/engine';
import { clearHistory, loadGameData, recordRun, saveGameData } from './game/storage';
import type { Difficulty, GameMode, HudSnapshot, RunStats, StoredGameData } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [stored, setStored] = useState<StoredGameData>(() => loadGameData());
  const [sheetOpen, setSheetOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'TITLE_MENU',
    mode: 'sky_jump',
    difficulty: 'normal',
    score: 0,
    bestScore: 0,
    stars: 0,
    height: 0,
    combo: 0,
    fps: 60,
    timeLeft: 30,
    avgReactionMs: 0,
    bestReactionMs: 0,
    hits: 0,
    misses: 0,
    lastRun: null,
  });

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    gameAudio.setEnabled(stored.soundEnabled);
  }, [stored.soundEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(
      canvas,
      (snapshot) => setHud(snapshot),
      (run: RunStats) => {
        setStored((prev) => recordRun(prev, run));
      }
    );
    engine.setBestScores(stored.bestSkyJump, stored.bestReflex);
    engineRef.current = engine;

    const handleResize = () => engine.resize();
    window.addEventListener('resize', handleResize);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        engine.setKey('left', true);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        engine.setKey('right', true);
      } else if (e.key === ' ') {
        e.preventDefault();
        engine.togglePause();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        engine.setKey('left', false);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        engine.setKey('right', false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleModeChange = (mode: GameMode) => {
    engineRef.current?.setMode(mode);
  };

  const handleDifficultyChange = (diff: Difficulty) => {
    engineRef.current?.setDifficulty(diff);
  };

  const handleToggleSound = () => {
    setStored((prev) => {
      const next = { ...prev, soundEnabled: !prev.soundEnabled };
      saveGameData(next);
      return next;
    });
  };

  const handleToggleTouchControls = () => {
    setStored((prev) => {
      const next = { ...prev, showTouchControls: !prev.showTouchControls };
      saveGameData(next);
      return next;
    });
  };

  const handleClearHistory = () => {
    setStored((prev) => {
      const next = clearHistory(prev);
      engineRef.current?.setBestScores(0, 0);
      return next;
    });
  };

  const bindTouchDir = (dir: -1 | 1) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      gameAudio.unlock();
      engineRef.current?.setTouchButtonDir(dir);
    },
    onPointerUp: () => engineRef.current?.setTouchButtonDir(0),
    onPointerCancel: () => engineRef.current?.setTouchButtonDir(0),
    onPointerLeave: () => engineRef.current?.setTouchButtonDir(0),
  });

  const isSkyJump = hud.mode === 'sky_jump';

  return (
    <div
      dir="rtl"
      className="h-[100dvh] w-full flex flex-col lg:flex-row overflow-hidden bg-slate-50 text-slate-900 select-none"
    >
      {/* Main Interactive Game Stage */}
      <main className="relative flex-1 min-h-0 overflow-hidden">
        <canvas
          ref={canvasRef}
          className="block w-full h-full touch-none cursor-pointer"
          onPointerDown={(e) => engineRef.current?.handlePointerDown(e.clientX, e.clientY)}
          onPointerMove={(e) => engineRef.current?.handlePointerMove(e.clientX)}
          onPointerUp={() => engineRef.current?.handlePointerUp()}
          onPointerCancel={() => engineRef.current?.handlePointerUp()}
        />

        {/* Compact Top HUD (under 15% mobile height) */}
        <header className="absolute top-0 inset-x-0 z-20 flex items-center justify-between gap-4 px-4 pt-[max(env(safe-area-inset-top),12px)] pb-2 pointer-events-none">
          <div className="flex items-center gap-2.5 text-slate-900 pointer-events-none min-w-0">
            <span className="text-lg font-extrabold tracking-tight tabular-nums font-mono whitespace-nowrap">
              {hud.score}
            </span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="text-xs font-semibold text-slate-700 tabular-nums whitespace-nowrap">
              باشترین {hud.bestScore}
            </span>
            {hud.mode === 'reflex_tap' && hud.phase === 'PLAYING' && (
              <>
                <span className="text-slate-400" aria-hidden="true">·</span>
                <span className="text-xs font-bold text-sky-700 tabular-nums font-mono whitespace-nowrap">
                  {Math.ceil(hud.timeLeft)}s
                </span>
              </>
            )}
            {isSkyJump && hud.phase === 'PLAYING' && hud.stars > 0 && (
              <>
                <span className="text-slate-400 hidden sm:inline" aria-hidden="true">·</span>
                <span className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-amber-700 tabular-nums whitespace-nowrap">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                  {hud.stars}
                </span>
              </>
            )}
            <span className="hidden md:inline text-slate-400" aria-hidden="true">·</span>
            <span className="hidden md:inline text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
              {hud.fps} FPS
            </span>
          </div>

          <div className="flex items-center gap-2 pointer-events-auto shrink-0">
            <button
              type="button"
              onClick={handleToggleSound}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-white/85 backdrop-blur-md border border-slate-900/10 text-slate-800 inline-flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
              aria-label={stored.soundEnabled ? 'بێدەنگکردن' : 'چالاککردنی دەنگ'}
            >
              {stored.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {(hud.phase === 'PLAYING' || hud.phase === 'PAUSED') && (
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-white/85 backdrop-blur-md border border-slate-900/10 text-slate-800 inline-flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
                aria-label={hud.phase === 'PAUSED' ? 'بەردەوامبوون' : 'وەستان'}
              >
                {hud.phase === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="lg:hidden min-h-[40px] px-3 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileArchive className="w-3.5 h-3.5" />
              <span>APK / IPA</span>
            </button>
          </div>
        </header>

        {/* Bottom Thumb Controls (mobile-friendly during Sky Jump) */}
        {isSkyJump && hud.phase === 'PLAYING' && stored.showTouchControls && (
          <div className="absolute bottom-0 inset-x-0 z-20 flex items-center justify-between px-5 pb-[max(env(safe-area-inset-bottom),16px)] pointer-events-none">
            <button
              type="button"
              {...bindTouchDir(1)}
              className="pointer-events-auto w-[72px] h-[60px] rounded-2xl bg-white/75 backdrop-blur-md border border-slate-900/10 text-slate-900 inline-flex items-center justify-center active:scale-95 active:bg-white transition-all shadow-sm cursor-pointer"
              aria-label="بەرەو ڕاست"
            >
              <ChevronRight className="w-7 h-7" />
            </button>
            <button
              type="button"
              {...bindTouchDir(-1)}
              className="pointer-events-auto w-[72px] h-[60px] rounded-2xl bg-white/75 backdrop-blur-md border border-slate-900/10 text-slate-900 inline-flex items-center justify-center active:scale-95 active:bg-white transition-all shadow-sm cursor-pointer"
              aria-label="بەرەو چەپ"
            >
              <ChevronLeft className="w-7 h-7" />
            </button>
          </div>
        )}

        {/* Title Menu Overlay */}
        {hud.phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-10 flex items-center justify-center p-5">
            <div className="w-full max-w-sm rounded-3xl bg-white/90 backdrop-blur-md p-6 sm:p-7 border border-slate-900/10 shadow-xl text-center">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight text-balance">
                بازدانی ئاسمان
              </h1>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {isSkyJump
                  ? 'باز بدە بۆ سەرەوە، ئەستێرە کۆبکەرەوە و خێرایی دەستلێدان لەسەر مۆبایل تاقیبکەرەوە.'
                  : 'لە ٣٠ چرکەدا بازنەکان بە خێراترین کات بپێکە بۆ پێوانی خێرایی دەستلێدان.'}
              </p>

              {/* Mode Selector */}
              <div className="mt-5 grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => handleModeChange('sky_jump')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    isSkyJump ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  بازدانی ئاسمان
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange('reflex_tap')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    !isSkyJump ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  تێستی دەستلێدان
                </button>
              </div>

              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="mt-4 w-full min-h-[48px] px-6 py-3 rounded-xl bg-slate-900 text-white text-base font-bold hover:bg-slate-800 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>دەستپێکردن</span>
              </button>

              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                className="lg:hidden mt-3 w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <FileArchive className="w-4 h-4 text-sky-600" />
                <span>داگرتنی APK و IPA</span>
              </button>

              <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500 tabular-nums">
                <span>باشترین خاڵ: {hud.bestScore}</span>
                <span aria-hidden="true">·</span>
                <span>{isSkyJump ? 'دەستلێدان / Arrow' : 'تاقیکردنەوەی 30s'}</span>
              </div>
            </div>
          </div>
        )}

        {/* Paused Overlay */}
        {hud.phase === 'PAUSED' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/30 backdrop-blur-sm p-5">
            <div className="w-full max-w-xs rounded-3xl bg-white p-6 shadow-2xl text-center space-y-4">
              <h2 className="text-xl font-extrabold text-slate-900">وەستێنراوە</h2>
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="w-full min-h-[46px] rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-colors cursor-pointer"
              >
                بەردەوامبوون
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
              >
                گەڕانەوە بۆ سەرەتا
              </button>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {hud.phase === 'GAME_OVER' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/25 backdrop-blur-sm p-5">
            <div className="w-full max-w-sm rounded-3xl bg-white/95 p-6 sm:p-7 border border-slate-200 shadow-2xl text-center">
              <h2 className="text-2xl font-extrabold text-slate-900">یاری تەواو بوو</h2>

              <div className="mt-4 py-4 border-y border-slate-100 grid grid-cols-2 gap-4 tabular-nums">
                <div>
                  <span className="block text-xs text-slate-500">خاڵ</span>
                  <span className="text-2xl font-extrabold font-mono text-slate-900">
                    {hud.score}
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-slate-500">باشترین</span>
                  <span className="text-2xl font-extrabold font-mono text-sky-600">
                    {hud.bestScore}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600 tabular-nums">
                {hud.mode === 'sky_jump' ? (
                  <>
                    <span>بەرزی: {hud.height}m</span>
                    <span aria-hidden="true">·</span>
                    <span>ئەستێرە: {hud.stars}</span>
                  </>
                ) : (
                  <>
                    <span>تێکڕا: {hud.avgReactionMs} ms</span>
                    <span aria-hidden="true">·</span>
                    <span>خێراترین: {hud.bestReactionMs || 0} ms</span>
                    <span aria-hidden="true">·</span>
                    <span>پێکان: {hud.hits}</span>
                  </>
                )}
              </div>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => engineRef.current?.startGame()}
                  className="w-full min-h-[48px] rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>دووبارە</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToMenu()}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  گەڕانەوە بۆ سەرەتا
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Offline Connectivity Toast */}
        {!isOnline && (
          <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-lg">
            <WifiOff className="w-3.5 h-3.5 text-amber-400" />
            <span>ئۆفلاین — یاری بێ ئینتەرنێت کاردەکات</span>
          </div>
        )}
      </main>

      {/* Desktop Right-Hand Side Panel (IPA Export & Test Settings) */}
      <aside className="hidden lg:flex lg:w-[372px] xl:w-[400px] shrink-0 flex-col h-full border-r border-slate-200 bg-white overflow-y-auto p-6">
        <IpaPanel
          mode={hud.mode}
          difficulty={hud.difficulty}
          soundEnabled={stored.soundEnabled}
          showTouchControls={stored.showTouchControls}
          bestSkyJump={stored.bestSkyJump}
          bestReflex={stored.bestReflex}
          history={stored.history}
          onModeChange={handleModeChange}
          onDifficultyChange={handleDifficultyChange}
          onToggleSound={handleToggleSound}
          onToggleTouchControls={handleToggleTouchControls}
          onClearHistory={handleClearHistory}
        />
      </aside>

      {/* Mobile Bottom Sheet for IPA Export & Settings */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-slate-900/45 backdrop-blur-sm"
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="w-full max-h-[88dvh] rounded-t-3xl bg-white shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-3 pb-2 px-5 flex items-center justify-between border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <FileArchive className="w-4 h-4 text-sky-600" />
                <span className="text-sm font-bold text-slate-900">داگرتنی ئەندرۆید (APK) و ئایفۆن (IPA)</span>
              </div>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-lg inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="داخستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto pb-[max(env(safe-area-inset-bottom),24px)]">
              <IpaPanel
                mode={hud.mode}
                difficulty={hud.difficulty}
                soundEnabled={stored.soundEnabled}
                showTouchControls={stored.showTouchControls}
                bestSkyJump={stored.bestSkyJump}
                bestReflex={stored.bestReflex}
                history={stored.history}
                onModeChange={(m) => {
                  handleModeChange(m);
                  setSheetOpen(false);
                }}
                onDifficultyChange={handleDifficultyChange}
                onToggleSound={handleToggleSound}
                onToggleTouchControls={handleToggleTouchControls}
                onClearHistory={handleClearHistory}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
