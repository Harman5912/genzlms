import React, { useEffect, useRef, useState } from 'react';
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
import { Button } from '../ui/Primitives';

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
        className={`flex flex-col items-center justify-center bg-slate-100 text-slate-400 ${className}`}
      >
        <MediaTypeIcon type={media?.mediaType || 'other'} className="h-8 w-8" />
        <span className="mt-1 font-mono text-[10px] uppercase">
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
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl bg-slate-950 text-slate-300">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
          <p className="mt-3 text-xs font-medium">Authorizing private stream...</p>
        </div>
      </div>
    );
  }

  if (error || !streamUrl) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-red-200 bg-slate-950 p-6 text-center text-white">
        <AlertCircle className="h-8 w-8 text-red-400" />
        <p className="mt-3 text-sm font-semibold">Playback unavailable</p>
        <p className="mt-1 max-w-md text-xs text-slate-300">
          {error || 'The video stream could not be loaded.'}
        </p>
        <Button variant="outline" size="sm" className="mt-4" onClick={loadTicket}>
          <RefreshCw className="h-3.5 w-3.5" /> Retry Stream
        </Button>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-slate-950 shadow-xl">
      <video
        ref={videoRef}
        src={streamUrl}
        controls
        controlsList="nodownload"
        preload="metadata"
        playsInline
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
    </div>
  );
}

export function SecureDocumentViewer({ media }: { media: MediaItem }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (
      media.mediaType === 'pdf' ||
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
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="rounded-lg bg-white p-2 text-indigo-600 shadow-sm">
            <MediaTypeIcon type={media.mediaType} className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{media.fileName}</p>
            <p className="font-mono text-[11px] text-slate-500">
              {media.mimeType} • {formatBytes(media.sizeBytes)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {previewUrl && media.mediaType === 'pdf' && (
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Open Tab
            </a>
          )}
          <Button size="sm" variant="outline" onClick={handleDownload}>
            <Download className="h-3.5 w-3.5" /> Download
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 text-xs text-red-600">{error}</div>
      )}

      {loading && (
        <div className="p-8 text-center text-xs text-slate-500">Loading secure preview...</div>
      )}

      {!loading && previewUrl && media.mediaType === 'pdf' && (
        <iframe
          src={previewUrl}
          title={media.fileName}
          className="h-[520px] w-full border-0 bg-slate-100"
        />
      )}

      {!loading && previewUrl && media.mediaType === 'image' && (
        <div className="flex justify-center bg-slate-900 p-4">
          <img src={previewUrl} alt={media.fileName} className="max-h-[480px] rounded-lg object-contain" />
        </div>
      )}

      {!loading && previewUrl && media.mediaType === 'audio' && (
        <div className="p-6">
          <audio src={previewUrl} controls className="w-full" />
        </div>
      )}

      {!loading &&
        media.mediaType !== 'pdf' &&
        media.mediaType !== 'image' &&
        media.mediaType !== 'audio' && (
          <div className="p-6 text-center text-xs text-slate-600">
            Use the secure Download button above to open this{' '}
            <span className="font-mono uppercase">.{media.fileExtension}</span> file.
          </div>
        )}
    </div>
  );
}
