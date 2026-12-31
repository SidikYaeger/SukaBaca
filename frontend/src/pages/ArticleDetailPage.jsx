import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Star, Download, Eye, ArrowLeft, FileText, Bookmark, Trash2, AlertCircle } from 'lucide-react';
import ReviewSection from '../components/journal/ReviewSection';
import AiSummarizerPanel from '../components/journal/AiSummarizerPanel';
import { Badge, Button, Card, Skeleton } from '../components/common/UIPrimitives';
import { journalService, canManageJournal } from '../services/journal.service';
import { reviewService } from '../services/review.service';
import { useAuth } from '../context/AuthContext';

export default function ArticleDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user, profile } = useAuth();

  const [journal, setJournal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [summaries, setSummaries] = useState([]);
  const [reviewsData, setReviewsData] = useState({ reviews: [], averageRating: 0, totalReviews: 0 });
  const [downloading, setDownloading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const recordedViewIdRef = useRef(null);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    const loadArticle = async () => {
      try {
        const item = await journalService.getJournalById(id);
        if (!isMounted) return;
        setJournal(item);

        if (item) {
          if (recordedViewIdRef.current !== String(id)) {
            recordedViewIdRef.current = String(id);
            journalService
              .recordView(id)
              .then((res) => {
                if (isMounted && res && typeof res.views === 'number') {
                  setJournal((prev) => (prev ? { ...prev, views: res.views } : prev));
                }
              })
              .catch(() => {});
          }

          const [aiSums, revs] = await Promise.all([
            journalService.getAiSummaries(id),
            reviewService.getReviewsByJournal(id),
          ]);
          if (!isMounted) return;
          setSummaries(aiSums);
          setReviewsData(revs);
        }
      } catch {
        if (isMounted) setJournal(null);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadArticle();
    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleToggleBookmark = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    try {
      await journalService.toggleBookmark(id, Boolean(journal?.isSaved));
      setJournal((prev) => (prev ? { ...prev, isSaved: !prev.isSaved } : prev));
    } catch {
      // Ignore
    }
  };

  const handleDownloadOriginal = async () => {
    if (!journal?.fileName) return;
    setDownloading(true);
    try {
      await journalService.downloadJournal(journal.id, journal.fileName);
      setJournal((prev) => (prev ? { ...prev, download: (Number(prev.download) || 0) + 1 } : prev));
    } catch {
      // Ignore
    } finally {
      setDownloading(false);
    }
  };

  const handleAddReview = async ({ rating, komentar, author }) => {
    await reviewService.addReview({
      journalId: Number(id),
      rating,
      komentar,
      author: author || user || 'Pengguna',
    });
    const updated = await reviewService.getReviewsByJournal(id);
    setReviewsData(updated);
  };

  const handleDeleteReview = async (reviewId) => {
    await reviewService.deleteReview(reviewId);
    const updated = await reviewService.getReviewsByJournal(id);
    setReviewsData(updated);
  };

  const handleDeleteJournal = async () => {
    if (!journal || deleting) return;
    if (!window.confirm(`Apakah Anda yakin ingin menghapus jurnal "${journal.title}"?`)) {
      return;
    }
    setDeleting(true);
    setDeleteError('');
    try {
      await journalService.deleteJournal(journal.id);
      navigate('/search', { replace: true });
    } catch (err) {
      setDeleteError(err.message || 'Gagal menghapus jurnal.');
      setDeleting(false);
    }
  };

  const canDelete = canManageJournal(journal, { isAuthenticated, user, profile });

  if (loading) {
    return (
      <div className="flex-1 max-w-5xl mx-auto px-4 sm:px-8 py-8 w-full space-y-6">
        <Skeleton className="w-24 h-9" />
        <Card className="p-8 space-y-4">
          <Skeleton className="w-40 h-6" />
          <Skeleton className="w-3/4 h-8" />
          <Skeleton className="w-full h-32" />
        </Card>
      </div>
    );
  }

  if (!journal) {
    return (
      <div data-book-safe-zone className="flex-1 max-w-4xl mx-auto px-4 sm:px-8 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-academic-heading">Publikasi Tidak Ditemukan</h1>
        <p className="text-xs sm:text-sm text-academic-muted">
          Artikel jurnal yang Anda tuju mungkin telah dihapus atau dipindahkan.
        </p>
        <Button variant="primary" size="md" onClick={() => navigate('/search')}>
          Kembali ke Pencarian
        </Button>
      </div>
    );
  }

  return (
    <div className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
      {/* Navigation Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" size="sm" icon={ArrowLeft} onClick={() => navigate(-1)}>
          Kembali
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleBookmark}
            aria-pressed={Boolean(journal.isSaved)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35 ${
              journal.isSaved
                ? 'bg-academic-accentSoft border-academic-accentTintBorder text-academic-accentText'
                : 'bg-academic-elevated border-academic-border text-academic-bodyMuted hover:text-academic-heading hover:border-academic-borderStrong'
            }`}
            title="Simpan Jurnal"
          >
            <Bookmark size={14} fill={journal.isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
            <span>{journal.isSaved ? 'Tersimpan' : 'Simpan'}</span>
          </button>

          {journal.fileName && (
            <Button
              variant="secondary"
              size="sm"
              icon={FileText}
              onClick={() => navigate(`/view/${journal.id}`)}
            >
              Buka Reader
            </Button>
          )}

          {journal.fileName && (
            <Button
              variant="primary"
              size="sm"
              icon={Download}
              loading={downloading}
              onClick={handleDownloadOriginal}
            >
              {downloading ? 'Mengunduh…' : 'Unduh Berkas'}
            </Button>
          )}

          {canDelete && (
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              loading={deleting}
              onClick={handleDeleteJournal}
            >
              {deleting ? 'Menghapus…' : 'Hapus'}
            </Button>
          )}
        </div>
      </div>

      {deleteError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2"
        >
          <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
          <span>{deleteError}</span>
        </div>
      )}

      {/* Article Primary Overview Card */}
      <Card variant="elevated" className="p-6 sm:p-10 space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="brand">{journal.category || 'Umum'}</Badge>
          <Badge variant="neutral" className="font-mono">
            {journal.formatFile || 'PDF'}
          </Badge>
          <span className="font-sans text-xs text-academic-muted">
            Tahun {journal.year}
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-academic-heading tracking-tight leading-snug text-pretty">
          {journal.title}
        </h1>

        {/* Author & Stats Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 py-3.5 border-y border-academic-border text-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-academic-heading text-white font-bold text-xs flex items-center justify-center shrink-0">
              {(journal.author || 'P')[0].toUpperCase()}
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-academic-heading">{journal.author || 'Anonim'}</span>
              <span className="text-[11px] text-academic-muted">Peneliti Terdaftar</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-academic-muted font-sans">
            <span className="flex items-center gap-1.5">
              <Eye size={13} className="text-academic-primary" aria-hidden="true" />
              <span>{journal.views}</span> Dilihat
            </span>
            <span className="flex items-center gap-1.5">
              <Download size={13} className="text-academic-primary" aria-hidden="true" />
              <span>{journal.download}</span> Unduhan
            </span>
            <span className="flex items-center gap-1.5 text-amber-600 font-semibold">
              <Star size={13} fill="currentColor" aria-hidden="true" />
              {reviewsData.averageRating.toFixed(1)} ({reviewsData.totalReviews})
            </span>
          </div>
        </div>

        {/* Abstract or Content */}
        <div className="space-y-2.5">
          <h2 className="text-xs font-bold text-academic-muted uppercase tracking-wider">
            Abstrak Publikasi
          </h2>
          <p className="text-sm sm:text-base text-academic-body leading-relaxed whitespace-pre-line max-w-[68ch]">
            {journal.abstract ||
              journal.content ||
              'Tidak ada naskah teks tertulis langsung untuk jurnal ini. Silakan baca melalui berkas terlampir.'}
          </p>
        </div>
      </Card>

      {/* AI Literature Summarizer */}
      <AiSummarizerPanel
        journalId={journal.id}
        journalTitle={journal.title}
        initialSummaries={summaries}
      />

      {/* Peer Reviews & Ratings Section */}
      <ReviewSection
        reviews={reviewsData.reviews}
        averageRating={reviewsData.averageRating}
        totalReviews={reviewsData.totalReviews}
        onAddReview={handleAddReview}
        onDeleteReview={handleDeleteReview}
      />
    </div>
  );
}
