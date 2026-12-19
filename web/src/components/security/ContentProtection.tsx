import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

/**
 * Subtle drifting forensic watermark displaying the signed-in member's identity
 * and current timestamp so any leaked capture or recording is traceable.
 */
export function ProtectedWatermarkOverlay({
  compact = false,
  fixed = false,
}: {
  compact?: boolean;
  fixed?: boolean;
}) {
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
      className={`pointer-events-none inset-0 overflow-hidden select-none ${
        fixed ? 'fixed z-[9000]' : 'absolute z-20'
      }`}
    >
      <div
        className={`gz-watermark-drift absolute whitespace-nowrap font-mono font-semibold tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${
          fixed
            ? 'text-[11px] text-white/[0.08]'
            : compact
              ? 'text-[10px] text-white/[0.18]'
              : 'text-xs text-white/[0.18] sm:text-sm'
        }`}
      >
        {text}
      </div>
      {!compact && (
        <div
          className={`gz-watermark-drift-alt absolute whitespace-nowrap font-mono font-medium tracking-widest drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${
            fixed ? 'text-[10px] text-[#1CB5FF]/[0.07]' : 'text-[10px] text-[#1CB5FF]/[0.15]'
          }`}
        >
          {profile.email}
        </div>
      )}
    </div>
  );
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

/**
 * Wraps protected media/content with right-click/drag/select blocking,
 * dynamic forensic watermarking, and automatic blackout on blur/visibility loss
 * or common screenshot/print shortcuts.
 *
 * Note: True hardware-level black-screen blocking in OS recorders (OBS, mobile
 * screen recording) like Netflix/Hotstar requires commercial hardware DRM
 * (Widevine L1 / FairPlay / PlayReady via EME + HDCP) on an encrypted streaming
 * backend (e.g. VdoCipher, Mux, Cloudflare Stream, Bunny Stream DRM).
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
    const flashShield = (ms = 2400) => {
      setShielded(true);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setShielded(false), ms);
    };

    const onVisibility = () => {
      setShielded(document.hidden);
    };
    const onBlur = () => setShielded(true);
    const onFocus = () => setShielded(false);
    const onBeforePrint = () => setShielded(true);
    const onAfterPrint = () => setShielded(false);

    const handleCaptureKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const isPrintOrSave = ctrlOrMeta && (key === 'p' || key === 's' || key === 'u');
      const isScreenshot =
        key === 'printscreen' ||
        (ctrlOrMeta && e.shiftKey && ['s', '3', '4', '5', '6', 'i', 'j', 'c'].includes(key)) ||
        key === 'f12';
      if (isPrintOrSave || isScreenshot) {
        e.preventDefault();
        navigator.clipboard?.writeText('').catch(() => undefined);
        flashShield(2500);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    window.addEventListener('keydown', handleCaptureKey, true);
    window.addEventListener('keyup', handleCaptureKey, true);

    return () => {
      if (timer) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
      window.removeEventListener('keydown', handleCaptureKey, true);
      window.removeEventListener('keyup', handleCaptureKey, true);
    };
  }, []);

  return (
    <div
      className={`gz-protected-surface relative ${disableSelect ? 'select-none' : ''} ${className}`}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      <div className={shielded ? 'opacity-0 pointer-events-none' : 'transition-opacity duration-75'}>
        {children}
      </div>
      {showWatermark && !shielded && <ProtectedWatermarkOverlay compact={compactWatermark} />}
      {shielded && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black p-4 text-center text-white">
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
 * Site-wide capture deterrence for learner routes:
 * - Full-screen black shield on window blur, tab switch, PrintScreen (keydown/keyup),
 *   Win+Shift+S / Cmd+Shift+3/4/5/6, Ctrl+P/S/U, F12/DevTools shortcuts, and beforeprint.
 * - Blocks right-click, copy, cut, and drag outside editable inputs/textareas.
 * - Adds a subtle drifting viewport forensic watermark across the entire site.
 */
export function GlobalCaptureGuard() {
  const [blackout, setBlackout] = useState(false);

  useEffect(() => {
    let timer: number | undefined;

    const triggerBlackout = (ms = 2600) => {
      setBlackout(true);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (document.hasFocus() && !document.hidden) {
          setBlackout(false);
        }
      }, ms);
    };

    const onVisibility = () => {
      if (document.hidden) setBlackout(true);
      else if (document.hasFocus()) setBlackout(false);
    };
    const onBlur = () => setBlackout(true);
    const onFocus = () => {
      if (!document.hidden) setBlackout(false);
    };
    const onBeforePrint = () => setBlackout(true);
    const onAfterPrint = () => {
      if (document.hasFocus() && !document.hidden) setBlackout(false);
    };

    const handleKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const isBlockedShortcut =
        key === 'printscreen' ||
        key === 'f12' ||
        (ctrlOrMeta && ['p', 's', 'u'].includes(key)) ||
        (ctrlOrMeta && e.shiftKey && ['s', '3', '4', '5', '6', 'i', 'j', 'c'].includes(key)) ||
        (e.metaKey && e.shiftKey);

      if (isBlockedShortcut) {
        e.preventDefault();
        navigator.clipboard?.writeText('').catch(() => undefined);
        triggerBlackout(2600);
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (!isEditableElement(e.target)) {
        e.preventDefault();
      }
    };

    const onCopyOrCut = (e: ClipboardEvent) => {
      if (!isEditableElement(e.target)) {
        e.preventDefault();
        navigator.clipboard?.writeText('').catch(() => undefined);
      }
    };

    const onDragStart = (e: DragEvent) => {
      if (!isEditableElement(e.target)) {
        e.preventDefault();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    window.addEventListener('keydown', handleKey, true);
    window.addEventListener('keyup', handleKey, true);
    document.addEventListener('contextmenu', onContextMenu, true);
    document.addEventListener('copy', onCopyOrCut, true);
    document.addEventListener('cut', onCopyOrCut, true);
    document.addEventListener('dragstart', onDragStart, true);

    return () => {
      if (timer) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
      window.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('keyup', handleKey, true);
      document.removeEventListener('contextmenu', onContextMenu, true);
      document.removeEventListener('copy', onCopyOrCut, true);
      document.removeEventListener('cut', onCopyOrCut, true);
      document.removeEventListener('dragstart', onDragStart, true);
    };
  }, []);

  return (
    <>
      <ProtectedWatermarkOverlay fixed />
      {blackout && (
        <div className="fixed inset-0 z-[99999] flex flex-col items-center justify-center bg-black text-center text-white">
          <ShieldAlert className="h-12 w-12 text-[#1CB5FF]" />
          <h2 className="mt-3 font-display text-xl font-bold">Content Protected</h2>
          <p className="mt-1.5 max-w-sm text-xs text-[#F1EEF8]/70">
            Screenshots, screen capture, printing, and background viewing are blocked on this platform. Return focus to this tab to continue.
          </p>
        </div>
      )}
    </>
  );
}
