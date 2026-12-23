import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search as SearchIcon,
  X,
  Bookmark,
  RotateCcw,
  AlertCircle,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Upload,
} from 'lucide-react';
import JournalCard from '../components/journal/JournalCard';
import JournalFilterSidebar from '../components/journal/JournalFilterSidebar';
import ScatteredBooksStack3D from '../components/upload/ScatteredBooksStack3D';
import { Button, Card, Input, Select, Skeleton } from '../components/common/UIPrimitives';
import { journalService, canManageJournal } from '../services/journal.service';
import { SORT_OPTIONS } from '../config/app.config';
import { useAuth } from '../context/AuthContext';
import { cardRevealClass } from '../hooks/useStaggeredReveal';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';

const ITEMS_PER_PAGE = 20;
const DEFAULT_SORT = 'views_desc';

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentYear = new Date().getFullYear();

  // Derive filter, sort, and pagination state directly from URL query parameters
  const activeQuery = searchParams.get('q') || '';
  const selectedCategory = searchParams.get('category') || '';
  const pubDateRange = searchParams.get('date') || '';
  const customMinYear = searchParams.get('yearFrom') || '';
  const customMaxYear = searchParams.get('yearTo') || '';
  const onlyAbstract = searchParams.get('abs') === '1';
  const onlyWithFile = searchParams.get('file') === '1';
  const selectedFormat = searchParams.get('format') || '';
  const minRating = searchParams.get('rating') || '';
  const sortOption = searchParams.get('sort') || DEFAULT_SORT;
  const savedOnly = searchParams.get('saved') === '1';
  const parsedPage = Number(searchParams.get('page'));
  const currentPage = Number.isFinite(parsedPage) && parsedPage >= 1 ? Math.floor(parsedPage) : 1;

  const [searchQuery, setSearchQuery] = useState(activeQuery);
  const [journals, setJournals] = useState([]);
  const [yearCounts, setYearCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchError, setSearchError] = useState('');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const { isMounted: isFilterDrawerMounted, isExiting: isFilterDrawerExiting } =
    useAnimatedPresence(mobileFilterOpen, 190);

  const navigate = useNavigate();
  const { isAuthenticated, user, profile } = useAuth();

  // Keep controlled search input synced on browser Back/Forward
  useEffect(() => {
    setSearchQuery(activeQuery);
  }, [activeQuery]);

  const updateUrlParams = useCallback(
    (updates, { resetPage = true } = {}) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);

        Object.entries(updates).forEach(([key, value]) => {
          const isEmpty =
            value === '' ||
            value === null ||
            value === undefined ||
            value === false ||
            (key === 'sort' && value === DEFAULT_SORT) ||
            (key === 'format' && value === 'ALL') ||
            (key === 'rating' && String(value) === '0') ||
            (key === 'page' && Number(value) <= 1);

          if (isEmpty) {
            next.delete(key);
          } else {
            next.set(key, value === true ? '1' : String(value));
          }
        });

        if (resetPage && !Object.prototype.hasOwnProperty.call(updates, 'page')) {
          next.delete('page');
        }

        return next;
      });
    },
    [setSearchParams]
  );

  const handleResetFilters = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams();
      const q = prev.get('q');
      if (q) next.set('q', q);
      return next;
    });
  };

  const hasActiveFilters = Boolean(
    activeQuery ||
      selectedCategory ||
      pubDateRange ||
      customMinYear ||
      customMaxYear ||
      onlyAbstract ||
      onlyWithFile ||
      selectedFormat ||
      minRating ||
      savedOnly
  );

  const executeSearch = useCallback(async () => {
    setLoading(true);
    setSearchError('');
    try {
      const [sortBy, sortDir] = sortOption.split('_');
      let minYear = null;
      let maxYear = null;

      if (pubDateRange === '1') {
        minYear = currentYear - 1;
        maxYear = currentYear;
      } else if (pubDateRange === '5') {
        minYear = currentYear - 5;
        maxYear = currentYear;
      } else if (pubDateRange === '10') {
        minYear = currentYear - 10;
        maxYear = currentYear;
      } else if (pubDateRange === 'custom') {
        if (/^\d{4}$/.test(customMinYear.trim())) minYear = Number(customMinYear.trim());
        if (/^\d{4}$/.test(customMaxYear.trim())) maxYear = Number(customMaxYear.trim());
      }

      const criteria = {
        keyword: activeQuery.trim() || null,
        category: selectedCategory || null,
        formatFile: selectedFormat || null,
        minYear,
        maxYear,
        hasAbstract: onlyAbstract || null,
        hasFile: onlyWithFile || null,
        minRating: minRating ? Number(minRating) : null,
        sortBy: sortBy || 'views',
        sortOrder: (sortDir || 'desc').toUpperCase(),
      };

      const result = await journalService.smartSearch(criteria);
      let list = result.journals;

      if (savedOnly && isAuthenticated) {
        list = list.filter((j) => j.isSaved);
      }

      setJournals(list);
      setYearCounts(result.yearCounts || {});
    } catch (err) {
      setSearchError(err.message || 'Gagal memuat hasil pencarian jurnal.');
      setJournals([]);
    } finally {
      setLoading(false);
    }
  }, [
    activeQuery,
    sortOption,
    pubDateRange,
    customMinYear,
    customMaxYear,
    selectedCategory,
    selectedFormat,
    minRating,
    onlyAbstract,
    onlyWithFile,
    savedOnly,
    isAuthenticated,
    currentYear,
  ]);

  useEffect(() => {
    executeSearch();
  }, [executeSearch]);

  useEffect(() => {
    if (!mobileFilterOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileFilterOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileFilterOpen]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    updateUrlParams({ q: searchQuery.trim() });
  };

  const handleClearQuery = () => {
    setSearchQuery('');
    updateUrlParams({ q: '' });
  };

  const handleToggleBookmark = async (id) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    try {
      const target = journals.find((j) => j.id === id);
      await journalService.toggleBookmark(id, Boolean(target?.isSaved));
      setJournals((prev) =>
        prev.map((j) => (j.id === id ? { ...j, isSaved: !j.isSaved } : j))
      );
    } catch {
      // Ignore
    }
  };

  const handleDownloadFile = async (id, fileName) => {
    try {
      await journalService.downloadJournal(id, fileName);
    } catch {
      // Ignore
    }
  };

  const handleDeleteJournal = async (journal) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus jurnal "${journal.title}"?`)) {
      return;
    }
    try {
      await journalService.deleteJournal(journal.id);
      setJournals((prev) => prev.filter((j) => j.id !== journal.id));
    } catch (err) {
      setSearchError(err.message || 'Gagal menghapus jurnal.');
    }
  };

  const totalPages = Math.max(1, Math.ceil(journals.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedJournals = journals.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const goToPage = (page) => {
    updateUrlParams({ page }, { resetPage: false });
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  const getPageNumbers = () => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const pages = [1];
    if (safePage > 3) pages.push('...');
    for (let i = Math.max(2, safePage - 1); i <= Math.min(totalPages - 1, safePage + 1); i++) pages.push(i);
    if (safePage < totalPages - 2) pages.push('...');
    pages.push(totalPages);
    return pages;
  };

  const closingAttr = isFilterDrawerExiting ? { 'data-closing': '' } : {};

  return (
    <div className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full flex flex-col gap-6">
      {/* Top Search Controls Bar */}
      <Card className="p-3.5 sm:p-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <form
            role="search"
            aria-label="Pencarian jurnal"
            onSubmit={handleSearchSubmit}
            className="w-full flex-1"
          >
            <div className="flex items-center bg-academic-elevated border border-academic-borderStrong rounded-xl p-1 pl-3.5 transition-[border-color,box-shadow] duration-150 focus-within:border-academic-primary focus-within:ring-2 focus-within:ring-academic-primary/20">
              <SearchIcon size={17} className="text-academic-dim shrink-0 mr-2" aria-hidden="true" />
              <Input
                type="text"
                variant="bare"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Cari judul jurnal, topik riset, atau nama penulis"
                placeholder="Cari judul jurnal, topik riset, atau nama penulis…"
                className="flex-1 min-w-0"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={handleClearQuery}
                  className="p-1.5 text-academic-dim hover:text-academic-heading transition-colors duration-150 cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
                  title="Hapus kata kunci"
                  aria-label="Hapus kata kunci"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
              <Button type="submit" variant="primary" size="sm" className="ml-1.5 shrink-0">
                Cari
              </Button>
            </div>
          </form>

          <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              icon={SlidersHorizontal}
              onClick={() => setMobileFilterOpen(true)}
              aria-expanded={mobileFilterOpen}
              className="lg:hidden h-[42px]"
            >
              Filter
            </Button>

            <div className="flex items-center gap-2 bg-academic-elevated border border-academic-borderStrong rounded-xl px-3 h-[42px] flex-1 sm:flex-initial">
              <label
                htmlFor="search-sort-select"
                className="text-academic-muted text-xs font-medium whitespace-nowrap select-none"
              >
                Urutkan:
              </label>
              <Select
                id="search-sort-select"
                variant="bare"
                value={sortOption}
                onChange={(e) => updateUrlParams({ sort: e.target.value })}
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>
      </Card>

      {/* Mobile Filter Slide-Over Drawer (< lg) */}
      {isFilterDrawerMounted && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Filter pencarian jurnal"
        >
          <div
            className="drawer-backdrop fixed inset-0 bg-academic-heading/40 backdrop-blur-[2px]"
            {...closingAttr}
            onClick={() => setMobileFilterOpen(false)}
          />
          <div
            className="drawer-panel relative w-80 max-w-[88vw] bg-academic-canvas h-full z-10 p-4 overflow-y-auto overscroll-contain shadow-soft-modal border-r border-academic-border space-y-3"
            {...closingAttr}
          >
            <div className="flex items-center justify-between pb-2 border-b border-academic-border">
              <span className="text-sm font-bold text-academic-heading">Filter Pencarian</span>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="p-1.5 rounded-lg border border-academic-border bg-academic-elevated text-academic-muted hover:text-academic-heading cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
                aria-label="Tutup filter"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <JournalFilterSidebar
              pubDateRange={pubDateRange}
              setPubDateRange={(val) =>
                updateUrlParams({
                  date: val,
                  yearFrom: val === 'custom' ? customMinYear : '',
                  yearTo: val === 'custom' ? customMaxYear : '',
                })
              }
              customMinYear={customMinYear}
              setCustomMinYear={(val) => updateUrlParams({ yearFrom: val })}
              customMaxYear={customMaxYear}
              setCustomMaxYear={(val) => updateUrlParams({ yearTo: val })}
              onlyAbstract={onlyAbstract}
              setOnlyAbstract={(val) => updateUrlParams({ abs: val })}
              onlyWithFile={onlyWithFile}
              setOnlyWithFile={(val) => updateUrlParams({ file: val })}
              selectedCategory={selectedCategory}
              setSelectedCategory={(val) => updateUrlParams({ category: val })}
              selectedFormat={selectedFormat}
              setSelectedFormat={(val) => updateUrlParams({ format: val })}
              minRating={minRating}
              setMinRating={(val) => updateUrlParams({ rating: val })}
              yearCounts={yearCounts}
              onResetFilters={handleResetFilters}
            />
          </div>
        </div>
      )}

      {/* Search Results & Filter Layout */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (3 cols): Desktop Filter Sidebar */}
        <div className="hidden lg:block lg:col-span-3">
          <JournalFilterSidebar
            pubDateRange={pubDateRange}
            setPubDateRange={(val) =>
              updateUrlParams({
                date: val,
                yearFrom: val === 'custom' ? customMinYear : '',
                yearTo: val === 'custom' ? customMaxYear : '',
              })
            }
            customMinYear={customMinYear}
            setCustomMinYear={(val) => updateUrlParams({ yearFrom: val })}
            customMaxYear={customMaxYear}
            setCustomMaxYear={(val) => updateUrlParams({ yearTo: val })}
            onlyAbstract={onlyAbstract}
            setOnlyAbstract={(val) => updateUrlParams({ abs: val })}
            onlyWithFile={onlyWithFile}
            setOnlyWithFile={(val) => updateUrlParams({ file: val })}
            selectedCategory={selectedCategory}
            setSelectedCategory={(val) => updateUrlParams({ category: val })}
            selectedFormat={selectedFormat}
            setSelectedFormat={(val) => updateUrlParams({ format: val })}
            minRating={minRating}
            setMinRating={(val) => updateUrlParams({ rating: val })}
            yearCounts={yearCounts}
            onResetFilters={handleResetFilters}
          />
        </div>

        {/* Right Column (9 cols): Result Cards */}
        <div className="lg:col-span-9 space-y-4">
          {/* Results count banner */}
          <Card className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-academic-muted">
              Menampilkan{' '}
              <strong className="text-academic-heading font-sans">
                {journals.length > 0
                  ? `${startIndex + 1}–${Math.min(startIndex + ITEMS_PER_PAGE, journals.length)} dari ${journals.length}`
                  : 0}
              </strong>{' '}
              publikasi
            </span>

            {isAuthenticated && (
              <button
                type="button"
                onClick={() => updateUrlParams({ saved: !savedOnly })}
                aria-pressed={savedOnly}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35 ${
                  savedOnly
                    ? 'bg-academic-primarySoft text-academic-primaryHover border-academic-primaryTintBorder'
                    : 'bg-academic-elevated text-academic-muted border-academic-border hover:border-academic-borderStrong hover:text-academic-heading'
                }`}
              >
                <Bookmark size={12} aria-hidden="true" />
                <span>Hanya Tersimpan</span>
              </button>
            )}
          </Card>

          {/* Error Message */}
          {searchError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2.5"
            >
              <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
              <span>{searchError}</span>
            </div>
          )}

          {/* Loading State */}
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <Card key={n} className="p-6 space-y-3">
                  <div className="flex gap-2">
                    <Skeleton className="w-20 h-5" />
                    <Skeleton className="w-14 h-5" />
                  </div>
                  <Skeleton className="w-3/4 h-6" />
                  <Skeleton className="w-full h-12" />
                  <div className="pt-3 border-t border-academic-border flex justify-between">
                    <Skeleton className="w-36 h-4" />
                    <Skeleton className="w-24 h-4" />
                  </div>
                </Card>
              ))}
            </div>
          ) : journals.length === 0 ? (
            <Card className="p-10 sm:p-14 text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-xl bg-academic-subtle text-academic-muted flex items-center justify-center">
                <SearchIcon size={22} aria-hidden="true" />
              </div>

              <h2 className="text-lg sm:text-xl font-bold text-academic-heading tracking-tight text-balance">
                {activeQuery ? (
                  <>
                    Tidak ditemukan jurnal untuk{' '}
                    <span className="text-academic-primary">{`“${activeQuery}”`}</span>
                  </>
                ) : hasActiveFilters ? (
                  <>
                    Tidak ditemukan jurnal untuk{' '}
                    <span className="font-semibold text-academic-heading">kriteria ini</span>
                  </>
                ) : (
                  'Repositori jurnal masih kosong'
                )}
              </h2>

              <p className="text-xs sm:text-sm text-academic-muted max-w-md mx-auto leading-relaxed">
                {hasActiveFilters
                  ? 'Coba gunakan kata kunci lain atau atur ulang filter untuk menampilkan seluruh publikasi di repositori.'
                  : 'Belum ada naskah ilmiah yang diterbitkan. Unggah jurnal pertama Anda untuk mulai membangun repositori riset.'}
              </p>

              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                {hasActiveFilters ? (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={RotateCcw}
                    onClick={() => setSearchParams({})}
                  >
                    Reset Semua Filter
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={Upload}
                    onClick={() => navigate(isAuthenticated ? '/upload-form' : '/register')}
                  >
                    {isAuthenticated ? 'Unggah Jurnal Baru' : 'Daftar untuk Mengunggah'}
                  </Button>
                )}
                <Button variant="secondary" size="sm" onClick={() => navigate('/home')}>
                  Kembali ke Beranda
                </Button>
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {paginatedJournals.map((journal, idx) => (
                <div key={journal.id} className={cardRevealClass(idx)}>
                  <JournalCard
                    journal={journal}
                    onToggleBookmark={handleToggleBookmark}
                    onDownload={handleDownloadFile}
                    onDelete={
                      canManageJournal(journal, { isAuthenticated, user, profile })
                        ? handleDeleteJournal
                        : null
                    }
                  />
                </div>
              ))}

              {totalPages > 1 && (
                <nav
                  aria-label="Navigasi Halaman"
                  className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-academic-border"
                >
                  <span className="text-xs text-academic-muted font-sans">
                    Halaman <strong className="text-academic-heading">{safePage}</strong> / {totalPages}
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={ChevronLeft}
                      disabled={safePage === 1}
                      onClick={() => goToPage(safePage - 1)}
                    >
                      Sebelumnya
                    </Button>

                    {getPageNumbers().map((item, idx) =>
                      item === '...' ? (
                        <span
                          key={`ellipsis-${idx}`}
                          className="px-2 py-1 text-xs font-sans text-academic-muted"
                        >
                          …
                        </span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          onClick={() => goToPage(item)}
                          aria-current={item === safePage ? 'page' : undefined}
                          className={`px-3 py-1.5 rounded-lg text-xs font-sans font-semibold border transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35 ${
                            item === safePage
                              ? 'bg-academic-primary text-white border-academic-primary'
                              : 'bg-academic-elevated text-academic-body border-academic-border hover:border-academic-borderStrong'
                          }`}
                        >
                          {item}
                        </button>
                      )
                    )}

                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={safePage === totalPages}
                      onClick={() => goToPage(safePage + 1)}
                    >
                      <span>Berikutnya</span>
                      <ChevronRight size={14} aria-hidden="true" />
                    </Button>
                  </div>
                </nav>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="mt-auto pt-4">
        <ScatteredBooksStack3D />
      </div>
    </div>
  );
}
