import type { CardRect } from '@/utils/spatial-edges';

export interface SnapGuideLine {
  axis: 'x' | 'y';
  /** Coordinate along the snapped axis */
  coord: number;
  /** Span start on the perpendicular axis */
  from: number;
  /** Span end on the perpendicular axis */
  to: number;
}

export interface SnapResult {
  x: number;
  y: number;
  guides: SnapGuideLine[];
  snapped: boolean;
}

/**
 * Apple Freeform / Figma-style magnetic alignment against sibling cards.
 * Checks Left/Center/Right on X and Top/Center/Bottom on Y within `threshold` px.
 */
export function computeSmartSnap(
  candidate: CardRect,
  others: CardRect[],
  threshold = 9
): SnapResult {
  let snappedX = candidate.x;
  let snappedY = candidate.y;
  let bestDx = threshold + 1;
  let bestDy = threshold + 1;
  let guideX: SnapGuideLine | null = null;
  let guideY: SnapGuideLine | null = null;

  const cLeft = candidate.x;
  const cCx = candidate.x + candidate.w / 2;
  const cRight = candidate.x + candidate.w;
  const cTop = candidate.y;
  const cCy = candidate.y + candidate.h / 2;
  const cBottom = candidate.y + candidate.h;

  for (const other of others) {
    if (other.id === candidate.id) continue;

    const oLeft = other.x;
    const oCx = other.x + other.w / 2;
    const oRight = other.x + other.w;
    const oTop = other.y;
    const oCy = other.y + other.h / 2;
    const oBottom = other.y + other.h;

    // X-axis alignment candidates: [candidateEdge, otherEdge, resultingX]
    const xPairs: [number, number, number][] = [
      [cLeft, oLeft, oLeft],
      [cCx, oCx, oCx - candidate.w / 2],
      [cRight, oRight, oRight - candidate.w],
      [cLeft, oRight, oRight],
      [cRight, oLeft, oLeft - candidate.w],
    ];

    for (const [cVal, oVal, targetX] of xPairs) {
      const diff = Math.abs(cVal - oVal);
      if (diff <= threshold && diff < bestDx) {
        bestDx = diff;
        snappedX = targetX;
        guideX = {
          axis: 'x',
          coord: oVal,
          from: Math.min(cTop, oTop) - 18,
          to: Math.max(cBottom, oBottom) + 18,
        };
      }
    }

    // Y-axis alignment candidates
    const yPairs: [number, number, number][] = [
      [cTop, oTop, oTop],
      [cCy, oCy, oCy - candidate.h / 2],
      [cBottom, oBottom, oBottom - candidate.h],
      [cTop, oBottom, oBottom],
      [cBottom, oTop, oTop - candidate.h],
    ];

    for (const [cVal, oVal, targetY] of yPairs) {
      const diff = Math.abs(cVal - oVal);
      if (diff <= threshold && diff < bestDy) {
        bestDy = diff;
        snappedY = targetY;
        guideY = {
          axis: 'y',
          coord: oVal,
          from: Math.min(cLeft, oLeft) - 18,
          to: Math.max(cRight, oRight) + 18,
        };
      }
    }
  }

  const guides: SnapGuideLine[] = [];
  if (guideX) guides.push(guideX);
  if (guideY) guides.push(guideY);

  return {
    x: snappedX,
    y: snappedY,
    guides,
    snapped: guides.length > 0,
  };
}

export interface MarqueeRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function getCardsInsideMarquee(marquee: MarqueeRect, cards: CardRect[]): string[] {
  const minX = Math.min(marquee.x1, marquee.x2);
  const maxX = Math.max(marquee.x1, marquee.x2);
  const minY = Math.min(marquee.y1, marquee.y2);
  const maxY = Math.max(marquee.y1, marquee.y2);

  return cards
    .filter(
      (c) => c.x + c.w >= minX && c.x <= maxX && c.y + c.h >= minY && c.y <= maxY
    )
    .map((c) => c.id);
}
