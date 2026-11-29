import React, { useId, useState } from 'react';
import { ChevronDown, RotateCcw } from 'lucide-react';
import { JOURNAL_CATEGORIES, FILE_FORMATS, RATING_FILTER_OPTIONS } from '../../config/app.config';
import { Card, Input, Select } from '../common/UIPrimitives';

function FilterSection({ title, defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-t border-academic-border pt-4">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full flex items-center justify-between text-left text-xs font-bold text-academic-heading tracking-tight mb-2.5 cursor-pointer group rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
      >
        <span>{title}</span>
        <ChevronDown
          size={14}
          className={`text-academic-muted group-hover:text-academic-heading transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>
      {open && <div>{children}</div>}
    </div>
  );
}

export default function JournalFilterSidebar({
  pubDateRange,
  setPubDateRange,
  customMinYear,
  setCustomMinYear,
  customMaxYear,
  setCustomMaxYear,
  onlyAbstract,
  setOnlyAbstract,
  onlyWithFile,
  setOnlyWithFile,
  selectedCategory,
  setSelectedCategory,
  selectedFormat,
  setSelectedFormat,
  minRating,
  setMinRating,
  yearCounts = {},
  onResetFilters,
}) {
  const instanceId = useId();

  return (
    <aside aria-label="Filter pencarian jurnal">
      <Card className="p-5 space-y-4 text-xs text-academic-body">
        {/* Header & Reset Action */}
        <div className="flex items-center justify-between pb-1">
          <h2 className="text-sm font-bold text-academic-heading tracking-tight">
            Filter Hasil
          </h2>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1 text-academic-primary hover:text-academic-primaryHover cursor-pointer font-semibold text-xs transition-colors duration-150 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
          >
            <RotateCcw size={12} aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        {/* Publication Date Range */}
        <FilterSection title="Tahun Publikasi">
          <div className="space-y-2">
            {[
              { value: '', label: 'Semua tahun' },
              { value: '1', label: '1 tahun terakhir' },
              { value: '5', label: '5 tahun terakhir' },
              { value: '10', label: '10 tahun terakhir' },
              { value: 'custom', label: 'Rentang khusus' },
            ].map((opt) => (
              <label
                key={opt.value || 'all-years'}
                className="flex items-center gap-2.5 cursor-pointer text-xs text-academic-body hover:text-academic-heading select-none"
              >
                <input
                  type="radio"
                  name={`${instanceId}-pub_date`}
                  checked={pubDateRange === opt.value}
                  onChange={() => setPubDateRange(opt.value)}
                  className="accent-academic-primary w-3.5 h-3.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-academic-primary/35"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>

          {pubDateRange === 'custom' && (
            <div className="flex items-center gap-2 pt-3">
              <Input
                type="text"
                size="sm"
                inputMode="numeric"
                aria-label="Tahun mulai"
                placeholder="Dari…"
                value={customMinYear}
                onChange={(e) => setCustomMinYear(e.target.value)}
                className="text-center font-sans"
                maxLength={4}
              />
              <span className="text-academic-dim" aria-hidden="true">—</span>
              <Input
                type="text"
                size="sm"
                inputMode="numeric"
                aria-label="Tahun akhir"
                placeholder="Sampai…"
                value={customMaxYear}
                onChange={(e) => setCustomMaxYear(e.target.value)}
                className="text-center font-sans"
                maxLength={4}
              />
            </div>
          )}
        </FilterSection>

        {/* Text & File Availability */}
        <FilterSection title="Ketersediaan Naskah">
          <div className="space-y-2">
            <label className="flex items-center gap-2.5 cursor-pointer text-xs text-academic-body hover:text-academic-heading select-none">
              <input
                type="checkbox"
                checked={onlyAbstract}
                onChange={(e) => setOnlyAbstract(e.target.checked)}
                className="accent-academic-primary w-3.5 h-3.5 rounded cursor-pointer focus-visible:ring-2 focus-visible:ring-academic-primary/35"
              />
              <span>Abstrak tersedia</span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer text-xs text-academic-body hover:text-academic-heading select-none">
              <input
                type="checkbox"
                checked={onlyWithFile}
                onChange={(e) => setOnlyWithFile(e.target.checked)}
                className="accent-academic-primary w-3.5 h-3.5 rounded cursor-pointer focus-visible:ring-2 focus-visible:ring-academic-primary/35"
              />
              <span>Berkas unduhan tersedia</span>
            </label>
          </div>
        </FilterSection>

        {/* Category Filter */}
        <FilterSection title="Bidang Keilmuan">
          <Select
            aria-label="Pilih bidang keilmuan"
            size="sm"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            <option value="">Semua Kategori</option>
            {JOURNAL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </Select>
        </FilterSection>

        {/* Format Filter */}
        <FilterSection title="Format Berkas">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-academic-subtle border border-academic-border">
            {FILE_FORMATS.map((fmt) => {
              const active = (fmt === 'ALL' && !selectedFormat) || selectedFormat === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setSelectedFormat(fmt === 'ALL' ? '' : fmt)}
                  aria-pressed={active}
                  className={`py-1.5 text-xs font-semibold rounded-md transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35 ${
                    active
                      ? 'bg-academic-elevated text-academic-heading shadow-soft-xs'
                      : 'text-academic-muted hover:text-academic-heading'
                  }`}
                >
                  {fmt === 'ALL' ? 'Semua' : fmt}
                </button>
              );
            })}
          </div>
        </FilterSection>

        {/* Minimum Rating Filter */}
        {setMinRating && (
          <FilterSection title="Rating Minimum">
            <div className="space-y-2">
              {RATING_FILTER_OPTIONS.map((opt) => (
                <label
                  key={opt.value || 'all'}
                  className="flex items-center gap-2.5 cursor-pointer text-xs text-academic-body hover:text-academic-heading select-none"
                >
                  <input
                    type="radio"
                    name={`${instanceId}-min_rating`}
                    checked={String(minRating || '') === opt.value}
                    onChange={() => setMinRating(opt.value)}
                    className="accent-academic-primary w-3.5 h-3.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-academic-primary/35"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </FilterSection>
        )}

        {/* Results By Year Counts */}
        {Object.keys(yearCounts).length > 0 && (
          <FilterSection title="Statistik Publikasi" defaultOpen={false}>
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {Object.entries(yearCounts).map(([yr, count]) => (
                <div key={yr} className="flex items-center justify-between text-xs py-0.5">
                  <span className="font-sans text-academic-muted">{yr}</span>
                  <span className="font-sans font-semibold text-academic-heading bg-academic-subtle px-2 py-0.5 rounded-md">
                    {count}
                  </span>
                </div>
              ))}
            </div>
          </FilterSection>
        )}
      </Card>
    </aside>
  );
}
