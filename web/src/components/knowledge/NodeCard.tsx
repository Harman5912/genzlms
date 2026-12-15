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
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
      <Link to={`/node/${node.id}`} className="relative block overflow-hidden bg-slate-100">
        <SecureThumbnail media={featuredMedia} className="h-40 w-full object-cover transition duration-300 group-hover:scale-[1.02]" />
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <Badge variant="dark">{node.contentType.replace('_', ' ')}</Badge>
          {node.isFeatured && (
            <Badge variant="warning">
              <Sparkles className="h-3 w-3" /> Featured
            </Badge>
          )}
        </div>
        {progress?.completed && (
          <div className="absolute right-3 top-3 rounded-full bg-emerald-600 p-1 text-white shadow">
            <CheckCircle2 className="h-4 w-4" />
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="font-medium text-indigo-600">
            {node.categoryName || node.categoryId}
          </span>
          <span className="inline-flex items-center gap-1 capitalize">
            <Clock className="h-3 w-3" />
            {formatDurationMinutes(node.estimatedMinutes)} • {node.difficulty}
          </span>
        </div>

        <Link to={`/node/${node.id}`} className="mt-1.5 block">
          <h3 className="line-clamp-2 text-base font-bold text-slate-900 group-hover:text-indigo-700">
            {node.title}
          </h3>
        </Link>

        <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-600">
          {node.shortDescription}
        </p>

        {pct > 0 && (
          <div className="mt-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${
                  progress?.completed ? 'bg-emerald-500' : 'bg-indigo-600'
                }`}
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
          <div className="flex flex-wrap gap-1">
            {node.tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600"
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
              className={`rounded-lg p-1.5 transition ${
                isBookmarked
                  ? 'bg-indigo-50 text-indigo-600'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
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
