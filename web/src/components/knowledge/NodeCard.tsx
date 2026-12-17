import React from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { LearningNode, LearningProgress, MediaItem } from '@genz-lms/shared';
import { formatDurationMinutes } from '../../lib/format';
import { SecureThumbnail } from '../media/SecureMedia';
import { Badge } from '../ui/Primitives';

export function NodeCard({
  node,
  featuredMedia,
  progress,
  isBookmarked,
  onToggleBookmark,
}: {
  node: LearningNode;
  featuredMedia?: MediaItem;
  progress?: LearningProgress;
  isBookmarked?: boolean;
  onToggleBookmark?: (nodeId: string) => void;
}) {
  const pct = progress?.progressPercent || 0;

  return (
    <div className="gz-glow-card gz-collage-tile gz-anim-lift gz-anim-sweep group flex flex-col overflow-hidden rounded-2xl">
      <Link to={`/node/${node.id}`} className="relative block overflow-hidden bg-[#080c1f]">
        <SecureThumbnail
          media={featuredMedia}
          className="h-40 w-full object-cover transition duration-500 group-hover:scale-[1.04]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05050B]/80 via-transparent to-transparent"
        />
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <Badge variant="dark">{node.contentType.replace('_', ' ')}</Badge>
          {node.isFeatured && (
            <Badge variant="warning">
              <Sparkles className="h-3 w-3" /> Featured
            </Badge>
          )}
        </div>
        {progress?.completed && (
          <div className="absolute right-3 top-3 rounded-full bg-emerald-500/90 p-1 text-white shadow-[0_0_16px_rgba(16,185,129,0.7)]">
            <CheckCircle2 className="h-4 w-4" />
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#F1EEF8]/65">
          <span className="font-semibold text-[#A98BFF]">
            {node.categoryName || node.categoryId}
          </span>
          <span className="inline-flex items-center gap-1 capitalize">
            <Clock className="h-3 w-3 text-[#1CB5FF]" />
            {formatDurationMinutes(node.estimatedMinutes)} • {node.difficulty}
          </span>
        </div>

        <Link to={`/node/${node.id}`} className="mt-1.5 block">
          <h3 className="line-clamp-2 font-display text-base font-bold text-[#F8F7FB] transition-colors group-hover:text-[#1CB5FF]">
            {node.title}
          </h3>
        </Link>

        <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-[#F1EEF8]/72">
          {node.shortDescription}
        </p>

        {pct > 0 && (
          <div className="mt-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className={`h-full rounded-full ${
                  progress?.completed
                    ? 'bg-emerald-400'
                    : 'bg-gradient-to-r from-[#1CB5FF] via-[#7B42F6] to-[#D938E8]'
                }`}
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
          <div className="flex flex-wrap gap-1">
            {node.tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="rounded-md border border-white/10 bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-[#F1EEF8]/75"
              >
                #{tag}
              </span>
            ))}
          </div>

          {onToggleBookmark && (
            <button
              type="button"
              onClick={() => onToggleBookmark(node.id)}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark resource'}
              className={`rounded-lg p-1.5 transition cursor-pointer ${
                isBookmarked
                  ? 'bg-[#1CB5FF]/15 text-[#1CB5FF]'
                  : 'text-[#F1EEF8]/50 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
