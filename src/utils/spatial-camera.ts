export const CAMERA_MIN_SCALE = 0.35;
export const CAMERA_MAX_SCALE = 2.4;

export interface CameraState {
  tx: number;
  ty: number;
  scale: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface WorldBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function clampScale(value: number, min = CAMERA_MIN_SCALE, max = CAMERA_MAX_SCALE): number {
  'worklet';
  return Math.max(min, Math.min(max, value));
}

/**
 * Computes new camera (tx, ty, scale) that keeps the world point under
 * viewport focal coordinate (focalX, focalY) stationary during zoom.
 * Assumes top-left transform origin (`transformOrigin: '0% 0%'`).
 */
export function zoomCameraToPoint(
  current: CameraState,
  nextScaleRaw: number,
  focalX: number,
  focalY: number
): CameraState {
  'worklet';
  const nextScale = clampScale(nextScaleRaw);
  const worldX = (focalX - current.tx) / current.scale;
  const worldY = (focalY - current.ty) / current.scale;
  return {
    scale: nextScale,
    tx: focalX - worldX * nextScale,
    ty: focalY - worldY * nextScale,
  };
}

/** Converts viewport screen point into world coordinate. */
export function screenToWorld(
  screenX: number,
  screenY: number,
  camera: CameraState
): { x: number; y: number } {
  'worklet';
  return {
    x: (screenX - camera.tx) / camera.scale,
    y: (screenY - camera.ty) / camera.scale,
  };
}

/** Computes a smooth Fit-to-View camera state framing the given world bounds. */
export function computeFitCamera(
  bounds: WorldBounds,
  viewport: ViewportSize,
  padding = 68,
  maxFitScale = 1.1
): CameraState {
  const safeW = Math.max(180, viewport.width);
  const safeH = Math.max(180, viewport.height);
  const boxW = Math.max(140, bounds.maxX - bounds.minX);
  const boxH = Math.max(140, bounds.maxY - bounds.minY);

  const availW = Math.max(80, safeW - padding * 2);
  const availH = Math.max(80, safeH - padding * 2);
  const scale = clampScale(Math.min(availW / boxW, availH / boxH), CAMERA_MIN_SCALE, maxFitScale);

  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;

  return {
    scale,
    tx: safeW / 2 - centerX * scale,
    ty: safeH / 2 - centerY * scale,
  };
}

/** Computes camera state centered on a single world point (e.g. search jump or minimap tap). */
export function computeFocusCamera(
  worldX: number,
  worldY: number,
  viewport: ViewportSize,
  targetScale: number
): CameraState {
  const scale = clampScale(targetScale);
  return {
    scale,
    tx: viewport.width / 2 - worldX * scale,
    ty: viewport.height / 2 - worldY * scale,
  };
}

/** Returns pan clamp bounds so the user never loses the canvas completely offscreen. */
export function getCameraPanBounds(
  worldWidth: number,
  worldHeight: number,
  viewport: ViewportSize,
  scale: number
): { minX: number; maxX: number; minY: number; maxY: number } {
  'worklet';
  const marginX = viewport.width * 0.45;
  const marginY = viewport.height * 0.45;
  return {
    minX: -(worldWidth * scale) + marginX,
    maxX: viewport.width - marginX,
    minY: -(worldHeight * scale) + marginY,
    maxY: viewport.height - marginY,
  };
}

export type GridLodTier = 'far' | 'normal' | 'close';

export function getGridLodTier(scale: number): GridLodTier {
  if (scale < 0.56) return 'far';
  if (scale > 1.38) return 'close';
  return 'normal';
}
