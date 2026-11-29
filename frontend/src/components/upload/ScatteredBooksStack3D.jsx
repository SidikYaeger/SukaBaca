import React from 'react';
import { motion } from 'motion/react';
import AcademicBook3D from '../common/AcademicBook3D';

const SCATTERED_STACK_BOOKS = [
  // Far-left stack (3 books)
  {
    id: 'left-stack-base',
    positionClass: 'left-[2%] sm:left-[3%] bottom-2 z-10',
    transform: { rotateX: 55, rotateY: 12, rotateZ: -20 },
    coverBg: '#0F172A',
    coverBorder: '#1E293B',
    spineBg: '#1E293B',
    accentColor: '#0593C6',
    ruleColor: 'rgba(148, 163, 184, 0.35)',
    ribbonColor: null,
  },
  {
    id: 'left-stack-mid',
    positionClass: 'left-[4%] sm:left-[5%] bottom-6 z-20',
    transform: { rotateX: 50, rotateY: 16, rotateZ: -8 },
    coverBg: '#FFFFFF',
    coverBorder: '#E2E8F0',
    spineBg: '#0593C6',
    accentColor: '#0F172A',
    ruleColor: '#CBD5E1',
    ribbonColor: '#D83995',
  },
  {
    id: 'left-stack-top',
    positionClass: 'hidden sm:block sm:left-[7%] bottom-10 z-30',
    transform: { rotateX: 46, rotateY: 18, rotateZ: 7 },
    coverBg: '#E0F2FE',
    coverBorder: '#BAE6FD',
    spineBg: '#0479A4',
    accentColor: '#0F172A',
    ruleColor: 'rgba(5, 147, 198, 0.3)',
    ribbonColor: null,
  },
  {
    id: 'left-companion',
    positionClass: 'hidden lg:block lg:left-[18%] bottom-3 z-10',
    transform: { rotateX: 54, rotateY: -10, rotateZ: 22 },
    coverBg: '#F8FAFC',
    coverBorder: '#CBD5E1',
    spineBg: '#D83995',
    accentColor: '#0F172A',
    ruleColor: '#CBD5E1',
    ribbonColor: '#0593C6',
  },

  // Center-left stack (3 books)
  {
    id: 'center-left-base',
    positionClass: 'left-[28%] sm:left-[29%] bottom-2 z-10',
    transform: { rotateX: 53, rotateY: 10, rotateZ: -14 },
    coverBg: '#FFFFFF',
    coverBorder: '#E2E8F0',
    spineBg: '#0F172A',
    accentColor: '#0593C6',
    ruleColor: '#E2E8F0',
    ribbonColor: null,
  },
  {
    id: 'center-left-top',
    positionClass: 'hidden md:block md:left-[32%] bottom-7 z-20',
    transform: { rotateX: 48, rotateY: 15, rotateZ: 10 },
    coverBg: '#0593C6',
    coverBorder: 'rgba(4, 121, 164, 0.45)',
    spineBg: '#0479A4',
    accentColor: '#FFFFFF',
    ruleColor: 'rgba(255, 255, 255, 0.35)',
    ribbonColor: '#D83995',
  },

  // Center-right scattered books (2 books)
  {
    id: 'center-right-sky',
    positionClass: 'left-[50%] sm:left-[48%] bottom-3 z-10',
    transform: { rotateX: 52, rotateY: -16, rotateZ: 25 },
    coverBg: '#E0F2FE',
    coverBorder: '#BAE6FD',
    spineBg: '#0F172A',
    accentColor: '#0593C6',
    ruleColor: 'rgba(5, 147, 198, 0.3)',
    ribbonColor: '#D83995',
  },
  {
    id: 'center-right-ink',
    positionClass: 'hidden md:block md:left-[61%] bottom-4 z-20',
    transform: { rotateX: 54, rotateY: -12, rotateZ: -18 },
    coverBg: '#0F172A',
    coverBorder: '#1E293B',
    spineBg: '#1E293B',
    accentColor: '#FFFFFF',
    ruleColor: 'rgba(148, 163, 184, 0.35)',
    ribbonColor: null,
  },

  // Right cluster & stack (4 books)
  {
    id: 'right-companion',
    positionClass: 'hidden lg:block lg:right-[21%] bottom-2 z-10',
    transform: { rotateX: 55, rotateY: 14, rotateZ: 16 },
    coverBg: '#FFFFFF',
    coverBorder: '#E2E8F0',
    spineBg: '#D83995',
    accentColor: '#0F172A',
    ruleColor: '#CBD5E1',
    ribbonColor: '#0593C6',
  },
  {
    id: 'right-stack-base',
    positionClass: 'right-[4%] sm:right-[6%] bottom-2 z-10',
    transform: { rotateX: 55, rotateY: -12, rotateZ: -20 },
    coverBg: '#0593C6',
    coverBorder: 'rgba(4, 121, 164, 0.45)',
    spineBg: '#0479A4',
    accentColor: '#FFFFFF',
    ruleColor: 'rgba(255, 255, 255, 0.35)',
    ribbonColor: null,
  },
  {
    id: 'right-stack-mid',
    positionClass: 'right-[6%] sm:right-[8%] bottom-6 z-20',
    transform: { rotateX: 50, rotateY: -16, rotateZ: 8 },
    coverBg: '#FFFFFF',
    coverBorder: '#E2E8F0',
    spineBg: '#0F172A',
    accentColor: '#0593C6',
    ruleColor: '#CBD5E1',
    ribbonColor: '#D83995',
  },
  {
    id: 'right-stack-top',
    positionClass: 'hidden sm:block sm:right-[9%] bottom-10 z-30',
    transform: { rotateX: 46, rotateY: -20, rotateZ: -6 },
    coverBg: '#F8FAFC',
    coverBorder: '#CBD5E1',
    spineBg: '#0593C6',
    accentColor: '#0F172A',
    ruleColor: '#CBD5E1',
    ribbonColor: '#0593C6',
  },

  { id: 'extra-1', positionClass: 'left-[2%] bottom-2 z-5', transform: { rotateX: 55, rotateY: 10, rotateZ: -10 }, coverBg: '#0F172A', coverBorder: '#1E293B', spineBg: '#1E293B', accentColor: '#0593C6', ruleColor: 'rgba(148, 163, 184, 0.35)', ribbonColor: null },
  { id: 'extra-2', positionClass: 'right-[2%] bottom-2 z-5', transform: { rotateX: 55, rotateY: -10, rotateZ: 10 }, coverBg: '#FFFFFF', coverBorder: '#E2E8F0', spineBg: '#0593C6', accentColor: '#0F172A', ruleColor: '#CBD5E1', ribbonColor: '#D83995' },
];

