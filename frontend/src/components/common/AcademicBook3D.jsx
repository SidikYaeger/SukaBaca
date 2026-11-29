import React from 'react';

/**
 * Reusable CSS 3D architectural hardcover academic book.
 * Renders back cover, recessed page block, spine, optional bookmark ribbon, and front cover.
 */
export default function AcademicBook3D({
  coverBg = '#FFFFFF',
  coverBorder = '#E2E8F0',
  spineBg = '#0593C6',
  accentColor = '#0F172A',
  ruleColor = '#CBD5E1',
  ribbonColor = null,
  className = 'w-[104px] h-[138px]',
}) {
  return (
    <div
      className={`relative ${className}`}
      style={{ transformStyle: 'preserve-3d' }}
    >
      {/* Back Cover */}
      <div
        className="absolute inset-0 rounded-r-md rounded-l-[2px]"
        style={{
          backgroundColor: spineBg,
          transform: 'translateZ(-10px)',
          boxShadow: '0 22px 38px -12px rgba(15, 23, 42, 0.18)',
        }}
      />

      {/* Recessed Page Block */}
      <div
        className="absolute top-[4px] bottom-[4px] left-[4px] right-[-3px] rounded-r-[3px]"
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
          backgroundImage:
            'repeating-linear-gradient(to bottom, transparent, transparent 4px, rgba(226, 232, 240, 0.55) 4px, rgba(226, 232, 240, 0.55) 5px)',
          transform: 'translateZ(-4px)',
        }}
      />

      {/* Left Spine */}
      <div
        className="absolute top-0 bottom-0 left-0 w-[20px] rounded-l-[3px]"
        style={{
          backgroundColor: spineBg,
          transform: 'rotateY(-90deg) translateZ(10px)',
        }}
      />

      {/* Bookmark Ribbon */}
      {ribbonColor && (
        <div
          className="absolute -bottom-4 right-5 w-2.5 h-6"
          style={{
            backgroundColor: ribbonColor,
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)',
            transform: 'translateZ(2px)',
          }}
        />
      )}

      {/* Front Cover */}
      <div
        className="absolute inset-0 rounded-r-md rounded-l-[2px] p-3.5 flex flex-col justify-between overflow-hidden"
        style={{
          backgroundColor: coverBg,
          border: `1px solid ${coverBorder}`,
          transform: 'translateZ(10px)',
          boxShadow: 'inset 3px 0 6px rgba(15, 23, 42, 0.06)',
        }}
      >
        {/* Editorial Spine Binding Groove */}
        <div
          className="absolute left-2 top-0 bottom-0 w-[1px]"
          style={{ backgroundColor: ruleColor }}
        />

        {/* Minimal Architectural Cover Lines */}
        <div className="pl-2 space-y-2 pt-1">
          <div
            className="w-7 h-1.5 rounded-full"
            style={{ backgroundColor: accentColor }}
          />
          <div
            className="w-12 h-1 rounded-full"
            style={{ backgroundColor: ruleColor }}
          />
          <div
            className="w-9 h-1 rounded-full"
            style={{ backgroundColor: ruleColor }}
          />
        </div>

        <div className="pl-2 flex items-center justify-between">
          <div
            className="w-4 h-4 rounded-[4px]"
            style={{
              border: `1.5px solid ${accentColor}`,
              opacity: 0.75,
            }}
          />
          <div
            className="w-6 h-1 rounded-full"
            style={{ backgroundColor: ruleColor }}
          />
        </div>
      </div>
    </div>
  );
}
