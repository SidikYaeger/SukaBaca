import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  FileDown,
  Copy,
  Check,
  Crown,
  Lock,
  Loader2,
  AlertCircle,
  RefreshCw,
  Clock,
  LogIn,
} from 'lucide-react';
import { journalService } from '../../services/journal.service';
import { AI_MODELS } from '../../config/app.config';
import { useAuth } from '../../context/AuthContext';
import { useSubscription } from '../../context/SubscriptionContext';
import UpgradeModal from '../UpgradeModal';
import { Badge, Button, Card, Select, Skeleton } from '../common/UIPrimitives';

const STAGE_META = {
  QUEUED: { label: 'Antrean', percent: 12 },
  EXTRACTING: { label: 'Ekstraksi Teks', percent: 28 },
  SUMMARIZING: { label: 'Analisis & Ringkasan AI', percent: 45 },
  SYNTHESIZING: { label: 'Sintesis Akhir', percent: 88 },
  DONE: { label: 'Selesai', percent: 100 },
  ERROR: { label: 'Gagal', percent: 100 },
};

function renderInlineBold(text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-academic-heading">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function FormattedSummary({ content }) {
  const lines = decodeHtmlEntities(content).split(/\r?\n/);
  const blocks = [];
  let listItems = [];

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: 'list', items: listItems });
      listItems = [];
    }
  };

  lines.forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line || line === '---' || line === '***') {
      flushList();
      return;
    }

    const headingMatch = line.match(/^#{1,3}\s+(.+)$/) || line.match(/^\*\*([^*]+)\*\*:?\s*$/);
    if (headingMatch) {
      flushList();
      blocks.push({ type: 'heading', text: headingMatch[1].replace(/\*\*/g, '').trim() });
      return;
    }

    const bulletMatch = line.match(/^([-*•]|\d+\.)\s+(.+)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[2].trim());
      return;
    }

    flushList();
    blocks.push({ type: 'paragraph', text: line });
  });
  flushList();

  return (
    <div className="space-y-3.5 text-xs sm:text-sm text-academic-body leading-relaxed max-w-[68ch]">
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          return (
            <h4
              key={index}
              className="text-xs sm:text-sm font-bold text-academic-heading pt-2 first:pt-0 border-b border-academic-border pb-1.5"
            >
              {block.text}
            </h4>
          );
        }
        if (block.type === 'list') {
          return (
            <ul key={index} className="space-y-2 pl-1">
              {block.items.map((item, itemIdx) => (
                <li
                  key={itemIdx}
                  className="relative pl-4 before:content-[''] before:absolute before:left-0 before:top-2 before:w-1.5 before:h-1.5 before:rounded-full before:bg-academic-primary"
                >
                  {renderInlineBold(item)}
                </li>
              ))}
            </ul>
          );
        }
        return <p key={index}>{renderInlineBold(block.text)}</p>;
      })}
    </div>
  );
}