/**
 * Static decorative stack of scattered 3D academic books filling the bottom of /upload.
 * Rendered with Motion at fixed resting angles (no continuous movement).
 */
export default function ScatteredBooksStack3D() {
  return (
    <div
      aria-hidden="true"
      className="relative w-full h-40 sm:h-44 pointer-events-none select-none overflow-hidden pt-2"
    >
      <div className="relative w-full h-full scale-[0.82] sm:scale-100 origin-bottom">
        {SCATTERED_STACK_BOOKS.map((book) => (
          <div
            key={book.id}
            className={`absolute ${book.positionClass}`}
            style={{ perspective: 1000 }}
          >
            <motion.div
              initial={false}
              animate={{
                rotateX: book.transform.rotateX,
                rotateY: book.transform.rotateY,
                rotateZ: book.transform.rotateZ,
              }}
              transition={{ duration: 0 }}
              style={{ transformStyle: 'preserve-3d' }}
            >
              <AcademicBook3D
                coverBg={book.coverBg}
                coverBorder={book.coverBorder}
                spineBg={book.spineBg}
                accentColor={book.accentColor}
                ruleColor={book.ruleColor}
                ribbonColor={book.ribbonColor}
                className="w-[92px] h-[122px]"
              />
            </motion.div>
          </div>
        ))}
      </div>
    </div>
  );
}
