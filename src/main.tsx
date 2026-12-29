import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { downloadAndroidApk } from './utils/downloadApk.ts';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class VaultErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }

  handleReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignore cache cleanup errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#030806] text-[#e6fff5] flex items-center justify-center p-6">
          <div className="max-w-lg w-full volumetric-glass-card-emerald bg-[#05120d]/92 border border-[#a9f2d5]/38 p-6 faceted-modal-surface rounded-3xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#a9f2d5]/22 pb-3">
              <div>
                <h1 className="text-base font-bold text-[#e6fff5] tracking-wider uppercase">
                  Vault · Recovery
                </h1>
                <p className="text-xs text-[#a9f2d5] font-mono">
                  v3.0.0 · Native APK &amp; PE32+ EXE Ready
                </p>
              </div>
            </div>
            <p className="text-xs text-[#d8f8ea]/85 leading-relaxed">
              A renderer interruption was intercepted. Your encrypted vault file remains intact. Reload the workspace or download a standalone native build below:
            </p>
            {this.state.errorMessage && (
              <pre className="text-[11px] font-mono bg-[#020705] border border-[#a9f2d5]/20 rounded-xl p-2.5 text-amber-300 overflow-x-auto">
                {this.state.errorMessage}
              </pre>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  void downloadAndroidApk().catch((err) => {
                    console.error('Android APK download failed:', err);
                  });
                }}
                className="qvault-emerald-liquid-cta-btn text-xs py-3 px-4 text-center cursor-pointer"
              >
                Download Android APK (v3.0.0)
              </button>
              <a
                href="/RescriptingHouse_Vault.exe?v=3.0.0"
                download="RescriptingHouse_Vault.exe"
                className="rounded-xl bg-[#a9f2d5]/15 border border-[#a9f2d5]/40 text-[#a9f2d5] font-bold text-xs py-3 px-4 text-center hover:bg-[#a9f2d5]/25 transition"
              >
                Download Windows .EXE (v3.0.0)
              </a>
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full qvault-obsidian-ghost-cancel-btn text-xs py-2.5 px-4"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const LAUNCHER_ORIGIN = 'http://127.0.0.1:49871';
let launcherAliveSource: EventSource | null = null;
let launcherAlivePagehideRegistered = false;
let launcherHeartbeatTimer: number | null = null;

export function ensureLauncherAliveSingleton(): EventSource | null {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    return null;
  }
  const isLoopbackLauncher =
    window.location.origin === LAUNCHER_ORIGIN ||
    Boolean(
      (window as any).__RESCRIPTING_OFFLINE_EXE__ &&
        /^http:\/\/127\.0\.0\.1:\d+$/.test(window.location.origin)
    );
  if (!isLoopbackLauncher) {
    return null;
  }
  if (
    launcherAliveSource &&
    launcherAliveSource.readyState !== EventSource.CLOSED
  ) {
    return launcherAliveSource;
  }
  try {
    if (!(window as any).__RESCRIPTING_WINDOWS_NATIVE_EXE__) {
      launcherAliveSource = new EventSource('/api/alive');
      launcherAliveSource.addEventListener('spotlight', () => {
        window.dispatchEvent(
          new CustomEvent('rh-desktop-spotlight-toggle', {
            detail: { shortcutKey: 'Alt+Space', source: 'native-win32-hook' },
          })
        );
      });
      launcherAliveSource.addEventListener('affinity-tamper-seal', () => {
        window.dispatchEvent(
          new CustomEvent('rh-host-affinity-tampered', {
            detail: { source: 'windows-wda-watchdog' },
          })
        );
      });
      launcherAliveSource.onerror = () => {
        if (launcherAliveSource) {
          launcherAliveSource.close();
          launcherAliveSource = null;
        }
      };
    }
    const pingPortActivity = () => {
      try {
        fetch('/api/ping?hb=1', {
          method: 'GET',
          cache: 'no-store',
          keepalive: true,
        }).catch(() => {});
      } catch {
        // Ignore
      }
    };
    pingPortActivity();
    if (launcherHeartbeatTimer === null) {
      launcherHeartbeatTimer = window.setInterval(pingPortActivity, 15000);
    }
    if (!launcherAlivePagehideRegistered) {
      launcherAlivePagehideRegistered = true;
      const handleClientClosing = () => {
        if (launcherHeartbeatTimer !== null) {
          window.clearInterval(launcherHeartbeatTimer);
          launcherHeartbeatTimer = null;
        }
        if (launcherAliveSource) {
          launcherAliveSource.close();
          launcherAliveSource = null;
        }
        try {
          if (navigator.sendBeacon) {
            navigator.sendBeacon('/api/client-closed', 'closed');
          }
        } catch {
          // Ignore on close
        }
      };
      window.addEventListener('pagehide', handleClientClosing);
      window.addEventListener('beforeunload', handleClientClosing);
    }
  } catch {
    launcherAliveSource = null;
  }
  return launcherAliveSource;
}

ensureLauncherAliveSingleton();

createRoot(document.getElementById('root')!).render(
  <VaultErrorBoundary>
    <App />
  </VaultErrorBoundary>
);


