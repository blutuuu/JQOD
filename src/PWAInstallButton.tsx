import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from './usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <div className="pt-2 flex justify-center">
        <button
          type="button"
          onClick={install}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#0A0809] border border-[#DD2B2B]/35 hover:border-[#DD2B2B] hover:bg-[#DD2B2B]/[0.07] text-[#F4EFEA] hover:text-white font-editorial text-xs tracking-[0.12em] uppercase transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#DD2B2B] focus-visible:outline-offset-2"
        >
          <Download className="w-3.5 h-3.5 text-[#DD2B2B]" />
          <span>Instalar app</span>
        </button>
      </div>
    );
  }

  if (isIOS) {
    return (
      <>
        <div className="pt-2 flex justify-center">
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#0A0809] border border-[#DD2B2B]/35 hover:border-[#DD2B2B] hover:bg-[#DD2B2B]/[0.07] text-[#F4EFEA] hover:text-white font-editorial text-xs tracking-[0.12em] uppercase transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#DD2B2B] focus-visible:outline-offset-2"
          >
            <Download className="w-3.5 h-3.5 text-[#DD2B2B]" />
            <span>Instalar app</span>
          </button>
        </div>

        {showIOSGuide && (
          <div
            onClick={() => setShowIOSGuide(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-5"
            role="dialog"
            aria-modal="true"
            aria-label="Instalar aplicación en iPhone o iPad"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-[#0A0809] border border-[#DD2B2B]/50 p-5"
            >
              <div className="flex items-center justify-between gap-3 mb-3">
                <h3 className="font-editorial italic font-semibold text-sm tracking-[0.1em] uppercase text-[#DD2B2B]">
                  Instalar en iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Cerrar instrucciones"
                  className="w-8 h-8 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="space-y-2.5 font-editorial text-sm text-[#F4EFEA] leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-[#DD2B2B] font-semibold">1.</span>
                  <span>
                    Toca el botón{' '}
                    <span className="inline-flex items-center gap-1 font-semibold text-white">
                      Compartir <Share className="w-3.5 h-3.5 text-[#DD2B2B] inline" />
                    </span>{' '}
                    en la barra de Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#DD2B2B] font-semibold">2.</span>
                  <span>
                    Desliza y selecciona <strong className="text-white">Agregar a inicio</strong>.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] px-4 py-2 bg-[#DD2B2B] hover:bg-[#EF3A3A] text-white font-editorial font-semibold text-sm tracking-wide transition-colors cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 px-4 py-2 bg-[#0A0809] border border-[#DD2B2B]/60 text-xs font-editorial italic text-[#F4EFEA] whitespace-nowrap"
    >
      Sin conexión — mostrando versión guardada
    </div>
  );
};
