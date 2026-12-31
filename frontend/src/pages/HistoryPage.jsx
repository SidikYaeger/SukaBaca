import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { History, Bookmark, ArrowLeft, BookOpen, AlertCircle, Clock } from 'lucide-react';
import JournalCard from '../components/journal/JournalCard';
import ScatteredBooksStack3D from '../components/upload/ScatteredBooksStack3D';
import { Badge, Button, Card, Skeleton } from '../components/common/UIPrimitives';
import { journalService, canManageJournal } from '../services/journal.service';
import { useAuth } from '../context/AuthContext';
import { cardRevealClass } from '../hooks/useStaggeredReveal';

const HISTORY_ACTION_META = {
  VIEWED: { label: 'Dilihat', variant: 'brand' },
  DOWNLOADED: { label: 'Diunduh', variant: 'success' },
  SUMMARIZED: { label: 'Dirangkum', variant: 'pro' },
  UPLOADED: { label: 'Diunggah', variant: 'neutral' },
};

function formatHistoryDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export default function HistoryPage() {
  const [activeTab, setActiveTab] = useState('saved');
  const [savedJournals, setSavedJournals] = useState([]);
  const [readingHistory, setReadingHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState('');
  const { isAuthenticated, user, profile } = useAuth();

  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    const loadData = async () => {
      setActionError('');
      try {
        const [savedRes, histRes] = await Promise.allSettled([
          journalService.getUserBookmarks(),
          journalService.getUserHistory(),
        ]);
        if (!isMounted) return;

        if (savedRes.status === 'fulfilled') {
          setSavedJournals(savedRes.value);
        }
        if (histRes.status === 'fulfilled') {
          setReadingHistory(histRes.value);
        }

        const errors = [];
        if (savedRes.status === 'rejected') {
          errors.push('jurnal tersimpan');
        }
        if (histRes.status === 'rejected') {
          errors.push('riwayat baca');
        }
        if (errors.length > 0) {
          setActionError(`Gagal memuat ${errors.join(' dan ')}. Silakan muat ulang halaman.`);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadData();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleToggleBookmark = async (id) => {
    try {
      await journalService.toggleBookmark(id, true);
      setSavedJournals((prev) => prev.filter((j) => j.id !== id));
    } catch {
      // Ignore
    }
  };

  const handleDeleteJournal = async (journal) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus jurnal "${journal.title}"?`)) {
      return;
    }
    setActionError('');
    try {
      await journalService.deleteJournal(journal.id);
      setSavedJournals((prev) => prev.filter((j) => j.id !== journal.id));
      setReadingHistory((prev) => prev.filter((j) => j.id !== journal.id));
    } catch (err) {
      setActionError(err.message || 'Gagal menghapus jurnal.');
    }
  };

  const currentList = activeTab === 'saved' ? savedJournals : readingHistory;

  return (
    <div className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <Button variant="secondary" size="sm" icon={ArrowLeft} onClick={() => navigate('/upload')}>
          Kembali ke Dashboard
        </Button>
        <span className="text-xs text-academic-muted">Arsip Pribadi</span>
      </div>

      {/* Tab Selector */}
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-academic-subtle border border-academic-border self-start">
          <button
            type="button"
            onClick={() => setActiveTab('saved')}
            aria-pressed={activeTab === 'saved'}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35 ${
              activeTab === 'saved'
                ? 'bg-academic-elevated text-academic-heading shadow-soft-xs'
                : 'text-academic-muted hover:text-academic-heading'
            }`}
          >
            <Bookmark size={14} aria-hidden="true" />
            <span className="tabular-nums">Jurnal Tersimpan ({savedJournals.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            aria-pressed={activeTab === 'history'}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35 ${
              activeTab === 'history'
                ? 'bg-academic-elevated text-academic-heading shadow-soft-xs'
                : 'text-academic-muted hover:text-academic-heading'
            }`}
          >
            <History size={14} aria-hidden="true" />
            <span className="tabular-nums">Riwayat Baca ({readingHistory.length})</span>
          </button>
        </div>

        <span className="text-xs text-academic-muted">
          {activeTab === 'saved'
            ? 'Daftar jurnal yang ditandai untuk referensi mendatang.'
            : 'Daftar publikasi yang telah Anda telaah sebelumnya.'}
        </span>
      </Card>

      {/* Results List */}
      {actionError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2.5"
        >
          <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <Card key={n} className="p-6 space-y-3">
              <Skeleton className="w-20 h-5" />
              <Skeleton className="w-3/4 h-6" />
              <Skeleton className="w-full h-12" />
            </Card>
          ))}
        </div>
      ) : currentList.length === 0 ? (
        <Card className="p-12 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-xl bg-academic-subtle text-academic-muted flex items-center justify-center">
            <BookOpen size={22} aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-academic-heading">
            {activeTab === 'saved' ? 'Belum Ada Jurnal Tersimpan' : 'Riwayat Baca Masih Kosong'}
          </h2>
          <p className="text-xs text-academic-muted">
            {activeTab === 'saved'
              ? 'Simpan jurnal dari hasil pencarian untuk membangun daftar referensi Anda.'
              : 'Mulai jelajahi repositori dan buka artikel untuk mencatat riwayat baca.'}
          </p>
          <div className="pt-1">
            <Button variant="primary" size="sm" onClick={() => navigate('/search')}>
              Cari Jurnal Sekarang
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {currentList.map((journal, idx) => {
            const actionMeta =
              activeTab === 'history' && journal.historyAction
                ? HISTORY_ACTION_META[journal.historyAction] || {
                    label: journal.historyAction,
                    variant: 'neutral',
                  }
                : null;
            const formattedTime =
              activeTab === 'history' ? formatHistoryDate(journal.historyAt) : '';
            const itemKey =
              activeTab === 'history' ? (journal.historyId || journal.id) : journal.id;

            return (
              <div key={itemKey} className={cardRevealClass(idx)}>
                {(actionMeta || formattedTime) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-1.5 text-xs">
                    {actionMeta ? (
                      <Badge variant={actionMeta.variant}>{actionMeta.label}</Badge>
                    ) : (
                      <span />
                    )}
                    {formattedTime && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-academic-muted">
                        <Clock size={11} aria-hidden="true" />
                        {formattedTime}
                      </span>
                    )}
                  </div>
                )}
                <JournalCard
                  journal={{ ...journal, isSaved: activeTab === 'saved' ? true : journal.isSaved }}
                  onToggleBookmark={activeTab === 'saved' ? (jid) => handleToggleBookmark(jid) : null}
                  onDownload={(jid, fname) => journalService.downloadJournal(jid, fname)}
                  onDelete={
                    canManageJournal(journal, { isAuthenticated, user, profile })
                      ? handleDeleteJournal
                      : null
                  }
                />
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-auto pt-4">
        <ScatteredBooksStack3D />
      </div>
    </div>
  );
}
