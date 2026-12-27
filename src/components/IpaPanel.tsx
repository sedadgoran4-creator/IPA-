import React, { useState } from 'react';
import {
  Check,
  Download,
  FileArchive,
  FileCode2,
  RotateCcw,
  Smartphone,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { downloadIpaProjectZip, downloadStandaloneHtmlFile } from '../game/ipaExport';
import type { Difficulty, GameMode, RunStats } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface IpaPanelProps {
  mode: GameMode;
  difficulty: Difficulty;
  soundEnabled: boolean;
  showTouchControls: boolean;
  bestSkyJump: number;
  bestReflex: number;
  history: RunStats[];
  onModeChange: (mode: GameMode) => void;
  onDifficultyChange: (diff: Difficulty) => void;
  onToggleSound: () => void;
  onToggleTouchControls: () => void;
  onClearHistory: () => void;
}

export const IpaPanel: React.FC<IpaPanelProps> = ({
  mode,
  difficulty,
  soundEnabled,
  showTouchControls,
  bestSkyJump,
  bestReflex,
  history,
  onModeChange,
  onDifficultyChange,
  onToggleSound,
  onToggleTouchControls,
  onClearHistory,
}) => {
  const [appName, setAppName] = useState('Bazdani Asman');
  const [bundleId, setBundleId] = useState('com.kurdish.testgame');
  const [version, setVersion] = useState('1.0.0');
  const [exporting, setExporting] = useState(false);
  const [downloadedFile, setDownloadedFile] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);
    setDownloadedFile(null);
    try {
      const name = await downloadIpaProjectZip({ appName, bundleId, version });
      setDownloadedFile(name);
    } catch {
      setExportError('کێشەیەک ڕوویدا لە ئامادەکردنی فایلەکە. تکایە دووبارە هەوڵبدەرەوە.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportHtml = () => {
    setExportError(null);
    try {
      const name = downloadStandaloneHtmlFile(appName);
      setDownloadedFile(name);
    } catch {
      setExportError('کێشەیەک ڕوویدا لە داگرتنی فایلەکە. تکایە دووبارە هەوڵبدەرەوە.');
    }
  };

  const diffOptions: Array<{ id: Difficulty; label: string }> = [
    { id: 'easy', label: 'ئاسان' },
    { id: 'normal', label: 'ئاسایی' },
    { id: 'hard', label: 'توند' },
  ];

  return (
    <div className="flex flex-col gap-6 text-slate-900">
      {/* Honest IPA note + Export form */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <FileArchive className="w-4 h-4 text-sky-600 shrink-0" />
          <h2 className="text-sm font-bold text-slate-900">فایلی ئەندرۆید (APK) و ئایفۆن (IPA)</h2>
        </div>
        <p className="text-xs leading-relaxed text-slate-600">
          یەک پاکێجی <span className="font-mono font-semibold text-slate-800">.zip</span> دابگرە کە لە
          <strong> GitHub Actions</strong> هەردوو فایلی <strong>APK</strong> (بۆ ئەندرۆید) و{' '}
          <strong>IPA</strong> (بۆ ESign لە ئایفۆن) بە یەکجار دروست دەکات.
        </p>

        <div className="space-y-2 pb-1">
          <a
            href="/BazdaniAsman.mobileconfig"
            download="BazdaniAsman.mobileconfig"
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-bold hover:bg-sky-700 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>هێنانە سەر شاشە بێ سافاری (.mobileconfig)</span>
          </a>
          <p className="text-[11px] leading-relaxed text-slate-600">
            کلیک بکە → <strong>Allow</strong> → بچۆ ناو <strong>Settings</strong> →{' '}
            <strong>Profile Downloaded</strong> → <strong>Install</strong>. یاریەکە بێ هیچ ڕووکەشێکی
            سافاری دێتە سەر شاشەی ئایفۆن!
          </p>
        </div>

        <div className="h-px bg-slate-200" />

        <div className="space-y-2.5 pt-1">
          <div>
            <label htmlFor="ipa-app-name" className="block text-xs font-medium text-slate-600 mb-1">
              ناوی ئەپ
            </label>
            <input
              id="ipa-app-name"
              type="text"
              dir="ltr"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
              placeholder="Bazdani Asman"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label htmlFor="ipa-bundle-id" className="block text-xs font-medium text-slate-600 mb-1">
                Bundle ID
              </label>
              <input
                id="ipa-bundle-id"
                type="text"
                dir="ltr"
                value={bundleId}
                onChange={(e) => setBundleId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                placeholder="com.kurdish.testgame"
              />
            </div>
            <div>
              <label htmlFor="ipa-version" className="block text-xs font-medium text-slate-600 mb-1">
                وەشان
              </label>
              <input
                id="ipa-version"
                type="text"
                dir="ltr"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                placeholder="1.0.0"
              />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={exporting}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 active:scale-[0.98] disabled:opacity-60 transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{exporting ? 'ئامادە دەکرێت...' : 'داگرتنی APK + IPA (.zip)'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportHtml}
            className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <FileCode2 className="w-4 h-4 shrink-0 text-sky-600" />
            <span>داگرتنی یاری وەک یەک فایل (.html)</span>
          </button>
        </div>

        {downloadedFile && (
          <div className="flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
            <Check className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <div className="min-w-0">
              <p className="font-semibold">فایلەکە داگیرا!</p>
              <p className="truncate font-mono text-[11px] opacity-80" dir="ltr">
                {downloadedFile}
              </p>
            </div>
          </div>
        )}

        {exportError && (
          <p className="text-xs text-rose-600 font-medium">{exportError}</p>
        )}

        <PWAInstallButton />

        <div className="pt-1 text-[11px] leading-relaxed text-slate-500 space-y-1.5">
          <p className="font-semibold text-slate-700">بە ٣ هەنگاو:</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>فایلی <span className="font-mono">.zip</span> دابگرە و بیخەرە ناو ڕیپۆزیتۆرییەکی GitHub.</li>
            <li>لە بەشی <strong>Actions</strong> هەردوو فایلی <strong>Android-APK</strong> و <strong>iPhone-ESign-IPA</strong> دابگرە.</li>
            <li>بۆ ئەندرۆید ڕاستەوخۆ دایبمەزرێنە؛ بۆ ئایفۆن بیبەرە ناو <strong>ESign</strong>.</li>
          </ol>
        </div>
      </section>

      <div className="h-px bg-slate-200" />

      {/* Game Mode & Settings */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-slate-600 shrink-0" />
          <h2 className="text-sm font-bold text-slate-900">ڕێکخستنی تاقیکردنەوە</h2>
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-600 mb-1.5">جۆری یاری</span>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => onModeChange('sky_jump')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'sky_jump'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              بازدانی ئاسمان
            </button>
            <button
              type="button"
              onClick={() => onModeChange('reflex_tap')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'reflex_tap'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              تێستی دەستلێدان
            </button>
          </div>
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-600 mb-1.5">ئاستی قورسی</span>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100">
            {diffOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onDifficultyChange(opt.id)}
                className={`min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  difficulty === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            className="min-h-[40px] px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-sky-600" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            <span>{soundEnabled ? 'دەنگ کارایە' : 'بێدەنگە'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleTouchControls}
            className="min-h-[40px] px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
            <span>{showTouchControls ? 'دوگمە دیارە' : 'دوگمە شاراوە'}</span>
          </button>
        </div>
      </section>

      <div className="h-px bg-slate-200" />

      {/* Scores & Recent Test History */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">تۆماری باشترین ئەنجامەکان</h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
              aria-label="سڕینەوەی تۆمار"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>سڕینەوە</span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums py-1">
          <span>بازدانی ئاسمان</span>
          <span className="font-bold text-slate-900 font-mono">{bestSkyJump}</span>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums py-1 border-t border-slate-100">
          <span>تێستی دەستلێدان</span>
          <span className="font-bold text-slate-900 font-mono">{bestReflex}</span>
        </div>

        {history.length > 0 && (
          <div className="pt-2 space-y-2">
            <p className="text-xs font-medium text-slate-500">دوایین تاقیکردنەوەکان</p>
            <ul className="divide-y divide-slate-100">
              {history.slice(0, 5).map((run, idx) => (
                <li key={`${run.timestamp}-${idx}`} className="py-2 flex items-center justify-between text-xs">
                  <div className="text-slate-700 font-medium truncate">
                    {run.mode === 'sky_jump' ? 'بازدان' : 'دەستلێدان'}
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="text-slate-500 font-normal">
                      {run.difficulty === 'easy' ? 'ئاسان' : run.difficulty === 'normal' ? 'ئاسایی' : 'توند'}
                    </span>
                  </div>
                  <div className="font-mono tabular-nums text-slate-900 font-semibold whitespace-nowrap shrink-0">
                    {run.score}
                    {run.mode === 'reflex_tap' && run.avgReactionMs ? (
                      <span className="text-slate-500 font-normal mr-1.5">
                        ({run.avgReactionMs}ms)
                      </span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
};
