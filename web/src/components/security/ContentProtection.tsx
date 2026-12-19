import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

/**
 * Subtle drifting forensic watermark displaying the signed-in member's identity
 * and current timestamp so any leaked capture or recording is traceable.
 */
export function ProtectedWatermarkOverlay({ compact = false }: { compact?: boolean }) {
  const { profile } = useAuth();
  const [stamp, setStamp] = useState(() => new Date().toISOString().slice(0, 16).replace('T', ' '));

  useEffect(() => {
    const id = window.setInterval(() => {
      setStamp(new Date().toISOString().slice(0, 16).replace('T', ' '));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  if (!profile) return null;

  const text = `${profile.displayName || 'Member'} • ${profile.email} • ${stamp}`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden select-none"
    >
      <div className={`gz-watermark-drift absolute whitespace-nowrap font-mono font-semibold tracking-wider text-white/[0.16] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${compact ? 'text-[10px]' : 'text-xs sm:text-sm'}`}>
        {text}
      </div>
      {!compact && (
        <div className="gz-watermark-drift-alt absolute whitespace-nowrap font-mono text-[10px] font-medium tracking-widest text-[#1CB5FF]/[0.14] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          {profile.email}
        </div>
      )}
    </div>
  );
}

/**
 * Wraps protected media/content with right-click/drag/select blocking,
 * dynamic forensic watermarking, and automatic blackout on blur/visibility loss
 * or common screenshot/print shortcuts.
 *
 * Note: True hardware-level black-screen blocking (like Netflix/Hotstar) requires
 * commercial hardware DRM (Widevine L1 / FairPlay / PlayReady via EME + HDCP) on
 * an encrypted streaming backend. This component provides browser-level deterrence
 * and forensic watermarking on top of private ticketed Drive delivery.
 */
export function ProtectedSurface({
  children,
  className = '',
  showWatermark = true,
  compactWatermark = false,
  disableSelect = true,
}: {
  children: React.ReactNode;
  className?: string;
  showWatermark?: boolean;
  compactWatermark?: boolean;
  disableSelect?: boolean;
}) {
  const [shielded, setShielded] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    const flashShield = (ms = 1800) => {
      setShielded(true);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setShielded(false), ms);
    };

    const onVisibility = () => {
      if (document.hidden) setShielded(true);
      else setShielded(false);
    };
    const onBlur = () => setShielded(true);
    const onFocus = () => setShielded(false);

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const isPrintOrSave = (e.ctrlKey || e.metaKey) && (key === 'p' || key === 's');
      const isWinSnip = (e.ctrlKey || e.metaKey) && e.shiftKey && (key === 's' || key === '3' || key === '4' || key === '5');
      if (key === 'printscreen' || isPrintOrSave || isWinSnip) {
        e.preventDefault();
        navigator.clipboard?.writeText('').catch(() => undefined);
        flashShield(2200);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      if (timer) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, []);

  return (
    <div
      className={`gz-protected-surface relative ${disableSelect ? 'select-none' : ''} ${className}`}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      <div className={shielded ? 'blur-2xl brightness-0 transition-all duration-100' : 'transition-all duration-150'}>
        {children}
      </div>
      {showWatermark && !shielded && <ProtectedWatermarkOverlay compact={compactWatermark} />}
      {shielded && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/95 p-4 text-center text-white">
          <ShieldAlert className="h-8 w-8 text-[#1CB5FF]" />
          <p className="mt-2 text-xs font-semibold tracking-wide text-[#F8F7FB]">
            Protected Content
          </p>
          <p className="mt-1 text-[11px] text-[#F1EEF8]/65">
            Screen capture, printing, and background viewing are restricted. Return focus to resume.
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * App-level capture deterrence for learner routes:
 * blocks Ctrl+P / Ctrl+S / PrintScreen and right-click on media elements.
 */
export function GlobalCaptureGuard() {
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    let timer: number | undefined;

    const triggerFlash = () => {
      setFlash(true);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setFlash(false), 1800);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const isPrintOrSave = (e.ctrlKey || e.metaKey) && (key === 'p' || key === 's');
      const isScreenshotShortcut =
        key === 'printscreen' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['s', '3', '4', '5'].includes(key));
      if (isPrintOrSave || isScreenshotShortcut) {
        e.preventDefault();
        navigator.clipboard?.writeText('').catch(() => undefined);
        triggerFlash();
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['VIDEO', 'IMG', 'IFRAME', 'AUDIO'].includes(target.tagName)) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('contextmenu', onContextMenu);

    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('contextmenu', onContextMenu);
    };
  }, []);

  if (!flash) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black text-center text-white">
      <ShieldAlert className="h-10 w-10 text-[#1CB5FF]" />
      <h2 className="mt-3 font-display text-lg font-bold">Content Protected</h2>
      <p className="mt-1 max-w-sm text-xs text-[#F1EEF8]/70">
        Screenshots, printing, and saving protected learning materials are disabled on this platform.
      </p>
    </div>
  );
}
