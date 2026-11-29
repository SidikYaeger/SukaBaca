import React from 'react';
import { Link } from 'react-router-dom';
import { Eye, Download, Bookmark, Star, BookOpen, ArrowUpRight, Trash2 } from 'lucide-react';
import { Badge, Card } from '../common/UIPrimitives';

export default function JournalCard({ journal, onToggleBookmark, onDownload, onDelete }) {
  const detailUrl = `/article/${journal.id}`;
  const readerUrl = `/view/${journal.id}`;

  return (
    <Card
      variant="interactive"
      className="p-5 sm:p-6 group relative flex flex-col gap-3.5"
    >
      {/* Top Metadata Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Badge variant="brand">{journal.category || 'Umum'}</Badge>
          <Badge variant="neutral" className="font-mono">
            {journal.formatFile || 'PDF'}
          </Badge>
          <span className="font-sans text-xs text-academic-muted">
            {journal.year || '2026'}
          </span>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {onToggleBookmark && (
            <button
              type="button"
              onClick={() => onToggleBookmark(journal.id)}
              aria-label={journal.isSaved ? 'Hapus dari tersimpan' : 'Simpan jurnal'}
              aria-pressed={Boolean(journal.isSaved)}
              title={journal.isSaved ? 'Hapus dari tersimpan' : 'Simpan jurnal'}
              className={`p-2 rounded-lg border transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35 ${
                journal.isSaved
                  ? 'bg-academic-accentSoft border-academic-accentTintBorder text-academic-accentText'
                  : 'bg-academic-elevated border-academic-border text-academic-muted hover:text-academic-heading hover:border-academic-borderStrong hover:bg-academic-canvas'
              }`}
            >
              <Bookmark
                size={15}
                fill={journal.isSaved ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            </button>
          )}

          {journal.fileName && onDownload && (
            <button
              type="button"
              onClick={() => onDownload(journal.id, journal.fileName)}
              aria-label="Unduh berkas jurnal"
              title="Unduh berkas jurnal"
              className="p-2 rounded-lg border border-academic-border bg-academic-elevated text-academic-muted hover:text-academic-primary hover:border-academic-primaryTintBorder hover:bg-academic-primarySoft/40 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
            >
              <Download size={15} aria-hidden="true" />
            </button>
          )}

          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(journal)}
              aria-label="Hapus jurnal"
              title="Hapus jurnal"
              className="p-2 rounded-lg border border-academic-border bg-academic-elevated text-academic-muted hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
            >
              <Trash2 size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Title & Author Byline */}
      <div className="space-y-1.5">
        <h3 className="text-base sm:text-lg font-bold text-academic-heading leading-snug text-pretty">
          <Link
            to={detailUrl}
            className="hover:text-academic-primary transition-colors duration-150 focus-visible:outline-none focus-visible:underline"
          >
            {journal.title}
          </Link>
        </h3>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-academic-muted">
          <span className="font-semibold text-academic-body">
            {journal.author || 'Anonim'}
          </span>
          <span aria-hidden="true">·</span>
          <span>Repositori SukaBaca</span>
        </div>
      </div>

      {/* Abstract Preview */}
      <p className="text-xs sm:text-sm text-academic-bodyMuted leading-relaxed line-clamp-3 max-w-[68ch]">
        {journal.abstract || journal.snippet || journal.content}
      </p>

      {/* Bottom Metrics & Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5 border-t border-academic-border text-xs">
        <div className="flex flex-wrap items-center gap-4 text-academic-muted">
          <span
            className={`font-sans text-xs flex items-center gap-1 ${
              journal.reviewCount > 0 ? 'text-amber-600 font-semibold' : 'text-academic-dim'
            }`}
            title={
              journal.reviewCount > 0
                ? `Rata-rata ${Number(journal.rating).toFixed(1)} dari ${journal.reviewCount} ulasan`
                : 'Belum ada ulasan'
            }
          >
            <Star
              size={13}
              className={journal.reviewCount > 0 ? 'text-amber-500' : 'text-academic-dim'}
              fill={journal.reviewCount > 0 ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            {journal.reviewCount > 0
              ? `${Number(journal.rating).toFixed(1)} (${journal.reviewCount})`
              : '0.0'}
          </span>

          <span className="font-sans text-xs flex items-center gap-1.5 text-academic-bodyMuted">
            <Eye size={13} className="text-academic-dim" aria-hidden="true" />
            {journal.views ?? 0}
          </span>

          <span className="font-sans text-xs flex items-center gap-1.5 text-academic-bodyMuted">
            <Download size={13} className="text-academic-dim" aria-hidden="true" />
            {journal.download ?? 0}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {journal.fileName && (
            <Link
              to={readerUrl}
              className="inline-flex items-center gap-1 text-xs font-semibold text-academic-bodyMuted hover:text-academic-heading transition-colors duration-150 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
            >
              <BookOpen size={13} aria-hidden="true" />
              <span>Reader</span>
            </Link>
          )}
          <Link
            to={detailUrl}
            className="inline-flex items-center gap-1 text-xs font-semibold text-academic-primary hover:text-academic-primaryHover transition-colors duration-150 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
          >
            <span>Baca Detail</span>
            <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </Card>
  );
}
