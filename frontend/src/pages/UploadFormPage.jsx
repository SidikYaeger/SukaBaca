import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload, CheckCircle2, AlertCircle } from 'lucide-react';
import { journalService } from '../services/journal.service';
import { JOURNAL_CATEGORIES } from '../config/app.config';
import { useAuth } from '../context/AuthContext';
import { Button, Card, Input, Select, Textarea } from '../components/common/UIPrimitives';
import ScatteredBooksStack3D from '../components/upload/ScatteredBooksStack3D';

export default function UploadFormPage() {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [category, setCategory] = useState(JOURNAL_CATEGORIES[0]);
  const [formatFile, setFormatFile] = useState('PDF');
  const [content, setContent] = useState('');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [success, setSuccess] = useState(false);

  const navigate = useNavigate();
  const { user } = useAuth();

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      setFile(selected);
      const ext = selected.name.split('.').pop().toUpperCase();
      if (ext === 'DOCX' || ext === 'PDF') {
        setFormatFile(ext);
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!title.trim()) {
      setErrorMsg('Judul jurnal wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      const result = await journalService.uploadJournal({
        title: title.trim(),
        author: author.trim() || user || 'Anonim',
        year: year.trim(),
        category,
        formatFile,
        content: content.trim(),
        file,
      });

      setSuccess(true);
      setTimeout(() => {
        navigate(`/article/${result.id}`);
      }, 1500);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal mengunggah jurnal.');
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <Button variant="secondary" size="sm" icon={ArrowLeft} onClick={() => navigate('/upload')}>
          Kembali ke Dashboard
        </Button>
        <span className="text-xs text-academic-muted">Entri Metadata</span>
      </div>

      <Card variant="elevated" className="p-6 sm:p-10 space-y-6">
        <div className="space-y-1 pb-4 border-b border-academic-border">
          <h1 className="text-xl sm:text-2xl font-extrabold text-academic-heading tracking-tight">
            Unggah Naskah Jurnal Ilmiah
          </h1>
          <p className="text-xs sm:text-sm text-academic-muted">
            Lengkapi informasi bibliografi naskah Anda agar dapat diindeks dan dianalisis oleh SukaBaca.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2"
          >
            <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {success && (
          <div
            aria-live="polite"
            className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2"
          >
            <CheckCircle2 size={15} className="shrink-0" aria-hidden="true" />
            <span>Jurnal berhasil diunggah! Mengarahkan ke halaman detail…</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="upload-title" className="block text-xs font-semibold text-academic-heading">
              Judul Lengkap Publikasi *
            </label>
            <Input
              id="upload-title"
              name="title"
              type="text"
              autoComplete="off"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Implementasi Artificial Intelligence dalam Sistem Klasifikasi Jurnal…"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="upload-author" className="block text-xs font-semibold text-academic-heading">
                Nama Penulis / Afiliasi
              </label>
              <Input
                id="upload-author"
                name="author"
                type="text"
                autoComplete="off"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder={user || 'Nama peneliti utama…'}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="upload-year" className="block text-xs font-semibold text-academic-heading">
                Tahun Terbit
              </label>
              <Input
                id="upload-year"
                name="year"
                type="number"
                inputMode="numeric"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="2026"
                className="font-sans"
                maxLength={4}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="upload-category" className="block text-xs font-semibold text-academic-heading">
                Bidang Keilmuan
              </label>
              <Select
                id="upload-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {JOURNAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="upload-format" className="block text-xs font-semibold text-academic-heading">
                Format Berkas
              </label>
              <Select
                id="upload-format"
                value={formatFile}
                onChange={(e) => setFormatFile(e.target.value)}
              >
                <option value="PDF">Dokumen PDF (.pdf)</option>
                <option value="DOCX">Microsoft Word (.docx)</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-academic-heading">
              Berkas Naskah (PDF atau DOCX)
            </span>
            <div className="p-6 rounded-xl border-2 border-dashed border-academic-borderStrong text-center bg-academic-canvas hover:border-academic-primary hover:bg-academic-primarySoft/20 focus-within:border-academic-primary focus-within:ring-2 focus-within:ring-academic-primary/35 transition-colors duration-150">
              <input
                type="file"
                id="journalFile"
                accept=".pdf,.docx"
                onChange={handleFileChange}
                className="sr-only"
              />
              <label htmlFor="journalFile" className="cursor-pointer space-y-2 block">
                <div className="w-10 h-10 rounded-lg bg-academic-elevated border border-academic-border shadow-soft-xs flex items-center justify-center mx-auto text-academic-primary">
                  <Upload size={20} aria-hidden="true" />
                </div>
                <div className="text-xs sm:text-sm font-semibold text-academic-heading">
                  {file ? file.name : 'Klik untuk memilih naskah atau seret berkas ke sini'}
                </div>
                <div className="text-[11px] text-academic-muted">
                  Maksimum 25 MB (format PDF &amp; DOCX)
                </div>
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="upload-content" className="block text-xs font-semibold text-academic-heading">
              Abstrak / Teks Utama Naskah (Opsional)
            </label>
            <Textarea
              id="upload-content"
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tempel abstrak atau teks naskah publikasi di sini untuk ekstraksi kata kunci dan ringkasan AI…"
              className="resize-none"
            />
          </div>

          <div className="pt-2 flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={loading}
              disabled={success}
            >
              {loading ? 'Mengunggah & Memproses…' : 'Terbitkan Naskah'}
            </Button>
          </div>
        </form>
      </Card>

      <div className="mt-auto pt-4">
        <ScatteredBooksStack3D />
      </div>
    </div>
  );
}
