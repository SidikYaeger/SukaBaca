import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, FileText, Sparkles, X } from 'lucide-react';
import AiSummarizerPanel from '../components/journal/AiSummarizerPanel';
import { Badge, Button, Card, Skeleton } from '../components/common/UIPrimitives';
import { journalService } from '../services/journal.service';

export default function JournalViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [journal, setJournal] = useState(null);
  const [docxPreview, setDocxPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showSummarizer, setShowSummarizer] = useState(false);
  const recordedViewIdRef = useRef(null);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      try {
        const item = await journalService.getJournalById(id);
        if (!isMounted) return;
        setJournal(item);
        if (item && recordedViewIdRef.current !== String(id)) {
          recordedViewIdRef.current = String(id);
          journalService.recordView(id).catch(() => {});
        }
        if (item?.fileName && ['DOCX', 'DOC', 'TXT'].includes((item.formatFile || '').toUpperCase())) {
          const preview = await journalService.getDocxPreview(id).catch(() => null);
          if (isMounted) setDocxPreview(preview);
        }
      } catch {
        if (isMounted) setJournal(null);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [id]);

  const fileUrl = journal?.fileName ? journalService.getViewerUrl(id) : null;
  const isDocxOrTxt = ['DOCX', 'DOC', 'TXT'].includes((journal?.formatFile || '').toUpperCase());

  return (
    <div className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full flex flex-col space-y-4">
      {/* Top Control Header */}
      <Card className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="secondary"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate(-1)}
            className="shrink-0"
          >
            Kembali
          </Button>
          <div className="flex flex-col min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold text-academic-heading tracking-tight truncate max-w-md sm:max-w-xl">
              {journal?.title || 'Memuat Dokumen Riset…'}
            </h1>
            <span className="text-xs text-academic-muted">
              Mode Baca Terintegrasi ({journal?.formatFile || 'PDF'})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <Button
            variant={showSummarizer ? 'primary' : 'secondary'}
            size="sm"
            icon={showSummarizer ? X : Sparkles}
            onClick={() => setShowSummarizer((prev) => !prev)}
          >
            {showSummarizer ? 'Tutup AI Summarizer' : 'AI Summarizer'}
          </Button>

          {journal?.fileName && (
            <Button
              variant="primary"
              size="sm"
              icon={Download}
              onClick={() => journalService.downloadJournal(journal.id, journal.fileName)}
            >
              Unduh Berkas
            </Button>
          )}
        </div>
      </Card>

      {/* Integrated Viewer / Embed Frame with Optional AI Summarizer Side Panel */}
      <div className={`flex-1 grid grid-cols-1 ${showSummarizer ? 'lg:grid-cols-12 gap-4' : ''}`}>
        <Card
          variant="elevated"
          className={`${showSummarizer ? 'lg:col-span-7' : ''} min-h-[calc(100vh-220px)] flex flex-col overflow-hidden`}
        >
          {loading ? (
            <div className="flex-1 p-8 space-y-4">
              <Skeleton className="w-full h-8" />
              <Skeleton className="w-full h-full min-h-[500px]" />
            </div>
          ) : fileUrl && !isDocxOrTxt ? (
            <iframe
              src={fileUrl}
              title={journal?.title || 'Pratinjau Dokumen PDF'}
              className="w-full h-full flex-1 border-0"
            />
          ) : fileUrl && isDocxOrTxt && docxPreview ? (
            <div className="flex-1 bg-academic-subtle p-4 sm:p-8 overflow-y-auto">
              <div className="max-w-3xl mx-auto bg-academic-elevated border border-academic-border rounded-xl shadow-soft-xs p-6 sm:p-12 space-y-4">
                <div className="pb-3 mb-4 border-b border-academic-border flex items-center justify-between text-xs text-academic-muted">
                  <span className="truncate">{docxPreview.fileName || journal.fileName}</span>
                  <Badge variant="neutral" className="font-mono">
                    {docxPreview.formatFile || journal.formatFile}
                  </Badge>
                </div>
                {Array.isArray(docxPreview.blocks) && docxPreview.blocks.length > 0 ? (
                  docxPreview.blocks.map((block, idx) => {
                    if (block.type === 'table') {
                      return (
                        <div key={idx} className="overflow-x-auto my-4 rounded-lg border border-academic-border">
                          <table className="w-full border-collapse text-xs sm:text-sm">
                            <tbody>
                              {(block.rows || []).map((row, rIdx) => (
                                <tr key={rIdx} className={rIdx === 0 ? 'bg-academic-canvas font-semibold' : ''}>
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className="border-b border-r last:border-r-0 border-academic-border px-3 py-2 align-top text-academic-headingMuted"
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    }
                    const renderRuns = (runs) =>
                      (runs || []).map((r, rIdx) => {
                        let node = r.text;
                        if (r.bold) node = <strong key={`b-${rIdx}`}>{node}</strong>;
                        if (r.italic) node = <em key={`i-${rIdx}`}>{node}</em>;
                        return <React.Fragment key={rIdx}>{node}</React.Fragment>;
                      });
                    if (block.type === 'h1') {
                      return (
                        <h2 key={idx} className="text-xl sm:text-2xl font-extrabold text-academic-heading pt-2 leading-snug">
                          {renderRuns(block.runs)}
                        </h2>
                      );
                    }
                    if (block.type === 'h2') {
                      return (
                        <h3 key={idx} className="text-base sm:text-lg font-bold text-academic-heading pt-3 leading-snug">
                          {renderRuns(block.runs)}
                        </h3>
                      );
                    }
                    return (
                      <p key={idx} className="text-sm sm:text-base text-academic-headingMuted leading-relaxed max-w-[68ch]">
                        {renderRuns(block.runs)}
                      </p>
                    );
                  })
                ) : (
                  <div className="text-sm sm:text-base text-academic-headingMuted leading-relaxed whitespace-pre-wrap max-w-[68ch]">
                    {docxPreview.text || journal.content}
                  </div>
                )}
              </div>
            </div>
          ) : journal?.content ? (
            <div className="flex-1 p-6 sm:p-10 overflow-y-auto space-y-4">
              <div className="text-sm sm:text-base text-academic-headingMuted leading-relaxed whitespace-pre-wrap max-w-[68ch] mx-auto">
                {journal.content}
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-academic-muted space-y-3 m-auto">
              <FileText size={36} className="mx-auto text-academic-muted" aria-hidden="true" />
              <p className="font-semibold text-base text-academic-heading">Tidak Ada Berkas Fisik Terlampir</p>
              <p className="max-w-md mx-auto leading-relaxed">
                Publikasi ini hanya menyertakan naskah teks tertulis langsung di basis data. Anda dapat membaca naskah lengkap di halaman detail artikel.
              </p>
              <Button variant="primary" size="sm" onClick={() => navigate(`/article/${id}`)}>
                Buka Halaman Detail
              </Button>
            </div>
          )}
        </Card>

        {showSummarizer && (
          <div className="lg:col-span-5 max-h-[calc(100vh-220px)] overflow-y-auto">
            <AiSummarizerPanel
              journalId={id}
              journalTitle={journal?.title || 'ringkasan'}
              compact
            />
          </div>
        )}
      </div>
    </div>
  );
}
