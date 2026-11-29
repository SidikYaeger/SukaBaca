import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useReducedMotion } from 'motion/react';
import { Search as SearchIcon } from 'lucide-react';
import { ACADEMIC_TOPICS, JOURNAL_CATEGORIES } from '../config/app.config';
import { Button, Input } from '../components/common/UIPrimitives';
import FloatingBooks3D from '../components/home/FloatingBooks3D';

export default function HomePage() {
  const [searchKeyword, setSearchKeyword] = useState('');
  const navigate = useNavigate();

  const motionReduced = useReducedMotion();
  const [mediaReducedMotion, setMediaReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const prefersReducedMotion = Boolean(motionReduced || mediaReducedMotion);

  const [topicIndex, setTopicIndex] = useState(0);
  const [displayedText, setDisplayedText] = useState(ACADEMIC_TOPICS[0]);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (e) => setMediaReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  // Typing animation for hero headline (disabled when prefers-reduced-motion: reduce)
  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplayedText(ACADEMIC_TOPICS[0]);
      return undefined;
    }

    const currentTopic = ACADEMIC_TOPICS[topicIndex];
    const typingSpeed = isDeleting ? 45 : 90;

    if (!isDeleting && displayedText === currentTopic) {
      const timeout = setTimeout(() => setIsDeleting(true), 1600);
      return () => clearTimeout(timeout);
    }
    if (isDeleting && displayedText === '') {
      setIsDeleting(false);
      setTopicIndex((prev) => (prev + 1) % ACADEMIC_TOPICS.length);
      return undefined;
    }

    const timer = setTimeout(() => {
      setDisplayedText((prev) =>
        isDeleting
          ? currentTopic.substring(0, prev.length - 1)
          : currentTopic.substring(0, prev.length + 1)
      );
    }, typingSpeed);

    return () => clearTimeout(timer);
  }, [displayedText, isDeleting, topicIndex, prefersReducedMotion]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchKeyword.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  const handleCategoryClick = (category) => {
    navigate(`/search?category=${encodeURIComponent(category)}`);
  };

  const displayedTopic = prefersReducedMotion
    ? ACADEMIC_TOPICS[0]
    : displayedText || '\u00A0';

  const heroRef = React.useRef(null);

  return (
    <div className="relative flex-1 flex flex-col items-center justify-center overflow-x-clip px-4 sm:px-8 py-16 sm:py-24 w-full">
      <FloatingBooks3D heroRef={heroRef} />

      {/* Centered Editorial Hero & Search */}
      <section ref={heroRef} className="relative z-10 text-center max-w-3xl mx-auto w-full space-y-8">
        <div className="reveal-item reveal-delay-1 space-y-4">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-academic-heading tracking-tight leading-[1.15] max-w-[68ch] mx-auto text-balance">
            Jelajahi <span className="text-academic-primary"><span>{displayedTopic}</span>{!prefersReducedMotion && (
              <span className="typing-cursor" aria-hidden="true" />
            )}.</span>
          </h1>

          <p className="text-sm sm:text-lg text-academic-muted leading-relaxed max-w-2xl mx-auto text-pretty">
            Akses repositori publikasi ilmiah, baca naskah lengkap, dan hasilkan ringkasan terstruktur berbasis AI.
          </p>
        </div>

        {/* Unified Search Bar */}
        <form
          role="search"
          aria-label="Pencarian jurnal"
          onSubmit={handleSearchSubmit}
          className="reveal-item reveal-delay-2 pt-1 max-w-2xl mx-auto"
        >
          <div className="flex items-center bg-academic-elevated border border-academic-borderStrong rounded-2xl shadow-soft-card p-1.5 pl-4 transition-[border-color,box-shadow] duration-150 focus-within:border-academic-primary focus-within:ring-2 focus-within:ring-academic-primary/20">
            <SearchIcon size={18} className="text-academic-dim shrink-0 mr-2" aria-hidden="true" />
            <Input
              type="text"
              variant="bare"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder="Cari judul jurnal, topik riset, atau nama penulis…"
              aria-label="Cari judul jurnal, topik riset, atau nama penulis"
              className="flex-1 min-w-0 py-2"
            />
            <Button type="submit" variant="primary" size="md" className="ml-2 shrink-0">
              Cari
            </Button>
          </div>
        </form>

        {/* Topic Category Pills */}
        <div className="reveal-item reveal-delay-3 pt-2 space-y-3">
          <p className="text-xs font-semibold text-academic-muted">Topik Riset Populer</p>
          <div className="flex flex-wrap justify-center gap-2">
            {JOURNAL_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => handleCategoryClick(category)}
                className="text-xs px-3.5 py-1.5 rounded-lg border border-academic-border bg-academic-elevated text-academic-body hover:border-academic-primary/40 hover:bg-academic-primarySoft/40 hover:text-academic-primaryHover font-medium shadow-soft-xs transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
