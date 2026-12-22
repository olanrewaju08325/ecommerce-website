import { useState, useEffect } from 'react';
import { Download, Share, PlusSquare, MoreVertical, MonitorSmartphone, X, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const DISMISS_KEY = 'lima_pwa_banner_dismissed_at';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

interface PWAInstallButtonProps {
  variant?: 'navbar' | 'menu' | 'footer' | 'banner';
  onAction?: () => void;
}

export function PWAInstallButton({ variant = 'navbar', onAction }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [bannerVisible, setBannerVisible] = useState(false);

  useEffect(() => {
    if (variant !== 'banner' || isInstalled) {
      setBannerVisible(false);
      return;
    }

    try {
      const raw = localStorage.getItem(DISMISS_KEY);
      if (raw && Date.now() - Number(raw) < DISMISS_TTL_MS) {
        return;
      }
    } catch {
      // Ignore storage access errors
    }

    const timer = window.setTimeout(() => {
      if (isInstallable || isIOS) {
        setBannerVisible(true);
      }
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [variant, isInstalled, isInstallable, isIOS]);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
      setBannerVisible(false);
      onAction?.();
      return;
    }
    setShowGuide(true);
  };

  const handleDismissBanner = () => {
    setBannerVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage access errors
    }
  };

  const guideModal = showGuide ? (
    <div
      className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
      onClick={() => setShowGuide(false)}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 p-6 shadow-2xl text-gray-900 dark:text-white space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/pwa-192x192.png"
              alt="Lima Essential Variety Store app icon"
              className="w-12 h-12 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white shrink-0"
            />
            <div>
              <h2 id="pwa-install-title" className="text-lg font-black leading-tight text-gray-900 dark:text-white">
                Install Lima Store
              </h2>
              <p className="text-xs font-medium text-gray-600 dark:text-gray-300 mt-0.5">
                Add to your home screen for fast one-tap shopping
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close install instructions"
            onClick={() => setShowGuide(false)}
            className="p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {isIOS ? (
          <ol className="space-y-3 text-sm text-gray-800 dark:text-gray-200">
            <li className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
              <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-black flex items-center justify-center shrink-0">1</span>
              <span className="flex-1">
                Tap the <Share className="inline w-4 h-4 mx-0.5 text-primary align-text-bottom" aria-hidden="true" /> <strong>Share</strong> button in Safari&apos;s toolbar.
              </span>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
              <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-black flex items-center justify-center shrink-0">2</span>
              <span className="flex-1">
                Scroll down and tap <PlusSquare className="inline w-4 h-4 mx-0.5 text-primary align-text-bottom" aria-hidden="true" /> <strong>Add to Home Screen</strong>.
              </span>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
              <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-black flex items-center justify-center shrink-0">3</span>
              <span className="flex-1">
                Tap <strong>Add</strong> in the top-right corner to install the app.
              </span>
            </li>
          </ol>
        ) : isAndroid ? (
          <ol className="space-y-3 text-sm text-gray-800 dark:text-gray-200">
            <li className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
              <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-black flex items-center justify-center shrink-0">1</span>
              <span className="flex-1">
                Open this page in <strong>Chrome</strong> and tap the <MoreVertical className="inline w-4 h-4 mx-0.5 text-primary align-text-bottom" aria-hidden="true" /> menu button.
              </span>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
              <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-black flex items-center justify-center shrink-0">2</span>
              <span className="flex-1">
                Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
              </span>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
              <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-black flex items-center justify-center shrink-0">3</span>
              <span className="flex-1">
                Confirm by tapping <strong>Install</strong>.
              </span>
            </li>
          </ol>
        ) : (
          <div className="space-y-3 text-sm text-gray-800 dark:text-gray-200">
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
              <MonitorSmartphone className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                In <strong>Chrome</strong> or <strong>Edge</strong>, click the <strong>Install</strong> icon inside the right side of your address bar, or open the browser menu and select <strong>Install Lima Essential Variety Store</strong>.
              </p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setShowGuide(false);
            onAction?.();
          }}
          className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-extrabold text-sm hover:bg-primary/90 transition-colors"
        >
          Got it
        </button>
      </div>
    </div>
  ) : null;

  if (variant === 'banner') {
    if (!bannerVisible && !showGuide) return null;
    return (
      <>
        {bannerVisible && (
          <div
            role="region"
            aria-label="Install app prompt"
            className="fixed bottom-[5.25rem] md:bottom-5 left-3 right-[4.5rem] sm:right-[4.75rem] md:right-auto md:max-w-sm z-40 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-2xl p-2.5 sm:p-3.5 flex items-center gap-2.5 sm:gap-3 animate-in fade-in slide-in-from-bottom-4 duration-300"
          >
            <img
              src="/pwa-192x192.png"
              alt=""
              className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl border border-gray-200 bg-white shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="text-xs sm:text-sm font-black text-gray-900 dark:text-white leading-tight truncate">
                Install Lima App
              </p>
              <p className="text-[11px] sm:text-xs font-medium text-gray-600 dark:text-gray-300 truncate">
                {isIOS ? 'Add to home screen' : 'Quick home-screen access'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleInstallClick}
              className="px-2.5 sm:px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[11px] sm:text-xs font-extrabold uppercase tracking-wider hover:bg-primary/90 transition-colors shrink-0"
            >
              Install
            </button>
            <button
              type="button"
              aria-label="Dismiss install banner"
              onClick={handleDismissBanner}
              className="p-1 sm:p-1.5 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
        {guideModal}
      </>
    );
  }

  if (variant === 'menu') {
    return (
      <>
        <button
          type="button"
          onClick={handleInstallClick}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:bg-primary/90 transition-colors shadow-sm"
        >
          <Smartphone className="w-4 h-4" aria-hidden="true" />
          <span>Install App</span>
        </button>
        {guideModal}
      </>
    );
  }

  if (variant === 'footer') {
    return (
      <>
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-2 text-primary dark:text-blue-400 font-semibold hover:underline transition-colors"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Install App</span>
        </button>
        {guideModal}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        aria-label="Install Lima Store app"
        className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-primary/10 text-primary dark:text-blue-300 dark:bg-blue-500/15 hover:bg-primary hover:text-primary-foreground transition-all rounded-full text-[11px] sm:text-xs font-extrabold uppercase tracking-wider shadow-sm border border-primary/25 shrink-0 whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Install</span>
      </button>
      {guideModal}
    </>
  );
}
