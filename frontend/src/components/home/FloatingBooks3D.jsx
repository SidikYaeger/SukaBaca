import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
import AcademicBook3D from '../common/AcademicBook3D';

const BOOKS = [
  {
    id: 'book-cyan-tl',
    positionClass: '-left-5 top-4 scale-[0.55] sm:left-[3%] sm:top-[10%] sm:scale-[0.82] lg:left-[5%] lg:top-[10%] lg:scale-100',
    baseOpacity: 0.95,
    coverBg: '#0593C6',
    coverBorder: 'rgba(4, 121, 164, 0.45)',
    spineBg: '#0479A4',
    accentColor: '#FFFFFF',
    ruleColor: 'rgba(255, 255, 255, 0.35)',
    ribbonColor: '#D83995',
    resting: { rotateX: 16, rotateY: 24, rotateZ: -8 },
    float: { y: [-8, 8], rotateX: [14, 20], rotateZ: [-10, -5], duration: 7.2, delay: 0 },
    spin: { deltaY: 360, duration: 5 },
    parallaxFactor: 5,
  },
  {
    id: 'book-white-tr',
    positionClass: '-right-5 top-6 scale-[0.55] sm:right-[3%] sm:top-[10%] sm:scale-[0.82] lg:right-[5%] lg:top-[11%] lg:scale-100',
    baseOpacity: 0.95,
    coverBg: '#FFFFFF',
    coverBorder: '#E2E8F0',
    spineBg: '#0593C6',
    accentColor: '#0F172A',
    ruleColor: '#CBD5E1',
    ribbonColor: '#D83995',
    resting: { rotateX: 14, rotateY: -26, rotateZ: 7 },
    float: { y: [8, -8], rotateX: [12, 18], rotateZ: [5, 10], duration: 7.8, delay: 0.4 },
    spin: { deltaY: -360, duration: 5 },
    parallaxFactor: -5.5,
  },
  {
    id: 'book-magenta-ml',
    positionClass: 'hidden sm:block sm:left-[1%] sm:top-[44%] sm:scale-[0.72] lg:left-[2.5%] lg:top-[42%] lg:scale-[0.88]',
    baseOpacity: 0.90,
    coverBg: '#F8FAFC',
    coverBorder: '#CBD5E1',
    spineBg: '#D83995',
    accentColor: '#0F172A',
    ruleColor: '#CBD5E1',
    ribbonColor: '#0593C6',
    resting: { rotateX: 14, rotateY: 28, rotateZ: -5 },
    float: { y: [-7, 7], rotateX: [12, 18], rotateZ: [-8, -2], duration: 8.1, delay: 0.6 },
    spin: { deltaY: 360, duration: 34 },
    parallaxFactor: 4.5,
  },
  {
    id: 'book-sky-mr',
    positionClass: 'hidden sm:block sm:right-[1%] sm:top-[43%] sm:scale-[0.72] lg:right-[2.5%] lg:top-[41%] lg:scale-[0.88]',
    baseOpacity: 0.90,
    coverBg: '#E0F2FE',
    coverBorder: '#BAE6FD',
    spineBg: '#0F172A',
    accentColor: '#0593C6',
    ruleColor: 'rgba(5, 147, 198, 0.3)',
    ribbonColor: null,
    resting: { rotateX: 15, rotateY: -28, rotateZ: 6 },
    float: { y: [7, -7], rotateX: [13, 19], rotateZ: [3, 9], duration: 8.4, delay: 0.3 },
    spin: { deltaY: -360, duration: 32 },
    parallaxFactor: -4.5,
  },
  {
    id: 'book-ink-bl',
    positionClass: 'hidden md:block md:left-[4%] md:bottom-[8%] md:scale-[0.85] lg:left-[7%] lg:bottom-[10%] lg:scale-95',
    baseOpacity: 0.90,
    coverBg: '#0F172A',
    coverBorder: '#1E293B',
    spineBg: '#1E293B',
    accentColor: '#0593C6',
    ruleColor: 'rgba(148, 163, 184, 0.35)',
    ribbonColor: null,
    resting: { rotateX: 18, rotateY: 20, rotateZ: 6 },
    float: { y: [6, -8], rotateX: [15, 21], rotateZ: [3, 8], duration: 8.8, delay: 0.8 },
    spin: { deltaY: 360, duration: 28 },
    parallaxFactor: 4,
  },
  {
    id: 'book-editorial-br',
    positionClass: 'hidden md:block md:right-[4%] md:bottom-[9%] md:scale-[0.85] lg:right-[7%] lg:bottom-[11%] lg:scale-95',
    baseOpacity: 0.90,
    coverBg: '#FFFFFF',
    coverBorder: '#E2E8F0',
    spineBg: '#0F172A',
    accentColor: '#0593C6',
    ruleColor: '#E2E8F0',
    ribbonColor: '#0593C6',
    resting: { rotateX: 15, rotateY: -22, rotateZ: -6 },
    float: { y: [-8, 6], rotateX: [13, 19], rotateZ: [-9, -3], duration: 8.2, delay: 0.2 },
    spin: { deltaY: -360, duration: 29 },
    parallaxFactor: -4.5,
  },
];

