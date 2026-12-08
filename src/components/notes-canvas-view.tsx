import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { IOSIcon } from '@/components/ios-icon';
import { AdaptiveDotGrid } from '@/components/ui/adaptive-dot-grid';
import { GlassButton } from '@/components/ui/glass-button';
import { GlassContextMenu } from '@/components/ui/glass-context-menu';
import { GlassSurface } from '@/components/ui/glass-surface';
import {
  type MinimapEdge,
  type MinimapNode,
  type SearchableSpatialNode,
  SpatialMinimap,
  SpatialSearchCapsule,
  SpatialToolDock,
  SpatialZoomCapsule,
} from '@/components/ui/spatial-hud';
import { ConcentricRadii, SpringPresets } from '@/constants/design-tokens';
import { Fonts, resolveSoftNoteTone, SoftNotePalettes } from '@/constants/theme';
import { useSpatialCamera } from '@/hooks/use-spatial-camera';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { NoteItem } from '@/types/planner';
import { getDefaultCanvasPosition, resolveNoteEdges } from '@/utils/knowledge-graph';
import { screenToWorld, type WorldBounds } from '@/utils/spatial-camera';
import {
  buildCubicBezierEdge,
  type CardRect,
  findMagneticPortTarget,
  getPortPoint,
  type PortPoint,
  type PortSide,
  selectBestPorts,
} from '@/utils/spatial-edges';
import {
  computeSmartSnap,
  getCardsInsideMarquee,
  type MarqueeRect,
  type SnapGuideLine,
} from '@/utils/spatial-snapping';

const CANVAS_SIZE = 2000;
const CARD_WIDTH = 210;
const CARD_ESTIMATED_HEIGHT = 132;
const PORT_SIDES: PortSide[] = ['left', 'right', 'top', 'bottom'];

export type CanvasTool = 'select' | 'hand' | 'connect' | 'marquee';

interface NotesCanvasViewProps {
  notes: NoteItem[];
  onOpenNote: (note: NoteItem) => void;
  onCreateNoteAt?: (pos: { x: number; y: number }) => void;
}

interface DraftConnectionState {
  sourceId: string;
  startPort: PortPoint;
  pointerX: number;
  pointerY: number;
  snappedTargetId: string | null;
  snappedPort: PortPoint | null;
}

type UndoSnapshotEntry = {
  id: string;
  canvasX?: number;
  canvasY?: number;
  title: string;
  accentColor?: string;
};

interface MagneticPortHandleProps {
  side: PortSide;
  visible: boolean;
  accentColor: string;
  ringBg: string;
  boardScale: SharedValue<number>;
  onStartWire: (side: PortSide) => void;
  onMoveWire: (dxWorld: number, dyWorld: number) => void;
  onEndWire: (dxWorld: number, dyWorld: number) => void;
}

function MagneticPortHandle({
  side,
  visible,
  accentColor,
  ringBg,
  boardScale,
  onStartWire,
  onMoveWire,
  onEndWire,
}: MagneticPortHandleProps) {
  const wireGesture = Gesture.Pan()
    .enabled(visible)
    .runOnJS(true)
    .minDistance(2)
    .onStart(() => {
      onStartWire(side);
    })
    .onUpdate((e) => {
      const s = Math.max(0.35, boardScale.get());
      onMoveWire(e.translationX / s, e.translationY / s);
    })
    .onEnd((e) => {
      const s = Math.max(0.35, boardScale.get());
      onEndWire(e.translationX / s, e.translationY / s);
    });

  if (!visible) return null;

  const posStyle =
    side === 'left'
      ? styles.portLeft
      : side === 'right'
        ? styles.portRight
        : side === 'top'
          ? styles.portTop
          : styles.portBottom;

  return (
    <GestureDetector gesture={wireGesture}>
      <View style={[styles.portHitZone, posStyle]}>
        <View
          style={[
            styles.portDot,
            {
              backgroundColor: accentColor,
              borderColor: ringBg,
              shadowColor: accentColor,
            },
          ]}
        />
      </View>
    </GestureDetector>
  );
}

interface DraggableCanvasCardProps {
  note: NoteItem;
  posX: number;
  posY: number;
  groupDeltaX: number;
  groupDeltaY: number;
  siblingRects: CardRect[];
  boardScale: SharedValue<number>;
  dragDisabled: boolean;
  isSelected: boolean;
  isHovered: boolean;
  isFocusDimmed: boolean;
  isConnectSource: boolean;
  isMagneticSnapTarget: boolean;
  isConnectMode: boolean;
  isInlineEditing: boolean;
  onHoverChange: (noteId: string | null) => void;
  onPressCard: (note: NoteItem) => void;
  onDoublePressCard: (note: NoteItem) => void;
  onCommitInlineTitle: (noteId: string, nextTitle: string) => void;
  onCancelInlineEdit: () => void;
  onDragMoveLive: (
    noteId: string,
    x: number,
    y: number,
    dx: number,
    dy: number,
    guides: SnapGuideLine[]
  ) => void;
  onDragEnd: (noteId: string, x: number, y: number, dx: number, dy: number) => void;
  onLongPressCard: (note: NoteItem) => void;
  onStartWire: (noteId: string, side: PortSide) => void;
  onMoveWire: (dxWorld: number, dyWorld: number) => void;
  onEndWire: (dxWorld: number, dyWorld: number) => void;
}

interface InlineTitleEditorProps {
  initialTitle: string;
  textColor: string;
  placeholderColor: string;
  onCommit: (title: string) => void;
  onCancel: () => void;
}

function InlineTitleEditor({
  initialTitle,
  textColor,
  placeholderColor,
  onCommit,
  onCancel,
}: InlineTitleEditorProps) {
  const [draft, setDraft] = useState(initialTitle);
  const cancelledRef = useRef(false);

  return (
    <TextInput
      value={draft}
      onChangeText={setDraft}
      autoFocus
      selectTextOnFocus
      placeholder="Название узла..."
      placeholderTextColor={placeholderColor}
      returnKeyType="done"
      onSubmitEditing={() => {
        if (!cancelledRef.current) onCommit(draft);
      }}
      onBlur={() => {
        if (!cancelledRef.current) onCommit(draft);
      }}
      onKeyPress={(e) => {
        if (e.nativeEvent.key === 'Escape') {
          cancelledRef.current = true;
          onCancel();
        }
      }}
      style={[styles.inlineTitleInput, { color: textColor }]}
    />
  );
}