function formatDateTime(isoString) {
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

export default function AiSummarizerPanel({
  journalId,
  journalTitle = 'ringkasan',
  initialSummaries = null,
  compact = false,
}) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { isPro, remainingQuota, refreshSubscription } = useSubscription();

  const [summaries, setSummaries] = useState(Array.isArray(initialSummaries) ? initialSummaries : []);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loadingInitial, setLoadingInitial] = useState(initialSummaries === null);
  const [selectedModel, setSelectedModel] = useState(AI_MODELS[0].id);

  useEffect(() => {
    if (isPro) {
      const proModel = AI_MODELS.find((m) => m.tier === 'pro');
      if (proModel) {
        setSelectedModel(proModel.id);
      }
    }
  }, [isPro]);

  const [jobState, setJobState] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [needsUpgrade, setNeedsUpgrade] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const pollTimerRef = useRef(null);
  const mountedRef = useRef(true);

  const clearPollTimer = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearPollTimer();
    };
  }, [clearPollTimer]);

  useEffect(() => {
    if (!isGenerating) {
      setElapsedSeconds(0);
      return undefined;
    }
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isGenerating]);

  useEffect(() => {
    if (Array.isArray(initialSummaries)) {
      setSummaries(initialSummaries);
      setActiveIndex(0);
      setLoadingInitial(false);
      return;
    }

    let active = true;
    setLoadingInitial(true);
    journalService
      .getAiSummaries(journalId)
      .then((list) => {
        if (!active) return;
        setSummaries(list);
        setActiveIndex(0);
      })
      .finally(() => {
        if (active) setLoadingInitial(false);
      });

    return () => {
      active = false;
    };
  }, [journalId, initialSummaries]);

  const activeSummary = summaries[activeIndex] || null;

  const pollJobStatus = useCallback(
    async (jobId) => {
      if (!mountedRef.current) return;
      try {
        const statusData = await journalService.getSummarizeJob(jobId);
        if (!mountedRef.current) return;

        setJobState(statusData);

        if (statusData.status === 'COMPLETED') {
          setIsGenerating(false);
          clearPollTimer();
          if (statusData.ringkasan) {
            setSummaries((prev) => [statusData.ringkasan, ...prev]);
            setActiveIndex(0);
          } else {
            const refreshed = await journalService.getAiSummaries(journalId);
            if (mountedRef.current) {
              setSummaries(refreshed);
              setActiveIndex(0);
            }
          }
          refreshSubscription();
          return;
        }

        if (statusData.status === 'FAILED') {
          setIsGenerating(false);
          clearPollTimer();
          const msg = statusData.error || statusData.message || 'Gagal memproses ringkasan AI.';
          setErrorMsg(msg);
          setNeedsUpgrade(msg.toLowerCase().includes('kuota') || msg.toLowerCase().includes('pro'));
          return;
        }

        pollTimerRef.current = setTimeout(() => pollJobStatus(jobId), 1200);
      } catch (err) {
        if (!mountedRef.current) return;
        setIsGenerating(false);
        clearPollTimer();
        setErrorMsg(err.message || 'Koneksi terputus saat memantau progres ringkasan AI.');
      }
    },
    [clearPollTimer, journalId, refreshSubscription]
  );

  const handleGenerate = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    const pickedModel = AI_MODELS.find((m) => m.id === selectedModel);
    if (pickedModel?.tier === 'pro' && !isPro) {
      setShowUpgradeModal(true);
      return;
    }

    if (!isPro && remainingQuota <= 0) {
      setErrorMsg('Kuota harian ringkasan AI Anda telah habis. Upgrade ke Pro untuk kuota tanpa batas.');
      setNeedsUpgrade(true);
      return;
    }

    clearPollTimer();
    setErrorMsg('');
    setNeedsUpgrade(false);
    setIsGenerating(true);
    setJobState({
      status: 'PROCESSING',
      stage: 'QUEUED',
      currentPart: 0,
      totalParts: 1,
      message: 'Memulai proses ekstraksi & ringkasan AI…',
    });

    try {
      const started = await journalService.startAiSummary(journalId, selectedModel);
      if (!mountedRef.current) return;
      setJobState(started);
      if (started?.jobId) {
        pollTimerRef.current = setTimeout(() => pollJobStatus(started.jobId), 900);
      } else {
        throw new Error('Server tidak mengembalikan ID proses ringkasan.');
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setIsGenerating(false);
      setJobState(null);
      const msg = err.message || 'Gagal memulai ringkasan AI.';
      setErrorMsg(msg);
      setNeedsUpgrade(msg.toLowerCase().includes('kuota') || msg.toLowerCase().includes('pro'));
    }
  };

  const handleCopy = async () => {
    if (!activeSummary?.content) return;
    try {
      await navigator.clipboard.writeText(activeSummary.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownloadPdf = async () => {
    if (!activeSummary?.content) return;
    setDownloadingPdf(true);
    setErrorMsg('');
    try {
      await journalService.downloadSummaryPdf(journalId, journalTitle);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal mengekspor ringkasan ke PDF.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const computeProgressPercent = () => {
    if (!jobState) return 0;
    const base = STAGE_META[jobState.stage]?.percent ?? 20;
    if (jobState.stage === 'SUMMARIZING') {
      if (jobState.totalParts > 1) {
        const ratio = Math.min(1, (jobState.currentPart || 1) / jobState.totalParts);
        return Math.round(35 + ratio * 48);
      }
      const msg = String(jobState.message || '');
      const charMatch = msg.match(/\((\d+)\s+karakter\)/i);
      if (charMatch) {
        const chars = Number(charMatch[1]) || 0;
        return Math.min(94, Math.round(68 + Math.min(chars, 1600) / 62));
      }
      const timeBoost = Math.min(35, Math.floor(elapsedSeconds * 1.4));
      return Math.min(82, base + timeBoost);
    }
    return base;
  };

  const progressPercent = computeProgressPercent();

  return (
    <Card
      variant="elevated"
      className={compact ? 'p-4 sm:p-5 space-y-4' : 'p-6 sm:p-8 space-y-6'}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-academic-border gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-academic-primarySoft text-academic-primary flex items-center justify-center shrink-0">
            <Sparkles size={compact ? 17 : 19} aria-hidden="true" />
          </div>
          <div>
            <h3 className={`${compact ? 'text-sm' : 'text-base sm:text-lg'} font-bold text-academic-heading`}>
              AI Literature Summarizer
            </h3>
            <p className="text-xs text-academic-muted">
              Ekstrak inti jurnal, metodologi, temuan utama, dan kesimpulan secara otomatis.
            </p>
          </div>
        </div>

        {isAuthenticated && (
          <div className="self-start sm:self-auto">
            {isPro ? (
              <Badge variant="pro" className="font-sans">
                <Crown size={12} aria-hidden="true" />
                <span>Pro Unlimited</span>
              </Badge>
            ) : (
              <Badge variant="brand" className="font-sans">
                {remainingQuota} Kuota Tersisa
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* Model Selector & Trigger Controls */}
      <div className="space-y-4">
        <div className={`grid grid-cols-1 ${compact ? '' : 'sm:grid-cols-2'} gap-3`}>
          {AI_MODELS.map((model) => {
            const isSelected = selectedModel === model.id;
            const locked = model.tier === 'pro' && !isPro;

            return (
              <button
                key={model.id}
                type="button"
                disabled={isGenerating}
                onClick={() => {
                  if (locked && isAuthenticated) {
                    setShowUpgradeModal(true);
                    return;
                  }
                  setSelectedModel(model.id);
                }}
                className={`text-left p-3.5 rounded-xl border transition-colors duration-150 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35 ${
                  isSelected
                    ? 'bg-academic-canvas border-academic-primary ring-1 ring-academic-primary/25'
                    : 'bg-academic-elevated border-academic-border hover:border-academic-borderStrong hover:bg-academic-canvas'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-bold text-academic-heading flex items-center gap-1.5">
                    {model.tier === 'pro' ? (
                      <Crown size={13} className="text-academic-accent" aria-hidden="true" />
                    ) : (
                      <Sparkles size={13} className="text-academic-primary" aria-hidden="true" />
                    )}
                    {model.label}
                  </span>
                  <Badge variant={model.tier === 'pro' ? 'pro' : 'brand'} className="font-mono">
                    {locked ? (
                      <>
                        <Lock size={10} aria-hidden="true" />
                        <span>PRO</span>
                      </>
                    ) : (
                      model.badge
                    )}
                  </Badge>
                </div>
                <p className="text-[11px] text-academic-muted leading-snug">{model.description}</p>
              </button>
            );
          })}
        </div>

        {/* Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {!isAuthenticated ? (
            <Button
              variant="primary"
              size="sm"
              icon={LogIn}
              onClick={() => navigate('/login')}
            >
              Masuk untuk Membuat Ringkasan AI
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              loading={isGenerating}
              icon={activeSummary ? RefreshCw : Sparkles}
              onClick={handleGenerate}
            >
              {isGenerating
                ? 'Sedang Meringkas…'
                : activeSummary
                ? 'Ringkas Ulang dengan AI'
                : 'Buat Ringkasan AI'}
            </Button>
          )}

          {activeSummary?.content && (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={copied ? Check : Copy}
                onClick={handleCopy}
                title="Salin Ringkasan"
              >
                {copied ? 'Tersalin' : 'Salin'}
              </Button>

              <Button
                variant="secondary"
                size="sm"
                icon={FileDown}
                loading={downloadingPdf}
                onClick={handleDownloadPdf}
                title="Unduh Ringkasan PDF"
              >
                {downloadingPdf ? 'Mengekspor…' : 'Unduh PDF'}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Live Progress Bar */}
      {isGenerating && jobState && (
        <div
          role="status"
          aria-live="polite"
          className="p-4 rounded-xl bg-academic-canvas border border-academic-primaryTintBorder space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-sans font-semibold text-academic-primaryHover flex items-center gap-1.5">
              <Loader2 size={13} className="animate-spin" aria-hidden="true" />
              {STAGE_META[jobState.stage]?.label || jobState.stage || 'Memproses'}
              {jobState.totalParts > 1 && jobState.currentPart > 0 && (
                <span className="text-academic-heading font-sans">
                  ({jobState.currentPart}/{jobState.totalParts})
                </span>
              )}
            </span>
            <span className="font-sans font-bold text-academic-heading">
              {progressPercent}%
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-academic-border overflow-hidden">
            <div
              className="h-full rounded-full bg-academic-primary transition-[width] duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <p className="text-xs text-academic-muted">
            {jobState.message || 'Menyusun ringkasan akademik terstruktur…'}
          </p>
        </div>
      )}

      {/* Error Alert */}
      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        >
          <div className="flex items-start gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          {needsUpgrade && (
            <Button
              variant="pro"
              size="sm"
              icon={Crown}
              onClick={() => setShowUpgradeModal(true)}
              className="shrink-0"
            >
              Upgrade Pro
            </Button>
          )}
        </div>
      )}

      {/* Summary Output Container */}
      <div className="rounded-xl bg-academic-canvas border border-academic-border p-5 space-y-4">
        {loadingInitial ? (
          <div className="space-y-2.5">
            <Skeleton className="w-1/3 h-4" />
            <Skeleton className="w-full h-3" />
            <Skeleton className="w-5/6 h-3" />
            <Skeleton className="w-4/6 h-3" />
          </div>
        ) : activeSummary?.content ? (
          <>
            {/* Summary Metadata & History Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-academic-border text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="brand" className="font-mono">
                  {activeSummary.model || 'Basic SukaBaca AI'}
                </Badge>
                {activeSummary.tanggalDibuat && (
                  <span className="text-academic-muted font-sans text-[11px] inline-flex items-center gap-1">
                    <Clock size={11} aria-hidden="true" />
                    {formatDateTime(activeSummary.tanggalDibuat)}
                  </span>
                )}
              </div>

              {summaries.length > 1 && (
                <div className="flex items-center gap-2">
                  <label htmlFor="summary-history-select" className="text-academic-muted font-sans text-[11px]">
                    Riwayat:
                  </label>
                  <Select
                    id="summary-history-select"
                    value={activeIndex}
                    onChange={(e) => setActiveIndex(Number(e.target.value))}
                    className="!w-auto !py-1 !px-2.5 !text-[11px] font-sans"
                  >
                    {summaries.map((item, idx) => (
                      <option key={item.ringkasanId || idx} value={idx}>
                        #{summaries.length - idx} · {item.model || 'AI'}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
            </div>

            <FormattedSummary content={activeSummary.content} />
          </>
        ) : (
          <div className="py-6 text-center space-y-2">
            <Sparkles size={22} className="mx-auto text-academic-dim" aria-hidden="true" />
            <p className="text-xs sm:text-sm font-semibold text-academic-heading">
              Belum ada ringkasan AI untuk jurnal ini
            </p>
            <p className="text-xs text-academic-muted max-w-md mx-auto">
              Pilih model AI di atas lalu klik <strong className="text-academic-heading">Buat Ringkasan AI</strong> untuk mengekstrak inti penelitian, metodologi, dan temuan utama secara otomatis.
            </p>
          </div>
        )}
      </div>

      {showUpgradeModal && <UpgradeModal onClose={() => setShowUpgradeModal(false)} />}
    </Card>
  );
}
