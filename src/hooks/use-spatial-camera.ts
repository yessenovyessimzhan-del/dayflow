import { useCallback, useEffect, useRef, useState } from 'react';
import { type LayoutChangeEvent, Platform } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { SpringPresets } from '@/constants/design-tokens';
import { haptics } from '@/services/haptics';
import {
  type CameraState,
  clampScale,
  computeFitCamera,
  computeFocusCamera,
  getCameraPanBounds,
  getGridLodTier,
  type GridLodTier,
  type ViewportSize,
  type WorldBounds,
  zoomCameraToPoint,
} from '@/utils/spatial-camera';

interface UseSpatialCameraOptions {
  worldWidth: number;
  worldHeight: number;
  getFitBounds: () => WorldBounds;
  panEnabled?: boolean;
}

export function useSpatialCamera({
  worldWidth,
  worldHeight,
  getFitBounds,
  panEnabled = true,
}: UseSpatialCameraOptions) {
  const [viewport, setViewport] = useState<ViewportSize>({ width: 380, height: 520 });
  const [cameraSnapshot, setCameraSnapshot] = useState<CameraState>({
    tx: 0,
    ty: 0,
    scale: 0.9,
  });
  const [spacePressed, setSpacePressed] = useState(false);

  const hasAutoFitRef = useRef(false);
  const webContainerRef = useRef<HTMLDivElement | null>(null);

  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const scale = useSharedValue(0.9);

  // Gesture start snapshots
  const startTx = useSharedValue(0);
  const startTy = useSharedValue(0);
  const startScale = useSharedValue(0.9);
  const pinchFocalX = useSharedValue(0);
  const pinchFocalY = useSharedValue(0);

  const syncSnapshot = useCallback((nextTx: number, nextTy: number, nextScale: number) => {
    setCameraSnapshot({ tx: nextTx, ty: nextTy, scale: nextScale });
  }, []);

  const flyTo = useCallback(
    (target: CameraState, animated = true) => {
      cancelAnimation(tx);
      cancelAnimation(ty);
      cancelAnimation(scale);

      if (animated) {
        tx.set(withSpring(target.tx, SpringPresets.fluid));
        ty.set(withSpring(target.ty, SpringPresets.fluid));
        scale.set(withSpring(target.scale, SpringPresets.fluid));
      } else {
        tx.set(target.tx);
        ty.set(target.ty);
        scale.set(target.scale);
      }
      setCameraSnapshot(target);
    },
    [tx, ty, scale]
  );

  const fitToView = useCallback(
    (animated = true) => {
      if (animated) haptics.selection();
      const bounds = getFitBounds();
      const target = computeFitCamera(bounds, viewport, 72, 1.08);
      flyTo(target, animated);
    },
    [getFitBounds, viewport, flyTo]
  );

  const focusWorldPoint = useCallback(
    (worldX: number, worldY: number, minScale = 0.95) => {
      const targetScale = Math.max(minScale, Math.min(1.35, scale.get()));
      const target = computeFocusCamera(worldX, worldY, viewport, targetScale);
      flyTo(target, true);
    },
    [viewport, scale, flyTo]
  );

  const zoomAtViewportPoint = useCallback(
    (factor: number, focalX: number, focalY: number, animated = true) => {
      const current: CameraState = {
        tx: tx.get(),
        ty: ty.get(),
        scale: scale.get(),
      };
      const target = zoomCameraToPoint(current, current.scale * factor, focalX, focalY);
      flyTo(target, animated);
    },
    [tx, ty, scale, flyTo]
  );

  const zoomIn = useCallback(() => {
    haptics.selection();
    zoomAtViewportPoint(1.24, viewport.width / 2, viewport.height / 2, true);
  }, [zoomAtViewportPoint, viewport]);

  const zoomOut = useCallback(() => {
    haptics.selection();
    zoomAtViewportPoint(0.8, viewport.width / 2, viewport.height / 2, true);
  }, [zoomAtViewportPoint, viewport]);

  const resetZoom100 = useCallback(() => {
    haptics.selection();
    const current: CameraState = {
      tx: tx.get(),
      ty: ty.get(),
      scale: scale.get(),
    };
    const target = zoomCameraToPoint(current, 1, viewport.width / 2, viewport.height / 2);
    flyTo(target, true);
  }, [tx, ty, scale, viewport, flyTo]);

  const handleLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      if (width <= 0 || height <= 0) return;
      if (Math.abs(width - viewport.width) > 1 || Math.abs(height - viewport.height) > 1) {
        const nextVp = { width, height };
        setViewport(nextVp);
        if (!hasAutoFitRef.current) {
          hasAutoFitRef.current = true;
          const target = computeFitCamera(getFitBounds(), nextVp, 72, 1.05);
          flyTo(target, false);
        }
      }
    },
    [viewport.width, viewport.height, getFitBounds, flyTo]
  );

  // Web wheel zoom-to-cursor + Spacebar pan + Fit shortcut (0)
  useEffect(() => {
    if (Platform.OS !== 'web') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.code === 'Space') {
        setSpacePressed(true);
      } else if (e.key === '0' && (e.metaKey || e.ctrlKey || e.shiftKey)) {
        e.preventDefault();
        fitToView(true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [fitToView]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = webContainerRef.current;
    if (!node) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = node.getBoundingClientRect();
      const focalX = e.clientX - rect.left;
      const focalY = e.clientY - rect.top;

      // Trackpad two-finger pan when horizontal delta is present and ctrlKey isn't pressed
      if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaX) > 2) {
        const currentTx = tx.get() - e.deltaX;
        const currentTy = ty.get() - e.deltaY;
        const s = scale.get();
        tx.set(currentTx);
        ty.set(currentTy);
        setCameraSnapshot({ tx: currentTx, ty: currentTy, scale: s });
        return;
      }

      // Smooth zoom strictly to cursor
      const sensitivity = e.ctrlKey ? 0.0085 : 0.0022;
      const zoomFactor = Math.exp(-e.deltaY * sensitivity);
      const current: CameraState = {
        tx: tx.get(),
        ty: ty.get(),
        scale: scale.get(),
      };
      const next = zoomCameraToPoint(current, current.scale * zoomFactor, focalX, focalY);
      tx.set(next.tx);
      ty.set(next.ty);
      scale.set(next.scale);
      setCameraSnapshot(next);
    };

    node.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      node.removeEventListener('wheel', onWheel);
    };
  }, [tx, ty, scale]);

  const effectivePanEnabled = panEnabled || spacePressed;

  const panGesture = Gesture.Pan()
    .enabled(effectivePanEnabled)
    .onStart(() => {
      cancelAnimation(tx);
      cancelAnimation(ty);
      startTx.set(tx.get());
      startTy.set(ty.get());
    })
    .onUpdate((e) => {
      tx.set(startTx.get() + e.translationX);
      ty.set(startTy.get() + e.translationY);
    })
    .onEnd((e) => {
      const s = scale.get();
      const bounds = getCameraPanBounds(worldWidth, worldHeight, viewport, s);
      const clampedEndX = Math.max(bounds.minX, Math.min(bounds.maxX, tx.get()));
      const clampedEndY = Math.max(bounds.minY, Math.min(bounds.maxY, ty.get()));

      if (Math.abs(e.velocityX) > 80 || Math.abs(e.velocityY) > 80) {
        tx.set(
          withDecay(
            {
              velocity: e.velocityX,
              deceleration: 0.993,
              clamp: [bounds.minX, bounds.maxX],
            },
            () => {
              scheduleOnRN(syncSnapshot, tx.get(), ty.get(), scale.get());
            }
          )
        );
        ty.set(
          withDecay({
            velocity: e.velocityY,
            deceleration: 0.993,
            clamp: [bounds.minY, bounds.maxY],
          })
        );
      } else {
        tx.set(clampedEndX);
        ty.set(clampedEndY);
        scheduleOnRN(syncSnapshot, clampedEndX, clampedEndY, s);
      }
    });

  const pinchGesture = Gesture.Pinch()
    .onStart((e) => {
      cancelAnimation(tx);
      cancelAnimation(ty);
      cancelAnimation(scale);
      startTx.set(tx.get());
      startTy.set(ty.get());
      startScale.set(scale.get());
      pinchFocalX.set(e.focalX);
      pinchFocalY.set(e.focalY);
    })
    .onUpdate((e) => {
      const s0 = startScale.get();
      const nextScale = clampScale(s0 * e.scale);
      const worldFocalX = (pinchFocalX.get() - startTx.get()) / s0;
      const worldFocalY = (pinchFocalY.get() - startTy.get()) / s0;
      tx.set(e.focalX - worldFocalX * nextScale);
      ty.set(e.focalY - worldFocalY * nextScale);
      scale.set(nextScale);
    })
    .onEnd(() => {
      scheduleOnRN(syncSnapshot, tx.get(), ty.get(), scale.get());
    });

  const gesture = Gesture.Simultaneous(panGesture, pinchGesture);

  const worldAnimatedStyle = useAnimatedStyle(() => ({
    transformOrigin: '0% 0%',
    transform: [
      { translateX: tx.get() },
      { translateY: ty.get() },
      { scale: scale.get() },
    ],
  }));

  const zoomPercent = Math.round(cameraSnapshot.scale * 100);
  const gridLod: GridLodTier = getGridLodTier(cameraSnapshot.scale);

  return {
    viewport,
    cameraSnapshot,
    zoomPercent,
    gridLod,
    spacePressed,
    tx,
    ty,
    scale,
    gesture,
    worldAnimatedStyle,
    webContainerRef,
    handleLayout,
    fitToView,
    focusWorldPoint,
    zoomIn,
    zoomOut,
    resetZoom100,
    flyTo,
  };
}
