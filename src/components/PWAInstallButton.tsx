import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 text-white font-semibold hover:bg-sky-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'min-h-[40px] px-3 py-2 text-xs' : 'w-full min-h-[44px] px-4 py-2.5 text-sm'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>دابەزاندن وەک ئەپ</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-slate-800 font-semibold hover:bg-slate-50 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'min-h-[40px] px-3 py-2 text-xs' : 'w-full min-h-[44px] px-4 py-2.5 text-sm'
        }`}
      >
        <Share className="w-4 h-4 shrink-0" />
        <span>{isIOS ? 'دابەزاندن بۆ iPhone' : 'ڕێنمایی دابەزاندنی iOS'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4"
          dir="rtl"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="text-base font-bold text-slate-900">
                دابەزاندن لەسەر iPhone وەک ئەپ
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="داخستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-3 text-sm text-slate-700 leading-relaxed list-decimal list-inside">
              <li>ئەم لینکە لە وێبگەڕی <strong>Safari</strong> لەسەر ئایفۆن بکەرەوە.</li>
              <li>لە خوارەوە کلیک لە دوگمەی <strong>Share (هاوبەشکردن)</strong> بکە.</li>
              <li>بگەڕێ و کلیک لە <strong>Add to Home Screen</strong> بکە.</li>
              <li>لە سەرەوە کلیک لە <strong>Add</strong> بکە؛ ئێستا یاریەکە بێ چوارچێوەی وێبگەڕ کاردەکات.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
            >
              تێگەیشتم
            </button>
          </div>
        </div>
      )}
    </>
  );
};