/** 60 FPS fast-glass card with Smart Snapping, tactile lift, inline title edit, and magnetic ports */
function DraggableCanvasCard({
  note,
  posX,
  posY,
  groupDeltaX,
  groupDeltaY,
  siblingRects,
  boardScale,
  dragDisabled,
  isSelected,
  isHovered,
  isFocusDimmed,
  isConnectSource,
  isMagneticSnapTarget,
  isConnectMode,
  isInlineEditing,
  onHoverChange,
  onPressCard,
  onDoublePressCard,
  onCommitInlineTitle,
  onCancelInlineEdit,
  onDragMoveLive,
  onDragEnd,
  onLongPressCard,
  onStartWire,
  onMoveWire,
  onEndWire,
}: DraggableCanvasCardProps) {
  const { palette, colorScheme } = usePlanner();
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const liftScale = useSharedValue(1);
  const wasSnapped = useSharedValue(false);
  const [dragging, setDragging] = useState(false);
  const lastTapAtRef = useRef(0);

  const tone = resolveSoftNoteTone(note.accentColor, colorScheme);

  const dragGesture = Gesture.Pan()
    .enabled(!dragDisabled && !isInlineEditing)
    .runOnJS(true)
    .minDistance(4)
    .onStart(() => {
      haptics.light();
      wasSnapped.set(false);
      setDragging(true);
      liftScale.set(withSpring(1.028, SpringPresets.snappy));
    })
    .onUpdate((e) => {
      const currentScale = Math.max(0.35, boardScale.get());
      const rawX = Math.max(
        24,
        Math.min(CANVAS_SIZE - CARD_WIDTH - 24, posX + e.translationX / currentScale)
      );
      const rawY = Math.max(
        24,
        Math.min(CANVAS_SIZE - CARD_ESTIMATED_HEIGHT - 24, posY + e.translationY / currentScale)
      );

      const snapped = computeSmartSnap(
        { id: note.id, x: rawX, y: rawY, w: CARD_WIDTH, h: CARD_ESTIMATED_HEIGHT },
        siblingRects,
        9
      );

      if (snapped.snapped && !wasSnapped.get()) {
        haptics.selection();
      }
      wasSnapped.set(snapped.snapped);

      const appliedDx = snapped.x - posX;
      const appliedDy = snapped.y - posY;
      dragX.set(appliedDx);
      dragY.set(appliedDy);
      onDragMoveLive(note.id, snapped.x, snapped.y, appliedDx, appliedDy, snapped.guides);
    })
    .onEnd(() => {
      const appliedDx = dragX.get();
      const appliedDy = dragY.get();
      const finalX = Math.round(
        Math.max(24, Math.min(CANVAS_SIZE - CARD_WIDTH - 24, posX + appliedDx))
      );
      const finalY = Math.round(
        Math.max(24, Math.min(CANVAS_SIZE - CARD_ESTIMATED_HEIGHT - 24, posY + appliedDy))
      );
      dragX.set(0);
      dragY.set(0);
      liftScale.set(withSpring(1, SpringPresets.fluid));
      setDragging(false);
      wasSnapped.set(false);
      onDragEnd(note.id, finalX, finalY, appliedDx, appliedDy);
    });

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: dragX.get() },
      { translateY: dragY.get() },
      { scale: liftScale.get() },
    ],
  }));

  const isElevated = dragging || isSelected || isHovered || isMagneticSnapTarget;
  const showHandles =
    !isInlineEditing && (isSelected || isHovered || isConnectMode || isMagneticSnapTarget);

  const handlePress = () => {
    const now = Date.now();
    if (now - lastTapAtRef.current < 300) {
      lastTapAtRef.current = 0;
      onDoublePressCard(note);
      return;
    }
    lastTapAtRef.current = now;
    onPressCard(note);
  };

  const webContextProps =
    Platform.OS === 'web'
      ? {
          onContextMenu: (e: { preventDefault: () => void }) => {
            e.preventDefault();
            onLongPressCard(note);
          },
        }
      : {};

  return (
    <GestureDetector gesture={dragGesture}>
      <Animated.View
        {...(webContextProps as object)}
        style={[
          styles.cardOuter,
          {
            left: posX + (dragging ? 0 : groupDeltaX),
            top: posY + (dragging ? 0 : groupDeltaY),
            zIndex: dragging ? 35 : isInlineEditing ? 32 : isSelected ? 16 : isHovered ? 12 : 4,
            opacity: isFocusDimmed ? 0.3 : 1,
            shadowColor:
              isSelected || isMagneticSnapTarget || dragging ? tone.accent : palette.shadow,
            shadowOpacity: dragging
              ? 0.32
              : isSelected || isMagneticSnapTarget
                ? 0.26
                : isHovered
                  ? 0.16
                  : colorScheme === 'dark'
                    ? 0.32
                    : 0.08,
            shadowRadius: dragging ? 26 : isElevated ? 20 : 14,
            shadowOffset: { width: 0, height: dragging ? 14 : 8 },
          },
          animatedCardStyle,
        ]}>
        {isSelected || isMagneticSnapTarget ? (
          <View
            pointerEvents="none"
            style={[
              styles.glowRing,
              {
                borderColor: isMagneticSnapTarget ? '#E89B54' : `${tone.accent}66`,
                backgroundColor: isMagneticSnapTarget
                  ? 'rgba(232, 155, 84, 0.12)'
                  : `${tone.accent}12`,
              },
            ]}
          />
        ) : null}

        {PORT_SIDES.map((side) => (
          <MagneticPortHandle
            key={side}
            side={side}
            visible={showHandles}
            accentColor={isConnectSource || isMagneticSnapTarget ? '#E89B54' : tone.accent}
            ringBg={palette.cardElevated}
            boardScale={boardScale}
            onStartWire={(s) => onStartWire(note.id, s)}
            onMoveWire={onMoveWire}
            onEndWire={onEndWire}
          />
        ))}

        <View
          style={[
            styles.cardWrap,
            {
              backgroundColor: tone.fill,
              borderColor:
                isConnectSource || isMagneticSnapTarget
                  ? '#E89B54'
                  : isSelected
                    ? tone.accent
                    : isHovered
                      ? `${tone.accent}88`
                      : tone.border,
              borderWidth: isSelected || isConnectSource || isMagneticSnapTarget ? 1.8 : 1,
            },
          ]}>
          <View
            pointerEvents="none"
            style={[
              styles.cardTopSpecular,
              {
                backgroundColor:
                  colorScheme === 'dark'
                    ? 'rgba(255, 255, 255, 0.18)'
                    : 'rgba(255, 255, 255, 0.88)',
              },
            ]}
          />

          <Pressable
            onHoverIn={() => onHoverChange(note.id)}
            onHoverOut={() => onHoverChange(null)}
            onPress={handlePress}
            onLongPress={() => onLongPressCard(note)}
            style={styles.cardInner}>
            <View style={styles.cardHeaderRow}>
              <View style={[styles.cardDot, { backgroundColor: tone.accent }]} />
              {isInlineEditing ? (
                <InlineTitleEditor
                  key={note.id}
                  initialTitle={note.title}
                  textColor={palette.text}
                  placeholderColor={palette.textTertiary}
                  onCommit={(nextTitle) => onCommitInlineTitle(note.id, nextTitle)}
                  onCancel={onCancelInlineEdit}
                />
              ) : (
                <Text numberOfLines={1} style={[styles.cardTitle, { color: palette.text }]}>
                  {note.title}
                </Text>
              )}
              {note.pinned && !isInlineEditing ? (
                <IOSIcon name="pin" size={12} filled color="#E89B54" />
              ) : null}
            </View>

            {note.content ? (
              <Text numberOfLines={3} style={[styles.cardBody, { color: palette.textSecondary }]}>
                {note.content}
              </Text>
            ) : (
              <Text style={[styles.cardBody, { color: palette.textTertiary }]}>
                Двойной тап — изменить заголовок
              </Text>
            )}

            <View style={styles.cardFooter}>
              <View style={styles.cardTags}>
                {note.tags.slice(0, 2).map((tag) => (
                  <View
                    key={tag}
                    style={[styles.cardTagPill, { backgroundColor: tone.halo }]}>
                    <Text style={[styles.cardTagText, { color: tone.accent }]}>#{tag}</Text>
                  </View>
                ))}
              </View>

              {isConnectMode && !isConnectSource ? (
                <Text style={[styles.connectHint, { color: tone.accent }]}>Связать</Text>
              ) : null}
            </View>
          </Pressable>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

export function NotesCanvasView({
  notes,
  onOpenNote,
  onCreateNoteAt,
}: NotesCanvasViewProps) {
  const {
    palette,
    colorScheme,
    addNote,
    updateNote,
    deleteNote,
    toggleNoteLink,
    convertNoteToTask,
  } = usePlanner();

  const [activeTool, setActiveTool] = useState<CanvasTool>('select');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hoveredNoteId, setHoveredNoteId] = useState<string | null>(null);
  const [inlineEditingId, setInlineEditingId] = useState<string | null>(null);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [liveDrag, setLiveDrag] = useState<{
    id: string;
    x: number;
    y: number;
    dx: number;
    dy: number;
  } | null>(null);
  const [snapGuides, setSnapGuides] = useState<SnapGuideLine[]>([]);
  const [draftWire, setDraftWire] = useState<DraftConnectionState | null>(null);
  const [marquee, setMarquee] = useState<MarqueeRect | null>(null);
  const [shiftHeld, setShiftHeld] = useState(false);
  const [flowOffset, setFlowOffset] = useState(0);
  const [minimapOpen, setMinimapOpen] = useState(false);
  const [contextNote, setContextNote] = useState<NoteItem | null>(null);
  const [undoCount, setUndoCount] = useState(0);

  const undoStackRef = useRef<UndoSnapshotEntry[][]>([]);
  const marqueeActive = useSharedValue(false);
  const marqueeStartX = useSharedValue(0);
  const marqueeStartY = useSharedValue(0);

  const isDark = colorScheme === 'dark';
  const canvasBg = isDark ? 'rgba(13, 15, 22, 0.72)' : 'rgba(248, 250, 255, 0.76)';

  const primarySelectedId = selectedIds.length === 1 ? selectedIds[0] : null;
  const focusNodeId = hoveredNoteId ?? primarySelectedId;

  const pushUndoSnapshot = useCallback(
    (targetIds: string[]) => {
      const snap: UndoSnapshotEntry[] = targetIds
        .map((id) => notes.find((n) => n.id === id))
        .filter((n): n is NoteItem => Boolean(n))
        .map((n) => ({
          id: n.id,
          canvasX: n.canvasX,
          canvasY: n.canvasY,
          title: n.title,
          accentColor: n.accentColor,
        }));
      if (snap.length === 0) return;
      undoStackRef.current = [...undoStackRef.current.slice(-19), snap];
      setUndoCount(undoStackRef.current.length);
    },
    [notes]
  );

  const handleUndo = useCallback(() => {
    const last = undoStackRef.current.pop();
    setUndoCount(undoStackRef.current.length);
    if (!last) return;
    haptics.selection();
    last.forEach((entry) => {
      updateNote(entry.id, {
        canvasX: entry.canvasX,
        canvasY: entry.canvasY,
        title: entry.title,
        accentColor: entry.accentColor,
      });
    });
  }, [updateNote]);

  useEffect(() => {
    if (!focusNodeId) return;
    const timer = setInterval(() => {
      setFlowOffset((prev) => (prev - 2) % 16);
    }, 60);
    return () => clearInterval(timer);
  }, [focusNodeId]);

  const basePositions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    notes.forEach((n, idx) => {
      const fallback = getDefaultCanvasPosition(idx);
      map.set(n.id, {
        x: n.canvasX ?? fallback.x,
        y: n.canvasY ?? fallback.y,
      });
    });
    return map;
  }, [notes]);

  const getEffectiveRect = useCallback(
    (noteId: string): CardRect => {
      const base = basePositions.get(noteId) ?? { x: 60, y: 60 };
      if (liveDrag) {
        if (liveDrag.id === noteId) {
          return {
            id: noteId,
            x: liveDrag.x,
            y: liveDrag.y,
            w: CARD_WIDTH,
            h: CARD_ESTIMATED_HEIGHT,
          };
        }
        if (selectedIds.includes(liveDrag.id) && selectedIds.includes(noteId)) {
          return {
            id: noteId,
            x: Math.max(24, Math.min(CANVAS_SIZE - CARD_WIDTH - 24, base.x + liveDrag.dx)),
            y: Math.max(
              24,
              Math.min(CANVAS_SIZE - CARD_ESTIMATED_HEIGHT - 24, base.y + liveDrag.dy)
            ),
            w: CARD_WIDTH,
            h: CARD_ESTIMATED_HEIGHT,
          };
        }
      }
      return { id: noteId, x: base.x, y: base.y, w: CARD_WIDTH, h: CARD_ESTIMATED_HEIGHT };
    },
    [basePositions, liveDrag, selectedIds]
  );

  const cardRects = useMemo(
    () => notes.map((n) => getEffectiveRect(n.id)),
    [notes, getEffectiveRect]
  );

  const edges = useMemo(() => resolveNoteEdges(notes), [notes]);

  const focusedNeighborSet = useMemo(() => {
    const set = new Set<string>();
    if (!focusNodeId) return set;
    set.add(focusNodeId);
    edges.forEach((e) => {
      if (e.sourceId === focusNodeId) set.add(e.targetId);
      if (e.targetId === focusNodeId) set.add(e.sourceId);
    });
    return set;
  }, [focusNodeId, edges]);

  const getFitBounds = useCallback((): WorldBounds => {
    if (notes.length === 0) {
      return { minX: 40, minY: 40, maxX: 540, maxY: 440 };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    notes.forEach((n) => {
      const pos = basePositions.get(n.id) ?? { x: 60, y: 60 };
      minX = Math.min(minX, pos.x);
      minY = Math.min(minY, pos.y);
      maxX = Math.max(maxX, pos.x + CARD_WIDTH);
      maxY = Math.max(maxY, pos.y + CARD_ESTIMATED_HEIGHT);
    });
    return { minX, minY, maxX, maxY };
  }, [notes, basePositions]);

  const isMarqueeActive = activeTool === 'marquee' || shiftHeld;

  const camera = useSpatialCamera({
    worldWidth: CANVAS_SIZE,
    worldHeight: CANVAS_SIZE,
    getFitBounds,
    panEnabled: !isMarqueeActive,
  });

  const isHandActive = activeTool === 'hand' || camera.spacePressed;
  const isConnectMode = activeTool === 'connect';

  // Keyboard shortcuts on Web: Delete/Backspace, Esc, Cmd/Ctrl+Z, Arrow micro-nudge, Shift marquee
  useEffect(() => {
    if (Platform.OS !== 'web') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(true);

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isTyping || inlineEditingId) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (e.key === 'Escape') {
        setSelectedIds([]);
        setShowColorPicker(false);
        setConnectSourceId(null);
        setActiveTool('select');
        setDraftWire(null);
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault();
        selectedIds.forEach((id) => deleteNote(id));
        setSelectedIds([]);
        setShowColorPicker(false);
        return;
      }

      if (
        selectedIds.length > 0 &&
        (e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight')
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 2 : 10;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        pushUndoSnapshot(selectedIds);
        selectedIds.forEach((id) => {
          const base = basePositions.get(id) ?? { x: 60, y: 60 };
          updateNote(id, {
            canvasX: Math.max(24, Math.min(CANVAS_SIZE - CARD_WIDTH - 24, base.x + dx)),
            canvasY: Math.max(
              24,
              Math.min(CANVAS_SIZE - CARD_ESTIMATED_HEIGHT - 24, base.y + dy)
            ),
          });
        });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    inlineEditingId,
    selectedIds,
    handleUndo,
    deleteNote,
    pushUndoSnapshot,
    basePositions,
    updateNote,
  ]);

  // Double-tap empty canvas -> instant new node with inline title autofocus!
  const doubleTapCreateGesture = Gesture.Tap()
    .numberOfTaps(2)
    .runOnJS(true)
    .onEnd((e) => {
      if (isHandActive || isConnectMode) return;
      const worldPt = screenToWorld(e.x, e.y, {
        tx: camera.tx.get(),
        ty: camera.ty.get(),
        scale: camera.scale.get(),
      });
      // Ignore if tapping directly on an existing card
      const hitCard = cardRects.some(
        (c) =>
          worldPt.x >= c.x &&
          worldPt.x <= c.x + c.w &&
          worldPt.y >= c.y &&
          worldPt.y <= c.y + c.h
      );
      if (hitCard) return;

      const x = Math.max(
        32,
        Math.min(CANVAS_SIZE - CARD_WIDTH - 32, Math.round(worldPt.x - CARD_WIDTH / 2))
      );
      const y = Math.max(
        32,
        Math.min(
          CANVAS_SIZE - CARD_ESTIMATED_HEIGHT - 32,
          Math.round(worldPt.y - CARD_ESTIMATED_HEIGHT / 2)
        )
      );
      const created = addNote({
        title: '',
        content: '',
        accentColor: SoftNotePalettes[notes.length % SoftNotePalettes.length].accent,
        canvasX: x,
        canvasY: y,
      });
      setSelectedIds([created.id]);
      setShowColorPicker(false);
      setInlineEditingId(created.id);
    });

  // Marquee Box-Select gesture (active when Marquee tool or Shift is held)
  const marqueeGesture = Gesture.Pan()
    .enabled(isMarqueeActive && !camera.spacePressed)
    .runOnJS(true)
    .minDistance(4)
    .onStart((e) => {
      const pt = screenToWorld(e.x, e.y, {
        tx: camera.tx.get(),
        ty: camera.ty.get(),
        scale: camera.scale.get(),
      });
      marqueeActive.set(true);
      marqueeStartX.set(pt.x);
      marqueeStartY.set(pt.y);
      setMarquee({ x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
    })
    .onUpdate((e) => {
      if (!marqueeActive.get()) return;
      const pt = screenToWorld(e.x, e.y, {
        tx: camera.tx.get(),
        ty: camera.ty.get(),
        scale: camera.scale.get(),
      });
      const nextBox: MarqueeRect = {
        x1: marqueeStartX.get(),
        y1: marqueeStartY.get(),
        x2: pt.x,
        y2: pt.y,
      };
      setMarquee(nextBox);
      setSelectedIds(getCardsInsideMarquee(nextBox, cardRects));
    })
    .onEnd(() => {
      marqueeActive.set(false);
      setMarquee(null);
      if (activeTool === 'marquee') {
        setActiveTool('select');
      }
    });

  const boardGesture = Gesture.Simultaneous(
    camera.gesture,
    marqueeGesture,
    doubleTapCreateGesture
  );

  const autoArrange = () => {
    haptics.medium();
    pushUndoSnapshot(notes.map((n) => n.id));
    notes.forEach((n, idx) => {
      const pos = getDefaultCanvasPosition(idx);
      updateNote(n.id, { canvasX: pos.x, canvasY: pos.y });
    });
    setTimeout(() => camera.fitToView(true), 60);
  };

  const handleAddNodeAtCenter = () => {
    const center = screenToWorld(
      camera.viewport.width / 2,
      camera.viewport.height / 2,
      camera.cameraSnapshot
    );
    const clampedX = Math.max(
      40,
      Math.min(CANVAS_SIZE - CARD_WIDTH - 40, Math.round(center.x - CARD_WIDTH / 2))
    );
    const clampedY = Math.max(
      40,
      Math.min(
        CANVAS_SIZE - CARD_ESTIMATED_HEIGHT - 40,
        Math.round(center.y - CARD_ESTIMATED_HEIGHT / 2)
      )
    );
    if (onCreateNoteAt) {
      onCreateNoteAt({ x: clampedX, y: clampedY });
      return;
    }
    const created = addNote({
      title: '',
      content: '',
      accentColor: SoftNotePalettes[notes.length % SoftNotePalettes.length].accent,
      canvasX: clampedX,
      canvasY: clampedY,
    });
    setSelectedIds([created.id]);
    setInlineEditingId(created.id);
  };

  const handleStartWire = useCallback(
    (sourceId: string, side: PortSide) => {
      haptics.light();
      const rect = getEffectiveRect(sourceId);
      const startPort = getPortPoint(rect, side);
      setSelectedIds([sourceId]);
      setDraftWire({
        sourceId,
        startPort,
        pointerX: startPort.x,
        pointerY: startPort.y,
        snappedTargetId: null,
        snappedPort: null,
      });
    },
    [getEffectiveRect]
  );

  const handleMoveWire = useCallback(
    (dxWorld: number, dyWorld: number) => {
      setDraftWire((prev) => {
        if (!prev) return null;
        const px = Math.max(20, Math.min(CANVAS_SIZE - 20, prev.startPort.x + dxWorld));
        const py = Math.max(20, Math.min(CANVAS_SIZE - 20, prev.startPort.y + dyWorld));
        const magnetic = findMagneticPortTarget(px, py, prev.sourceId, cardRects, 36);
        return {
          ...prev,
          pointerX: px,
          pointerY: py,
          snappedTargetId: magnetic?.cardId ?? null,
          snappedPort: magnetic?.port ?? null,
        };
      });
    },
    [cardRects]
  );

  const handleEndWire = useCallback(
    (dxWorld: number, dyWorld: number) => {
      setDraftWire((prev) => {
        if (!prev) return null;
        const px = Math.max(20, Math.min(CANVAS_SIZE - 20, prev.startPort.x + dxWorld));
        const py = Math.max(20, Math.min(CANVAS_SIZE - 20, prev.startPort.y + dyWorld));
        const magnetic = findMagneticPortTarget(px, py, prev.sourceId, cardRects, 40);

        if (magnetic) {
          toggleNoteLink(prev.sourceId, magnetic.cardId);
          setSelectedIds([magnetic.cardId]);
        } else if (Math.hypot(dxWorld, dyWorld) > 55) {
          const sourceNote = notes.find((n) => n.id === prev.sourceId);
          const newX = Math.max(
            32,
            Math.min(CANVAS_SIZE - CARD_WIDTH - 32, Math.round(px - CARD_WIDTH / 2))
          );
          const newY = Math.max(
            32,
            Math.min(
              CANVAS_SIZE - CARD_ESTIMATED_HEIGHT - 32,
              Math.round(py - CARD_ESTIMATED_HEIGHT / 2)
            )
          );
          const created = addNote({
            title: '',
            content: '',
            accentColor: sourceNote?.accentColor,
            tags: sourceNote?.tags.slice(0, 1) ?? [],
            canvasX: newX,
            canvasY: newY,
          });
          toggleNoteLink(prev.sourceId, created.id);
          setSelectedIds([created.id]);
          setInlineEditingId(created.id);
        }
        return null;
      });
    },
    [cardRects, toggleNoteLink, notes, addNote]
  );

  const handlePressCard = (note: NoteItem) => {
    haptics.selection();
    if (isHandActive) return;

    if (isConnectMode) {
      if (!connectSourceId) {
        setConnectSourceId(note.id);
        setSelectedIds([note.id]);
        return;
      }
      if (connectSourceId === note.id) {
        setConnectSourceId(null);
        return;
      }
      toggleNoteLink(connectSourceId, note.id);
      setConnectSourceId(null);
      setActiveTool('select');
      setSelectedIds([note.id]);
      return;
    }

    setShowColorPicker(false);
    setSelectedIds((prev) =>
      prev.length === 1 && prev[0] === note.id ? [] : [note.id]
    );
  };

  const handleCommitInlineTitle = useCallback(
    (noteId: string, nextTitle: string) => {
      const cleaned = nextTitle.trim() || 'Новая идея';
      pushUndoSnapshot([noteId]);
      updateNote(noteId, { title: cleaned });
      setInlineEditingId(null);
    },
    [pushUndoSnapshot, updateNote]
  );

  const handleApplyColorToSelection = (hex: string) => {
    if (selectedIds.length === 0) return;
    haptics.selection();
    pushUndoSnapshot(selectedIds);
    selectedIds.forEach((id) => updateNote(id, { accentColor: hex }));
    setShowColorPicker(false);
  };

  const searchableNodes = useMemo<SearchableSpatialNode[]>(
    () =>
      notes.map((n) => {
        const pos = basePositions.get(n.id) ?? { x: 80, y: 80 };
        const tone = resolveSoftNoteTone(n.accentColor, colorScheme);
        return {
          id: n.id,
          label: n.title,
          color: tone.accent,
          x: pos.x + CARD_WIDTH / 2,
          y: pos.y + CARD_ESTIMATED_HEIGHT / 2,
        };
      }),
    [notes, basePositions, colorScheme]
  );

  const minimapNodes = useMemo<MinimapNode[]>(
    () =>
      notes.map((n) => {
        const rect = getEffectiveRect(n.id);
        const tone = resolveSoftNoteTone(n.accentColor, colorScheme);
        return {
          id: n.id,
          x: rect.x,
          y: rect.y,
          w: rect.w,
          h: rect.h,
          color: tone.accent,
          selected: selectedIds.includes(n.id),
        };
      }),
    [notes, getEffectiveRect, colorScheme, selectedIds]
  );

  const minimapEdges = useMemo<MinimapEdge[]>(
    () =>
      edges.map((e) => {
        const s = getEffectiveRect(e.sourceId);
        const t = getEffectiveRect(e.targetId);
        return {
          x1: s.x + s.w / 2,
          y1: s.y + s.h / 2,
          x2: t.x + t.w / 2,
          y2: t.y + t.h / 2,
        };
      }),
    [edges, getEffectiveRect]
  );

  // Floating Action Bar world coordinates above selected card(s)
  const floatingBarPos = useMemo(() => {
    if (selectedIds.length === 0 || isConnectMode || draftWire || inlineEditingId) {
      return null;
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    selectedIds.forEach((id) => {
      const r = getEffectiveRect(id);
      minX = Math.min(minX, r.x);
      maxX = Math.max(maxX, r.x + r.w);
      minY = Math.min(minY, r.y);
    });
    if (!Number.isFinite(minX)) return null;
    return {
      centerX: (minX + maxX) / 2,
      topY: Math.max(16, minY - 56),
    };
  }, [selectedIds, isConnectMode, draftWire, inlineEditingId, getEffectiveRect]);

  const primarySelectedNote = primarySelectedId
    ? notes.find((n) => n.id === primarySelectedId)
    : undefined;
  const focusedNote = notes.find((n) => n.id === focusNodeId);
  const focusedTone = focusedNote
    ? resolveSoftNoteTone(focusedNote.accentColor, colorScheme)
    : null;

  const isCompactHud = camera.viewport.width < 470;

  return (
    <GlassSurface
      level={1}
      fast
      radius={ConcentricRadii.modal}
      tintColor={canvasBg}
      style={styles.outerShell}
      contentStyle={styles.container}>
      <View
        ref={Platform.OS === 'web' ? (camera.webContainerRef as never) : undefined}
        onLayout={camera.handleLayout}
        style={styles.container}>
        <GestureDetector gesture={boardGesture}>
          <Animated.View style={styles.gestureArea}>
            <Animated.View
              style={[
                styles.boardWorld,
                { width: CANVAS_SIZE, height: CANVAS_SIZE },
                camera.worldAnimatedStyle,
              ]}>
              <Pressable
                onPress={() => {
                  setSelectedIds([]);
                  setShowColorPicker(false);
                  setInlineEditingId(null);
                  if (isConnectMode) {
                    setActiveTool('select');
                    setConnectSourceId(null);
                  }
                }}
                style={StyleSheet.absoluteFill}>
                <Svg width={CANVAS_SIZE} height={CANVAS_SIZE}>
                  <AdaptiveDotGrid
                    id="canvasAdaptiveGrid"
                    width={CANVAS_SIZE}
                    height={CANVAS_SIZE}
                    lod={camera.gridLod}
                    isDark={isDark}
                  />

                  {/* Smart Snapping Alignment Guide Lines */}
                  {snapGuides.map((guide, idx) =>
                    guide.axis === 'x' ? (
                      <Line
                        key={`gx-${idx}`}
                        x1={guide.coord}
                        y1={guide.from}
                        x2={guide.coord}
                        y2={guide.to}
                        stroke="#5B9BF8"
                        strokeWidth={1.2}
                        strokeDasharray="4,4"
                        opacity={0.85}
                      />
                    ) : (
                      <Line
                        key={`gy-${idx}`}
                        x1={guide.from}
                        y1={guide.coord}
                        x2={guide.to}
                        y2={guide.coord}
                        stroke="#5B9BF8"
                        strokeWidth={1.2}
                        strokeDasharray="4,4"
                        opacity={0.85}
                      />
                    )
                  )}

                  {/* Smooth Port-Routed Cubic Bezier Edges + Focus Flow */}
                  {edges.map((edge) => {
                    const srcRect = getEffectiveRect(edge.sourceId);
                    const tgtRect = getEffectiveRect(edge.targetId);
                    const { start, end } = selectBestPorts(srcRect, tgtRect);
                    const { path, arrowPath } = buildCubicBezierEdge(start, end);

                    const isActive =
                      focusNodeId === edge.sourceId || focusNodeId === edge.targetId;
                    const color = isActive
                      ? (focusedTone?.accent ?? '#5B9BF8')
                      : isDark
                        ? '#7B8599'
                        : '#90A0B7';

                    return (
                      <React.Fragment key={`${edge.sourceId}->${edge.targetId}`}>
                        <Path
                          d={path}
                          stroke={color}
                          strokeWidth={isActive ? 2.2 : 1.4}
                          strokeLinecap="round"
                          fill="none"
                          opacity={focusNodeId ? (isActive ? 0.85 : 0.12) : 0.42}
                        />
                        {isActive ? (
                          <Path
                            d={path}
                            stroke="#FFFFFF"
                            strokeWidth={1.6}
                            strokeDasharray="6,10"
                            strokeDashoffset={flowOffset}
                            strokeLinecap="round"
                            fill="none"
                            opacity={isDark ? 0.42 : 0.65}
                          />
                        ) : null}
                        <Path
                          d={arrowPath}
                          stroke={color}
                          strokeWidth={isActive ? 2.2 : 1.4}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          fill="none"
                          opacity={focusNodeId ? (isActive ? 0.92 : 0.14) : 0.52}
                        />
                      </React.Fragment>
                    );
                  })}

                  {/* Live Magnetic Draft Wire */}
                  {draftWire
                    ? (() => {
                        const targetEnd = draftWire.snappedPort ?? {
                          x: draftWire.pointerX,
                          y: draftWire.pointerY,
                        };
                        const { path, arrowPath } = buildCubicBezierEdge(
                          draftWire.startPort,
                          targetEnd
                        );
                        const wireColor = draftWire.snappedTargetId ? '#E89B54' : palette.accent;
                        return (
                          <>
                            <Path
                              d={path}
                              stroke={wireColor}
                              strokeWidth={2.4}
                              strokeDasharray={draftWire.snappedTargetId ? undefined : '6,6'}
                              strokeLinecap="round"
                              fill="none"
                              opacity={0.92}
                            />
                            <Path
                              d={arrowPath}
                              stroke={wireColor}
                              strokeWidth={2.4}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              fill="none"
                            />
                            {!draftWire.snappedTargetId ? (
                              <Circle
                                cx={draftWire.pointerX}
                                cy={draftWire.pointerY}
                                r={5}
                                fill={wireColor}
                                opacity={0.45}
                              />
                            ) : null}
                          </>
                        );
                      })()
                    : null}

                  {/* Glass Marquee Selection Rectangle */}
                  {marquee ? (
                    <Rect
                      x={Math.min(marquee.x1, marquee.x2)}
                      y={Math.min(marquee.y1, marquee.y2)}
                      width={Math.abs(marquee.x2 - marquee.x1)}
                      height={Math.abs(marquee.y2 - marquee.y1)}
                      rx={12}
                      fill={
                        isDark
                          ? 'rgba(59, 151, 255, 0.16)'
                          : 'rgba(0, 122, 255, 0.12)'
                      }
                      stroke={palette.accent}
                      strokeWidth={1.5}
                    />
                  ) : null}
                </Svg>
              </Pressable>

              {notes.map((note) => {
                const pos = basePositions.get(note.id) ?? { x: 60, y: 60 };
                const isSelected = selectedIds.includes(note.id);
                const isFocusDimmed =
                  Boolean(focusNodeId) &&
                  selectedIds.length <= 1 &&
                  !focusedNeighborSet.has(note.id) &&
                  draftWire?.sourceId !== note.id &&
                  draftWire?.snappedTargetId !== note.id;

                const isGroupFollower =
                  Boolean(liveDrag) &&
                  liveDrag!.id !== note.id &&
                  selectedIds.includes(liveDrag!.id) &&
                  isSelected;

                const siblingRects = cardRects.filter(
                  (r) => r.id !== note.id && !(isSelected && selectedIds.includes(r.id))
                );

                return (
                  <DraggableCanvasCard
                    key={note.id}
                    note={note}
                    posX={pos.x}
                    posY={pos.y}
                    groupDeltaX={isGroupFollower ? liveDrag!.dx : 0}
                    groupDeltaY={isGroupFollower ? liveDrag!.dy : 0}
                    siblingRects={siblingRects}
                    boardScale={camera.scale}
                    dragDisabled={isHandActive || isMarqueeActive || Boolean(draftWire)}
                    isSelected={isSelected}
                    isHovered={hoveredNoteId === note.id}
                    isFocusDimmed={isFocusDimmed}
                    isConnectSource={
                      connectSourceId === note.id || draftWire?.sourceId === note.id
                    }
                    isMagneticSnapTarget={draftWire?.snappedTargetId === note.id}
                    isConnectMode={isConnectMode}
                    isInlineEditing={inlineEditingId === note.id}
                    onHoverChange={(id) => setHoveredNoteId(id)}
                    onPressCard={handlePressCard}
                    onDoublePressCard={(n) => {
                      haptics.light();
                      setSelectedIds([n.id]);
                      setInlineEditingId(n.id);
                    }}
                    onCommitInlineTitle={handleCommitInlineTitle}
                    onCancelInlineEdit={() => setInlineEditingId(null)}
                    onDragMoveLive={(id, x, y, dx, dy, guides) => {
                      setLiveDrag({ id, x, y, dx, dy });
                      setSnapGuides(guides);
                    }}
                    onDragEnd={(id, x, y, dx, dy) => {
                      const movingIds = selectedIds.includes(id) ? selectedIds : [id];
                      pushUndoSnapshot(movingIds);
                      setLiveDrag(null);
                      setSnapGuides([]);
                      if (movingIds.length > 1) {
                        movingIds.forEach((mid) => {
                          if (mid === id) {
                            updateNote(mid, { canvasX: x, canvasY: y });
                          } else {
                            const b = basePositions.get(mid) ?? { x: 60, y: 60 };
                            updateNote(mid, {
                              canvasX: Math.round(
                                Math.max(24, Math.min(CANVAS_SIZE - CARD_WIDTH - 24, b.x + dx))
                              ),
                              canvasY: Math.round(
                                Math.max(
                                  24,
                                  Math.min(
                                    CANVAS_SIZE - CARD_ESTIMATED_HEIGHT - 24,
                                    b.y + dy
                                  )
                                )
                              ),
                            });
                          }
                        });
                      } else {
                        updateNote(id, { canvasX: x, canvasY: y });
                      }
                    }}
                    onLongPressCard={(n) => {
                      haptics.medium();
                      setContextNote(n);
                    }}
                    onStartWire={handleStartWire}
                    onMoveWire={handleMoveWire}
                    onEndWire={handleEndWire}
                  />
                );
              })}

              {/* Floating Action Bar directly ABOVE selected card(s) */}
              {floatingBarPos ? (
                <Animated.View
                  entering={FadeIn.duration(140)}
                  style={[
                    styles.floatingActionAnchor,
                    {
                      left: Math.max(
                        16,
                        Math.min(CANVAS_SIZE - 236, floatingBarPos.centerX - 110)
                      ),
                      top: floatingBarPos.topY,
                    },
                  ]}>
                  <GlassSurface
                    level={3}
                    radius={ConcentricRadii.pill}
                    contentStyle={styles.floatingActionBar}>
                    {selectedIds.length > 1 ? (
                      <Text style={[styles.multiBadge, { color: palette.textSecondary }]}>
                        {selectedIds.length}
                      </Text>
                    ) : null}

                    {/* Color Swatch Button */}
                    <Pressable
                      onPress={() => {
                        haptics.selection();
                        setShowColorPicker((v) => !v);
                      }}
                      accessibilityLabel="Цвет"
                      style={({ pressed }) => [
                        styles.fabActionBtn,
                        pressed && styles.fabPressed,
                      ]}>
                      <View
                        style={[
                          styles.fabColorDot,
                          {
                            backgroundColor:
                              resolveSoftNoteTone(
                                primarySelectedNote?.accentColor,
                                colorScheme
                              ).accent,
                          },
                        ]}
                      />
                    </Pressable>

                    {primarySelectedNote ? (
                      <>
                        <Pressable
                          onPress={() => {
                            haptics.selection();
                            setActiveTool('connect');
                            setConnectSourceId(primarySelectedNote.id);
                          }}
                          accessibilityLabel="Связать"
                          style={({ pressed }) => [
                            styles.fabActionBtn,
                            pressed && styles.fabPressed,
                          ]}>
                          <IOSIcon name="link" size={15} color={palette.text} />
                        </Pressable>

                        <Pressable
                          onPress={() => onOpenNote(primarySelectedNote)}
                          accessibilityLabel="Открыть детали"
                          style={({ pressed }) => [
                            styles.fabActionBtn,
                            pressed && styles.fabPressed,
                          ]}>
                          <IOSIcon name="note" size={15} color={palette.accent} />
                        </Pressable>
                      </>
                    ) : null}

                    <Pressable
                      onPress={() => {
                        haptics.medium();
                        selectedIds.forEach((id) => deleteNote(id));
                        setSelectedIds([]);
                        setShowColorPicker(false);
                      }}
                      accessibilityLabel="Удалить"
                      style={({ pressed }) => [
                        styles.fabActionBtn,
                        pressed && styles.fabPressed,
                      ]}>
                      <IOSIcon name="trash" size={15} color={palette.red} />
                    </Pressable>
                  </GlassSurface>

                  {showColorPicker ? (
                    <GlassSurface
                      level={3}
                      radius={ConcentricRadii.pill}
                      style={styles.colorPopover}
                      contentStyle={styles.colorPopoverInner}>
                      {SoftNotePalettes.map((tone) => (
                        <Pressable
                          key={tone.id}
                          onPress={() => handleApplyColorToSelection(tone.accent)}
                          style={({ pressed }) => [
                            styles.colorSwatchBtn,
                            pressed && styles.fabPressed,
                          ]}>
                          <View
                            style={[styles.colorSwatchDot, { backgroundColor: tone.accent }]}
                          />
                        </Pressable>
                      ))}
                    </GlassSurface>
                  ) : null}
                </Animated.View>
              ) : null}
            </Animated.View>
          </Animated.View>
        </GestureDetector>

        {/* Top Floating Search HUD */}
        <SpatialSearchCapsule
          nodes={searchableNodes}
          placeholder="Найти карточку..."
          onSelectNode={(node) => {
            setSelectedIds([node.id]);
            camera.focusWorldPoint(node.x, node.y, 1);
          }}
          rightSlot={
            <View style={styles.topRightRow}>
              {undoCount > 0 ? (
                <GlassButton
                  icon="undo"
                  size="icon"
                  variant="glass"
                  iconSize={16}
                  accessibilityLabel="Отменить"
                  onPress={handleUndo}
                />
              ) : null}

              {draftWire ? (
                <GlassSurface
                  level={2}
                  radius={ConcentricRadii.pill}
                  borderColor="rgba(232, 155, 84, 0.55)"
                  contentStyle={styles.modeBadge}>
                  <Text style={[styles.modeBadgeText, { color: '#E89B54' }]}>
                    {draftWire.snappedTargetId
                      ? 'Отпустите для связи'
                      : 'Отпустите → новый узел'}
                  </Text>
                </GlassSurface>
              ) : isMarqueeActive ? (
                <GlassSurface
                  level={2}
                  radius={ConcentricRadii.pill}
                  borderColor={`${palette.accent}66`}
                  contentStyle={styles.modeBadge}>
                  <Text style={[styles.modeBadgeText, { color: palette.accent }]}>
                    Выделение рамкой
                  </Text>
                </GlassSurface>
              ) : isConnectMode ? (
                <GlassSurface
                  level={2}
                  radius={ConcentricRadii.pill}
                  borderColor="rgba(232, 155, 84, 0.55)"
                  contentStyle={styles.modeBadge}>
                  <Text style={[styles.modeBadgeText, { color: '#E89B54' }]}>
                    {connectSourceId ? 'Выберите цель' : 'Выберите источник'}
                  </Text>
                </GlassSurface>
              ) : null}
            </View>
          }
        />

        {/* Minimap */}
        <View
          pointerEvents="box-none"
          style={[
            styles.minimapAnchor,
            { bottom: isCompactHud ? 122 : 70 },
          ]}>
          <SpatialMinimap
            visible={minimapOpen}
            worldWidth={CANVAS_SIZE}
            worldHeight={CANVAS_SIZE}
            camera={camera.cameraSnapshot}
            viewport={camera.viewport}
            nodes={minimapNodes}
            edges={minimapEdges}
            onNavigateToWorldPoint={(wx, wy) =>
              camera.focusWorldPoint(wx, wy, camera.cameraSnapshot.scale)
            }
          />
        </View>

        {/* Bottom-Right Zoom Capsule */}
        <View
          pointerEvents="box-none"
          style={[
            styles.zoomAnchor,
            isCompactHud ? styles.zoomAnchorCompact : styles.zoomAnchorWide,
          ]}>
          <SpatialZoomCapsule
            zoomPercent={camera.zoomPercent}
            minimapOpen={minimapOpen}
            onZoomOut={camera.zoomOut}
            onResetZoom100={camera.resetZoom100}
            onZoomIn={camera.zoomIn}
            onFitToView={() => camera.fitToView(true)}
            onToggleMinimap={() => setMinimapOpen((v) => !v)}
          />
        </View>

        {/* Bottom-Center Floating Tool Dock */}
        <View pointerEvents="box-none" style={styles.dockAnchor}>
          <SpatialToolDock
            items={[
              {
                id: 'select',
                icon: 'cursor',
                label: 'Курсор (повторный тап — рамка)',
                active: (activeTool === 'select' || isMarqueeActive) && !camera.spacePressed,
                accentColor: isMarqueeActive ? palette.purple : palette.accent,
                onPress: () => {
                  setConnectSourceId(null);
                  setActiveTool((prev) => (prev === 'select' ? 'marquee' : 'select'));
                },
              },
              {
                id: 'hand',
                icon: 'hand',
                label: 'Рука',
                active: isHandActive,
                onPress: () => {
                  setActiveTool('hand');
                  setConnectSourceId(null);
                },
              },
              {
                id: 'add',
                icon: 'plus',
                label: 'Новый узел',
                accentColor: palette.accent,
                onPress: handleAddNodeAtCenter,
              },
              {
                id: 'connect',
                icon: 'link',
                label: 'Связь',
                active: isConnectMode,
                accentColor: '#E89B54',
                onPress: () => {
                  setActiveTool((prev) => (prev === 'connect' ? 'select' : 'connect'));
                  setConnectSourceId(null);
                },
              },
              {
                id: 'grid',
                icon: 'grid',
                label: 'Авто-раскладка',
                onPress: autoArrange,
              },
            ]}
          />
        </View>
      </View>

      <GlassContextMenu
        visible={Boolean(contextNote)}
        title={contextNote?.title}
        subtitle="Карточка на доске"
        onClose={() => setContextNote(null)}
        items={
          contextNote
            ? [
                {
                  id: 'inline',
                  label: 'Переименовать на доске',
                  icon: 'sparkles',
                  shortcut: '2×Тап',
                  onPress: () => {
                    setSelectedIds([contextNote.id]);
                    setInlineEditingId(contextNote.id);
                  },
                },
                {
                  id: 'open',
                  label: 'Открыть заметку',
                  icon: 'note',
                  shortcut: '↵',
                  onPress: () => onOpenNote(contextNote),
                },
                {
                  id: 'connect',
                  label: 'Провести стрелку к...',
                  icon: 'link',
                  onPress: () => {
                    setActiveTool('connect');
                    setConnectSourceId(contextNote.id);
                  },
                },
                {
                  id: 'pin',
                  label: contextNote.pinned ? 'Открепить' : 'Закрепить',
                  icon: 'pin',
                  iconFilled: contextNote.pinned,
                  onPress: () =>
                    updateNote(contextNote.id, { pinned: !contextNote.pinned }),
                },
                {
                  id: 'task',
                  label: 'Превратить в задачу',
                  icon: 'checkmark',
                  onPress: () => {
                    convertNoteToTask(contextNote.id);
                  },
                },
                {
                  id: 'delete',
                  label: 'Удалить карточку',
                  icon: 'trash',
                  shortcut: '⌫',
                  destructive: true,
                  onPress: () => {
                    deleteNote(contextNote.id);
                    setSelectedIds((prev) => prev.filter((id) => id !== contextNote.id));
                  },
                },
              ]
            : []
        }
      />
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  outerShell: {
    flex: 1,
  },
  container: {
    flex: 1,
    position: 'relative',
  },
  gestureArea: {
    flex: 1,
    overflow: 'hidden',
  },
  boardWorld: {
    position: 'relative',
  },
  cardOuter: {
    position: 'absolute',
    width: CARD_WIDTH,
    elevation: 4,
  },
  glowRing: {
    position: 'absolute',
    top: -6,
    left: -6,
    right: -6,
    bottom: -6,
    borderRadius: ConcentricRadii.card + 6,
    borderWidth: 1.2,
  },
  portHitZone: {
    position: 'absolute',
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  portLeft: {
    left: -14,
    top: '50%',
    marginTop: -14,
  },
  portRight: {
    right: -14,
    top: '50%',
    marginTop: -14,
  },
  portTop: {
    top: -14,
    left: '50%',
    marginLeft: -14,
  },
  portBottom: {
    bottom: -14,
    left: '50%',
    marginLeft: -14,
  },
  portDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
  },
  cardWrap: {
    borderRadius: ConcentricRadii.card,
    overflow: 'hidden',
    position: 'relative',
  },
  cardTopSpecular: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    height: 1,
    zIndex: 2,
  },
  cardInner: {
    padding: 15,
    gap: 7,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  cardTitle: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.15,
    flex: 1,
  },
  inlineTitleInput: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.15,
    flex: 1,
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  cardBody: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 17,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  cardTags: {
    flexDirection: 'row',
    gap: 5,
    flexWrap: 'wrap',
  },
  cardTagPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: ConcentricRadii.pill,
  },
  cardTagText: {
    fontFamily: Fonts.sans,
    fontSize: 10,
    fontWeight: '600',
  },
  connectHint: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    fontWeight: '700',
  },
  floatingActionAnchor: {
    position: 'absolute',
    width: 220,
    alignItems: 'center',
    zIndex: 40,
    gap: 6,
  },
  floatingActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 4,
  },
  multiBadge: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 6,
  },
  fabActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.92 }],
  },
  fabColorDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.75)',
  },
  colorPopover: {
    marginTop: 2,
  },
  colorPopoverInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 5,
    gap: 5,
  },
  colorSwatchBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorSwatchDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  topRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modeBadge: {
    minHeight: 38,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  modeBadgeText: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
  },
  minimapAnchor: {
    position: 'absolute',
    right: 16,
    zIndex: 24,
  },
  zoomAnchor: {
    position: 'absolute',
    right: 16,
    zIndex: 26,
  },
  zoomAnchorWide: {
    bottom: 16,
  },
  zoomAnchorCompact: {
    bottom: 70,
  },
  dockAnchor: {
    position: 'absolute',
    bottom: 16,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 28,
  },
});
