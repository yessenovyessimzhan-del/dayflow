export type PortSide = 'top' | 'right' | 'bottom' | 'left';

export interface CardRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PortPoint {
  side: PortSide;
  x: number;
  y: number;
  nx: number;
  ny: number;
}

export function getPortPoint(rect: CardRect, side: PortSide): PortPoint {
  switch (side) {
    case 'top':
      return { side, x: rect.x + rect.w / 2, y: rect.y, nx: 0, ny: -1 };
    case 'right':
      return { side, x: rect.x + rect.w, y: rect.y + rect.h / 2, nx: 1, ny: 0 };
    case 'bottom':
      return { side, x: rect.x + rect.w / 2, y: rect.y + rect.h, nx: 0, ny: 1 };
    case 'left':
      return { side, x: rect.x, y: rect.y + rect.h / 2, nx: -1, ny: 0 };
  }
}

export function getAllCardPorts(rect: CardRect): PortPoint[] {
  return [
    getPortPoint(rect, 'left'),
    getPortPoint(rect, 'right'),
    getPortPoint(rect, 'top'),
    getPortPoint(rect, 'bottom'),
  ];
}

/** Selects the cleanest facing pair of ports between two cards (Apple Freeform style). */
export function selectBestPorts(
  src: CardRect,
  tgt: CardRect
): { start: PortPoint; end: PortPoint } {
  const srcCx = src.x + src.w / 2;
  const srcCy = src.y + src.h / 2;
  const tgtCx = tgt.x + tgt.w / 2;
  const tgtCy = tgt.y + tgt.h / 2;

  const dx = tgtCx - srcCx;
  const dy = tgtCy - srcCy;

  if (Math.abs(dx) >= Math.abs(dy) * 0.85) {
    return dx >= 0
      ? { start: getPortPoint(src, 'right'), end: getPortPoint(tgt, 'left') }
      : { start: getPortPoint(src, 'left'), end: getPortPoint(tgt, 'right') };
  }

  return dy >= 0
    ? { start: getPortPoint(src, 'bottom'), end: getPortPoint(tgt, 'top') }
    : { start: getPortPoint(src, 'top'), end: getPortPoint(tgt, 'bottom') };
}

/** Builds a smooth orthogonal-exit cubic Bezier path & rounded chevron arrowhead. */
export function buildCubicBezierEdge(
  start: PortPoint,
  end: { x: number; y: number; nx?: number; ny?: number }
): { path: string; arrowPath: string } {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
  const handleLen = Math.max(38, Math.min(120, dist * 0.38));

  const c1x = start.x + start.nx * handleLen;
  const c1y = start.y + start.ny * handleLen;

  const endNx = end.nx ?? -dx / dist;
  const endNy = end.ny ?? -dy / dist;
  const c2x = end.x + endNx * handleLen;
  const c2y = end.y + endNy * handleLen;

  const path = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;

  // Tangent at t = 1 points from c2 -> end
  const tipAngle = Math.atan2(end.y - c2y, end.x - c2x);
  const arrowLen = 8.5;
  const p1x = end.x - arrowLen * Math.cos(tipAngle - 0.52);
  const p1y = end.y - arrowLen * Math.sin(tipAngle - 0.52);
  const p2x = end.x - arrowLen * Math.cos(tipAngle + 0.52);
  const p2y = end.y - arrowLen * Math.sin(tipAngle + 0.52);
  const arrowPath = `M ${p1x.toFixed(1)} ${p1y.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)} L ${p2x.toFixed(1)} ${p2y.toFixed(1)}`;

  return { path, arrowPath };
}

/** Finds a magnetic target card + nearest port when dragging a connection wire. */
export function findMagneticPortTarget(
  pointerX: number,
  pointerY: number,
  sourceCardId: string,
  cards: CardRect[],
  snapPadding = 34
): { cardId: string; port: PortPoint } | null {
  let best: { cardId: string; port: PortPoint; dist: number } | null = null;

  for (const card of cards) {
    if (card.id === sourceCardId) continue;
    const withinBox =
      pointerX >= card.x - snapPadding &&
      pointerX <= card.x + card.w + snapPadding &&
      pointerY >= card.y - snapPadding &&
      pointerY <= card.y + card.h + snapPadding;

    if (!withinBox) continue;

    for (const port of getAllCardPorts(card)) {
      const dist = Math.hypot(pointerX - port.x, pointerY - port.y);
      if (!best || dist < best.dist) {
        best = { cardId: card.id, port, dist };
      }
    }
  }

  return best ? { cardId: best.cardId, port: best.port } : null;
}
