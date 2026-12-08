import React from 'react';
import { Circle, Defs, Pattern, Rect } from 'react-native-svg';

import type { GridLodTier } from '@/utils/spatial-camera';

interface AdaptiveDotGridProps {
  id: string;
  width: number;
  height: number;
  lod: GridLodTier;
  isDark: boolean;
}

/**
 * Multi-LOD dot grid inside an SVG `<Defs>` + `<Rect>`.
 * Automatically increases spacing & lowers opacity when zoomed far out to prevent moire flicker,
 * and reveals fine micro-dots when zoomed in closely.
 */
export function AdaptiveDotGrid({
  id,
  width,
  height,
  lod,
  isDark,
}: AdaptiveDotGridProps) {
  const dotColor = isDark ? '#98A4BC' : '#8594AC';
  const step = lod === 'far' ? 48 : 24;
  const majorRadius = lod === 'far' ? 1.35 : lod === 'close' ? 1.15 : 1.05;
  const majorOpacity =
    lod === 'far'
      ? isDark
        ? 0.12
        : 0.16
      : lod === 'close'
        ? isDark
          ? 0.22
          : 0.28
        : isDark
          ? 0.16
          : 0.22;

  return (
    <>
      <Defs>
        <Pattern id={id} width={step} height={step} patternUnits="userSpaceOnUse">
          <Circle
            cx={step / 2}
            cy={step / 2}
            r={majorRadius}
            fill={dotColor}
            opacity={majorOpacity}
          />
          {lod === 'close' ? (
            <>
              <Circle
                cx={0}
                cy={step / 2}
                r={0.65}
                fill={dotColor}
                opacity={isDark ? 0.1 : 0.13}
              />
              <Circle
                cx={step / 2}
                cy={0}
                r={0.65}
                fill={dotColor}
                opacity={isDark ? 0.1 : 0.13}
              />
            </>
          ) : null}
        </Pattern>
      </Defs>
      <Rect x="0" y="0" width={width} height={height} fill={`url(#${id})`} />
    </>
  );
}
