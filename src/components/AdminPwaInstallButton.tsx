import { useState } from 'react';
import { Download, PlusSquare, Share, WifiOff, X } from 'lucide-react';
import { useAdminPwa } from '../hooks/useAdminPwa';

export function AdminPwaInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = useAdminPwa();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        data-testid="admin-pwa-install-btn"
        onClick={() => void install()}
        title="Install Gallery Sports Admin app"
        className="inline-flex items-center gap-1.5 h-[30px] px-2.5 rounded-[8px] bg-[#303030] hover:bg-[#3D3D3D] border border-white/15 text-white text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-[#FFFE54] shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Install App</span>
        <span className="sm:hidden">Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          data-testid="admin-pwa-ios-btn"
          onClick={() => setShowIosGuide(true)}
          title="Add Gallery Sports Admin to Home Screen"
          className="inline-flex items-center gap-1.5 h-[30px] px-2.5 rounded-[8px] bg-[#303030] hover:bg-[#3D3D3D] border border-white/15 text-white text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#FFFE54] shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Install App</span>
          <span className="sm:hidden">Install</span>
        </button>

        {showIosGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            data-testid="admin-pwa-ios-modal"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
            onClick={() => setShowIosGuide(false)}
          >
            <div
              className="w-full max-w-[340px] rounded-[16px] bg-white text-[#1A1A1A] border border-[#E3E3E3] shadow-[0_20px_50px_rgba(0,0,0,0.3)] p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/icons/apple-touch-icon.png"
                    alt="Gallery Sports Admin"
                    className="w-10 h-10 rounded-[10px] border border-black/10 shrink-0"
                  />
                  <div>
                    <h2
                      id="ios-install-title"
                      className="text-[15px] font-semibold leading-tight text-[#1A1A1A]"
                    >
                      Install GS Admin
                    </h2>
                    <p className="text-[12px] text-[#616161]">
                      Add to your iPhone or iPad Home Screen
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close instructions"
                  onClick={() => setShowIosGuide(false)}
                  className="w-7 h-7 rounded-[7px] hover:bg-[#F1F1F1] flex items-center justify-center text-[#555555] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="space-y-2.5 text-[13px] text-[#303030]">
                <li className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-[7px] bg-[#F1F1F1] flex items-center justify-center text-[#1A1A1A] shrink-0">
                    <Share className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span>
                    Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-[7px] bg-[#F1F1F1] flex items-center justify-center text-[#1A1A1A] shrink-0">
                    <PlusSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-[7px] bg-[#1A1A1A] text-[#FFFE54] text-[11px] font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>
                    Tap <strong>Add</strong> to open GS Admin full-screen.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="w-full h-9 rounded-[9px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[13px] font-medium transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function AdminOfflineBanner() {
  const { isOnline } = useAdminPwa();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="admin-offline-banner"
      className="fixed bottom-[72px] md:bottom-4 left-1/2 -translate-x-1/2 z-[90] inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] bg-[#1A1A1A] border border-amber-400/50 text-amber-100 text-[12px] font-medium shadow-[0_10px_28px_rgba(0,0,0,0.3)] whitespace-nowrap max-w-[calc(100vw-24px)]"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
      <span className="truncate">
        Offline — live orders and customer data need internet.
      </span>
    </div>
  );
}