function FloatingBookItem({ book, smoothX, smoothY, shouldReduceMotion, heroRef, pathname }) {
  const bookRef = React.useRef(null);
  const [isColliding, setIsColliding] = React.useState(false);

  // Check collision between book and hero section / safe zones
  const checkCollision = React.useCallback(() => {
    if (!bookRef.current) return;
    const bookRect = bookRef.current.getBoundingClientRect();
    if (bookRect.width === 0 || bookRect.height === 0) {
      setIsColliding(false);
      return;
    }

    const overlaps = (rect) =>
      rect.width > 0 &&
      rect.height > 0 &&
      !(
        rect.right < bookRect.left ||
        rect.left > bookRect.right ||
        rect.bottom < bookRect.top ||
        rect.top > bookRect.bottom
      );

    let colliding = false;
    if (heroRef?.current && overlaps(heroRef.current.getBoundingClientRect())) {
      colliding = true;
    } else if (typeof document !== 'undefined') {
      const safeZones = document.querySelectorAll('[data-book-safe-zone]');
      for (const el of safeZones) {
        if (overlaps(el.getBoundingClientRect())) {
          colliding = true;
          break;
        }
      }
    }
    setIsColliding(colliding);
  }, [heroRef]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    // Initial check
    checkCollision();
    // Listen to scroll and resize events
    window.addEventListener('scroll', checkCollision);
    window.addEventListener('resize', checkCollision);
    // Also poll periodically since books float continuously
    const interval = setInterval(checkCollision, 500);
    return () => {
      window.removeEventListener('scroll', checkCollision);
      window.removeEventListener('resize', checkCollision);
      clearInterval(interval);
    };
  }, [checkCollision, pathname]);

  const parallaxRotateY = useTransform(
    smoothX,
    [-1, 1],
    [-book.parallaxFactor, book.parallaxFactor]
  );
  const parallaxRotateX = useTransform(
    smoothY,
    [-1, 1],
    [book.parallaxFactor * 0.7, -book.parallaxFactor * 0.7]
  );

  const floatAnimate = shouldReduceMotion
    ? {
        y: 0,
        rotateX: book.resting.rotateX,
        rotateZ: book.resting.rotateZ,
      }
    : {
        y: book.float.y,
        rotateX: book.float.rotateX,
        rotateZ: book.float.rotateZ,
      };

  const floatTransition = shouldReduceMotion
    ? { duration: 0 }
    : {
        duration: book.float.duration,
        delay: book.float.delay,
        repeat: Infinity,
        repeatType: 'mirror',
        ease: 'easeInOut',
      };

  const spinAnimate = { rotateY: [book.resting.rotateY, book.resting.rotateY + book.spin.deltaY] };

  const spinTransition = shouldReduceMotion
    ? { duration: 0 }
    : {
        duration: book.spin.duration,
        repeat: Infinity,
        ease: 'linear',
      };

  const hasBottomBookStack = ['/upload', '/upload-form', '/history', '/search'].includes(pathname);
  let positionClass = book.positionClass;
  if (hasBottomBookStack && book.id === 'book-ink-bl') {
    positionClass = 'hidden 2xl:block 2xl:left-[7%] 2xl:bottom-[10%] 2xl:scale-95';
  } else if (hasBottomBookStack && book.id === 'book-editorial-br') {
    positionClass = 'hidden 2xl:block 2xl:right-[7%] 2xl:bottom-[11%] 2xl:scale-95';
  }

  return (
    <div
      ref={bookRef}
      className={`absolute ${positionClass}`}
      style={{
        perspective: 1000,
        opacity: isColliding ? 0.2 : book.baseOpacity,
        transition: 'opacity 300ms ease',
      }}
    >
      <motion.div
        style={{
          transformStyle: 'preserve-3d',
          rotateX: shouldReduceMotion ? 0 : parallaxRotateX,
          rotateY: shouldReduceMotion ? 0 : parallaxRotateY,
        }}
      >
        <motion.div
          initial={false}
          animate={floatAnimate}
          transition={floatTransition}
          style={{ transformStyle: 'preserve-3d' }}
        >
          <motion.div
            initial={false}
            animate={spinAnimate}
            transition={spinTransition}
            style={{ transformStyle: 'preserve-3d' }}
          >
            <AcademicBook3D
              coverBg={book.coverBg}
              coverBorder={book.coverBorder}
              spineBg={book.spineBg}
              accentColor={book.accentColor}
              ruleColor={book.ruleColor}
              ribbonColor={book.ribbonColor}
            />
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  );
}

export default function FloatingBooks3D({ heroRef }) {
  const { pathname } = useLocation();
  const shouldReduceMotion = false;
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const smoothX = useSpring(mouseX, { stiffness: 60, damping: 20 });
  const smoothY = useSpring(mouseY, { stiffness: 60, damping: 20 });

  useEffect(() => {
    if (shouldReduceMotion || typeof window === 'undefined') return undefined;
    const supportsHover = window.matchMedia('(hover: hover)').matches;
    if (!supportsHover) return undefined;

    const handlePointerMove = (e) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      mouseX.set(nx);
      mouseY.set(ny);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, [shouldReduceMotion, mouseX, mouseY]);

  return (
    <div
      aria-hidden="true"
      className="fixed top-16 inset-x-0 bottom-0 z-0 pointer-events-none select-none overflow-hidden"
    >
      {BOOKS.map((book) => (
        <FloatingBookItem
          key={book.id}
          book={book}
          smoothX={smoothX}
          smoothY={smoothY}
          shouldReduceMotion={Boolean(shouldReduceMotion)}
          heroRef={heroRef}
          pathname={pathname}
        />
      ))}
    </div>
  );
}
