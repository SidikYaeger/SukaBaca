import React, { useState } from 'react';
import { Star, MessageSquare, Send, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button, Card, Textarea } from '../common/UIPrimitives';

export default function ReviewSection({
  reviews = [],
  averageRating = 0,
  totalReviews = 0,
  onAddReview,
  onDeleteReview,
}) {
  const { isAuthenticated, user } = useAuth();
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const trimmed = comment.trim();
    if (trimmed.length < 3 || trimmed.length > 2000) {
      setErrorMsg('Komentar harus terdiri dari 3–2000 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      await onAddReview({
        author: user || 'Pengguna',
        rating,
        komentar: trimmed,
      });
      setComment('');
      setSuccessMsg(true);
      setTimeout(() => setSuccessMsg(false), 3000);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal menambahkan ulasan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card variant="elevated" className="p-6 sm:p-8 space-y-6">
      {/* Header with Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-academic-border gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-academic-subtle text-academic-primary flex items-center justify-center shrink-0">
            <MessageSquare size={19} aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-academic-heading">
              Diskusi &amp; Ulasan Rekan Sejawat
            </h3>
            <p className="text-xs text-academic-muted">
              Berikan catatan evaluasi akademik dan penilaian kualitas riset.
            </p>
          </div>
        </div>

        {/* Rating summary */}
        <div className="flex items-center gap-2 bg-academic-canvas px-3 py-1.5 rounded-lg border border-academic-border self-start sm:self-auto">
          <div className="flex items-center text-amber-500" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                size={14}
                fill={star <= Math.round(averageRating) ? 'currentColor' : 'none'}
              />
            ))}
          </div>
          <span className="font-sans font-bold text-xs text-academic-heading">
            {averageRating.toFixed(1)}
          </span>
          <span className="text-xs text-academic-muted font-sans">({totalReviews})</span>
        </div>
      </div>

      {/* Review Submission Form */}
      {isAuthenticated ? (
        <form
          onSubmit={handleSubmit}
          className="p-4 rounded-xl bg-academic-canvas border border-academic-border space-y-3.5"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-academic-heading">
              Beri Penilaian Publikasi:
            </span>
            <div className="flex items-center gap-1" role="radiogroup" aria-label="Pilih rating bintang">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  aria-label={`Beri ${star} bintang`}
                  className="text-amber-500 hover:scale-110 transition-transform duration-150 p-0.5 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
                >
                  <Star
                    size={18}
                    fill={(hoverRating || rating) >= star ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>

          <Textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            aria-label="Tulis ulasan akademik"
            placeholder="Tulis ulasan konstruktif, metodologi, atau pertanyaan akademik…"
            className="resize-none"
            required
          />

          {errorMsg && (
            <div
              role="alert"
              className="flex items-center gap-2 text-xs text-red-700 p-2.5 rounded-lg bg-red-50 border border-red-200"
            >
              <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              aria-live="polite"
              className="flex items-center gap-2 text-xs text-emerald-700 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200"
            >
              <CheckCircle2 size={14} className="shrink-0" aria-hidden="true" />
              <span>Ulasan Anda berhasil diterbitkan.</span>
            </div>
          )}

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              icon={Send}
              loading={submitting}
            >
              {submitting ? 'Mengirim…' : 'Kirim Ulasan'}
            </Button>
          </div>
        </form>
      ) : (
        <div className="p-4 rounded-xl bg-academic-canvas border border-academic-border text-center text-xs text-academic-muted">
          Silakan masuk ke akun Anda untuk meninggalkan ulasan akademik.
        </div>
      )}

      {/* Reviews List */}
      <div className="space-y-3 pt-1">
        {reviews.length === 0 ? (
          <p className="text-xs text-academic-muted text-center py-6">
            Belum ada ulasan untuk publikasi ini.
          </p>
        ) : (
          reviews.map((rev) => (
            <div
              key={rev.id}
              className="p-4 rounded-xl bg-academic-elevated border border-academic-border space-y-2"
            >
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-academic-subtle text-academic-heading font-bold text-[11px] flex items-center justify-center">
                    {(rev.author || 'U')[0].toUpperCase()}
                  </div>
                  <span className="font-bold text-academic-heading">{rev.author || 'Pengguna'}</span>
                  <div className="flex items-center text-amber-500" aria-label={`Rating ${rev.rating} dari 5`}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={12}
                        fill={s <= Number(rev.rating) ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </div>

                {onDeleteReview &&
                  (rev.username === user || rev.author === user || user === 'admin') && (
                    <button
                      type="button"
                      onClick={() => onDeleteReview(rev.id)}
                      className="text-academic-dim hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
                      title="Hapus Ulasan"
                      aria-label="Hapus Ulasan"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  )}
              </div>

              <p className="text-xs sm:text-sm text-academic-body leading-relaxed max-w-[68ch]">
                {rev.komentar}
              </p>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
