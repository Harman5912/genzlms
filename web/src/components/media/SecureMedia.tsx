import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  ExternalLink,
  FileAudio,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
  Presentation,
  RefreshCw,
} from 'lucide-react';
import { MediaItem } from '@genz-lms/shared';
import { getSecureMediaUrl } from '../../lib/api';
import { formatBytes } from '../../lib/format';
import { ProtectedSurface } from '../security/ContentProtection';
import { Button } from '../ui/Primitives';

const PptxViewer = lazy(() =>
  import('./PptxViewer').then((m) => ({ default: m.PptxViewer }))
);

export function MediaTypeIcon({
  type,
  className = 'h-6 w-6',
}: {
  type: MediaItem['mediaType'];
  className?: string;
}) {
  switch (type) {
    case 'video':
      return <Film className={className} />;
    case 'image':
      return <ImageIcon className={className} />;
    case 'pdf':
    case 'document':
      return <FileText className={className} />;
    case 'presentation':
      return <Presentation className={className} />;
    case 'spreadsheet':
      return <FileSpreadsheet className={className} />;
    case 'audio':
      return <FileAudio className={className} />;
    default:
      return <FileText className={className} />;
  }
}

export function SecureThumbnail({
  media,
  className = 'h-40 w-full object-cover',
}: {
  media?: MediaItem | null;
  className?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSrc(null);
    setFailed(false);

    if (!media || media.status !== 'available' || (!media.hasThumbnail && media.mediaType !== 'image')) {
      return;
    }

    getSecureMediaUrl(media.id, 'thumbnail')
      .then((url) => {
        if (!cancelled) setSrc(url);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [media?.id, media?.status, media?.hasThumbnail, media?.mediaType]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0b1026] via-[#0d0a20] to-[#05050b] text-[#A98BFF] ${className}`}
      >
        <MediaTypeIcon type={media?.mediaType || 'other'} className="h-8 w-8 opacity-85" />
        <span className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-[#1CB5FF]/80">
          {media?.fileExtension || media?.mediaType || 'media'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={media?.fileName || 'Media preview'}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function SecureVideoPlayer({
  media,
  initialTimeSeconds = 0,
  onProgressUpdate,
  onCompleted,
}: {
  media: MediaItem;
  initialTimeSeconds?: number;
  onProgressUpdate?: (positionSeconds: number, durationSeconds: number) => void;
  onCompleted?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSavedRef = useRef<number>(0);
  const completedSentRef = useRef<boolean>(false);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadTicket = () => {
    setLoading(true);
    setError(null);
    getSecureMediaUrl(media.id, 'stream')
      .then((url) => {
        setStreamUrl(url);
        setLoading(false);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to authorize video playback.');
        setLoading(false);
      });
  };

  useEffect(() => {
    completedSentRef.current = false;
    loadTicket();
  }, [media.id]);

  const handleLoadedMetadata = () => {
    if (videoRef.current && initialTimeSeconds > 2) {
      const dur = videoRef.current.duration || 0;
      if (dur === 0 || initialTimeSeconds < dur - 5) {
        videoRef.current.currentTime = initialTimeSeconds;
      }
    }
  };

  const emitProgress = (force = false) => {
    const el = videoRef.current;
    if (!el || !el.duration || Number.isNaN(el.duration)) return;
    const now = Date.now();
    if (!force && now - lastSavedRef.current < 5000) return;
    lastSavedRef.current = now;

    const pos = Math.floor(el.currentTime);
    const dur = Math.floor(el.duration);
    onProgressUpdate?.(pos, dur);

    if (!completedSentRef.current && dur > 0 && pos / dur >= 0.9) {
      completedSentRef.current = true;
      onCompleted?.();
    }
  };

  if (loading) {
    return (
      <div className="gz-glow-card flex aspect-video w-full items-center justify-center rounded-2xl text-[#F1EEF8]/80">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#1CB5FF] border-t-transparent" />
          <p className="mt-3 text-xs font-medium text-[#A98BFF]">Authorizing private stream...</p>
        </div>
      </div>
    );
  }

  if (error || !streamUrl) {
    return (
      <div className="gz-glow-card flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-rose-400/35 p-6 text-center text-white">
        <AlertCircle className="h-8 w-8 text-rose-400" />
        <p className="mt-3 text-sm font-semibold">Playback unavailable</p>
        <p className="mt-1 max-w-md text-xs text-[#F1EEF8]/70">
          {error || 'The video stream could not be loaded.'}
        </p>
        <Button variant="outline" size="sm" className="mt-4" onClick={loadTicket}>
          <RefreshCw className="h-3.5 w-3.5" /> Retry Stream
        </Button>
      </div>
    );
  }

  return (
    <ProtectedSurface className="gz-glow-card overflow-hidden rounded-2xl shadow-2xl">
      <video
        ref={videoRef}
        src={streamUrl}
        controls
        controlsList="nodownload noplaybackrate noremoteplayback"
        disablePictureInPicture
        disableRemotePlayback
        preload="metadata"
        playsInline
        onContextMenu={(e) => e.preventDefault()}
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={() => emitProgress(false)}
        onPause={() => emitProgress(true)}
        onEnded={() => {
          emitProgress(true);
          if (!completedSentRef.current) {
            completedSentRef.current = true;
            onCompleted?.();
          }
        }}
        onError={() => setError('Video stream interrupted or media file unavailable in Drive.')}
        className="aspect-video w-full bg-black"
      />
    </ProtectedSurface>
  );
}

export function SecureDocumentViewer({
  media,
  allowDownload = false,
}: {
  media: MediaItem;
  allowDownload?: boolean;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (
      media.mediaType === 'pdf' ||
      media.mediaType === 'presentation' ||
      media.mediaType === 'image' ||
      media.mediaType === 'audio' ||
      media.mimeType === 'text/plain'
    ) {
      setLoading(true);
      getSecureMediaUrl(media.id, 'stream')
        .then((url) => {
          setPreviewUrl(url);
          setLoading(false);
        })
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : 'Preview unavailable');
          setLoading(false);
        });
    }
  }, [media.id, media.mediaType, media.mimeType]);

  const handleDownload = async () => {
    try {
      const url = await getSecureMediaUrl(media.id, 'download');
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Download authorization failed');
    }
  };

  return (
    <div className="gz-glow-card overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.04] px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="rounded-lg border border-[#1CB5FF]/30 bg-[#1CB5FF]/15 p-2 text-[#1CB5FF]">
            <MediaTypeIcon type={media.mediaType} className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#F8F7FB]">{media.fileName}</p>
            <p className="font-mono text-[11px] text-[#F1EEF8]/55">
              {media.mimeType} • {formatBytes(media.sizeBytes)}
            </p>
          </div>
        </div>

        {allowDownload && (
          <div className="flex items-center gap-2">
            {previewUrl && media.mediaType === 'pdf' && (
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#A98BFF]/35 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-[#F8F7FB] hover:bg-white/[0.12]"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Open Tab
              </a>
            )}
            <Button size="sm" variant="outline" onClick={handleDownload}>
              <Download className="h-3.5 w-3.5" /> Download
            </Button>
          </div>
        )}
      </div>

      {error && <div className="p-4 text-xs text-rose-300">{error}</div>}

      {loading && (
        <div className="p-8 text-center text-xs text-[#A98BFF]">Loading secure preview...</div>
      )}

      {!loading && previewUrl && media.mediaType === 'pdf' && (
        <ProtectedSurface>
          <iframe
            src={`${previewUrl}#toolbar=0&navpanes=0`}
            title={media.fileName}
            className="h-[520px] w-full border-0 bg-[#080c1f]"
          />
        </ProtectedSurface>
      )}

      {!loading && previewUrl && media.mediaType === 'presentation' && (
        <div className="p-3 sm:p-4">
          <Suspense
            fallback={
              <div className="flex aspect-video w-full items-center justify-center rounded-2xl bg-[#080c1f] text-xs text-[#A98BFF]">
                Loading presentation viewer...
              </div>
            }
          >
            <PptxViewer src={previewUrl} fileName={media.fileName} />
          </Suspense>
        </div>
      )}

      {!loading && previewUrl && media.mediaType === 'image' && (
        <ProtectedSurface className="flex justify-center bg-black/70 p-4">
          <img
            src={previewUrl}
            alt={media.fileName}
            draggable={false}
            className="max-h-[480px] rounded-lg object-contain"
          />
        </ProtectedSurface>
      )}

      {!loading && previewUrl && media.mediaType === 'audio' && (
        <div className="p-6">
          <audio src={previewUrl} controls className="w-full" />
        </div>
      )}

      {!loading &&
        media.mediaType !== 'pdf' &&
        media.mediaType !== 'presentation' &&
        media.mediaType !== 'image' &&
        media.mediaType !== 'audio' && (
          <div className="p-6 text-center text-xs text-[#F1EEF8]/70">
            Use the secure Download button above to open this{' '}
            <span className="font-mono uppercase text-[#1CB5FF]">.{media.fileExtension}</span> file.
          </div>
        )}
    </div>
  );
}
