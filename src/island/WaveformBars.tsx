import { motion } from 'framer-motion';
import React from 'react';

interface WaveformBarsProps {
  isPlaying: boolean;
  color: string;
  barCount?: number;
  size?: 'sm' | 'md';
}

export const WaveformBars: React.FC<WaveformBarsProps> = ({
  isPlaying,
  color,
  barCount = 4,
  size = 'sm'
}) => {
  const heights = size === 'sm' ? [14, 18, 12, 16, 13] : [18, 26, 16, 22, 18];
  const baseHeight = size === 'sm' ? 4 : 5;
  const barWidth = size === 'sm' ? 2.5 : 3;

  return (
    <div className="flex items-center gap-[2.5px] h-5 px-0.5">
      {Array.from({ length: barCount }).map((_, idx) => {
        const peak = heights[idx % heights.length];
        return (
          <motion.span
            key={idx}
            className="rounded-full"
            style={{
              width: barWidth,
              backgroundColor: color,
              boxShadow: isPlaying ? `0 0 8px ${color}99` : 'none'
            }}
            animate={
              isPlaying
                ? {
                    height: [baseHeight, peak, Math.round(peak * 0.45), peak * 0.85, baseHeight]
                  }
                : { height: baseHeight }
            }
            transition={
              isPlaying
                ? {
                    duration: 0.78 + idx * 0.11,
                    repeat: Infinity,
                    ease: 'easeInOut'
                  }
                : { duration: 0.25 }
            }
          />
        );
      })}
    </div>
  );
};
