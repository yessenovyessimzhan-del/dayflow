import { BlurView } from 'expo-blur';
import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';

import { IOSIcon } from '@/components/ios-icon';
import { Fonts, Radii, resolveSoftNoteTone } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { NoteItem } from '@/types/planner';
import { getDefaultCanvasPosition, resolveNoteEdges } from '@/utils/knowledge-graph';

const CANVAS_SIZE = 1800;
const CARD_WIDTH = 196;
const CARD_ESTIMATED_HEIGHT = 122;

interface NotesCanvasViewProps {
  notes: NoteItem[];
  onOpenNote: (note: NoteItem) => void;
}

interface DraggableCanvasCardProps {
  note: NoteItem;
  posX: number;
  posY: number;
  boardScale: SharedValue<number>;
  isSelected: boolean;
  isConnectSource: boolean;
  isConnectMode: boolean;
  onPressCard: (note: NoteItem) => void;
  onDragEnd: (noteId: string, x: number, y: number) => void;
  onOpenNote: (note: NoteItem) => void;
}

function DraggableCanvasCard({
  note,
  posX,
  posY,
  boardScale,
  isSelected,
  isConnectSource,
  isConnectMode,
  onPressCard,
  onDragEnd,
  onOpenNote,
}: DraggableCanvasCardProps) {
  const { palette, colorScheme } = usePlanner();
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const tone = resolveSoftNoteTone(note.accentColor, colorScheme);

  const dragGesture = Gesture.Pan()
    .runOnJS(true)
    .minDistance(4)
    .onUpdate((e) => {
      const currentScale = Math.max(0.4, boardScale.get());
      dragX.set(e.translationX / currentScale);
      dragY.set(e.translationY / currentScale);
    })
    .onEnd(() => {
      const nextX = Math.max(24, Math.min(CANVAS_SIZE - CARD_WIDTH - 24, posX + dragX.get()));
      const nextY = Math.max(
        24,
        Math.min(CANVAS_SIZE - CARD_ESTIMATED_HEIGHT - 24, posY + dragY.get())
      );
      dragX.set(0);
      dragY.set(0);
      onDragEnd(note.id, Math.round(nextX), Math.round(nextY));
    });

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: dragX.get() }, { translateY: dragY.get() }],
  }));

  return (
    <GestureDetector gesture={dragGesture}>
      <Animated.View
        style={[
          styles.cardWrap,
          {
            left: posX,
            top: posY,
            backgroundColor: tone.fill,
            borderColor: isConnectSource
              ? '#E89B54'
              : isSelected
                ? tone.accent
                : tone.border,
            borderWidth: isSelected || isConnectSource ? 1.8 : 1,
            shadowColor: tone.accent,
          },
          animatedCardStyle,
        ]}>
        <Pressable
          onPress={() => onPressCard(note)}
          onLongPress={() => onOpenNote(note)}
          style={styles.cardInner}>
          <View style={styles.cardHeaderRow}>
            <View style={[styles.cardDot, { backgroundColor: tone.accent }]} />
            <Text numberOfLines={1} style={[styles.cardTitle, { color: palette.text }]}>
              {note.title}
            </Text>
            {note.pinned ? (
              <IOSIcon name="pin" size={12} filled color="#E89B54" />
            ) : null}
          </View>

          {note.content ? (
            <Text numberOfLines={3} style={[styles.cardBody, { color: palette.textSecondary }]}>
              {note.content}
            </Text>
          ) : (
            <Text style={[styles.cardBody, { color: palette.textTertiary }]}>Пустая карточка</Text>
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
      </Animated.View>
    </GestureDetector>
  );
}

export function NotesCanvasView({ notes, onOpenNote }: NotesCanvasViewProps) {
  const { palette, colorScheme, updateNote, toggleNoteLink } = usePlanner();
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);

  const isDark = colorScheme === 'dark';
  const canvasBg = isDark ? '#121215' : '#F7F8FB';
  const glassFallbackBg = isDark ? 'rgba(30, 30, 34, 0.88)' : 'rgba(255, 255, 255, 0.86)';
  const glassTint = isDark ? 'dark' : 'light';

  const translateX = useSharedValue(-20);
  const translateY = useSharedValue(-20);
  const savedX = useSharedValue(-20);
  const savedY = useSharedValue(-20);
  const scale = useSharedValue(0.86);
  const savedScale = useSharedValue(0.86);

  const positions = useMemo(() => {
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

  const edges = useMemo(() => resolveNoteEdges(notes), [notes]);

  const resetCamera = () => {
    haptics.selection();
    translateX.set(withSpring(-20, { damping: 18, stiffness: 180 }));
    translateY.set(withSpring(-20, { damping: 18, stiffness: 180 }));
    savedX.set(-20);
    savedY.set(-20);
    scale.set(withSpring(0.86, { damping: 18, stiffness: 180 }));
    savedScale.set(0.86);
  };

  const adjustZoom = (factor: number) => {
    haptics.selection();
    const next = Math.max(0.45, Math.min(1.8, savedScale.get() * factor));
    scale.set(withSpring(next, { damping: 18, stiffness: 200 }));
    savedScale.set(next);
  };

  const autoArrange = () => {
    haptics.medium();
    notes.forEach((n, idx) => {
      const pos = getDefaultCanvasPosition(idx);
      updateNote(n.id, { canvasX: pos.x, canvasY: pos.y });
    });
    resetCamera();
  };

  const boardPan = Gesture.Pan()
    .onStart(() => {
      savedX.set(translateX.get());
      savedY.set(translateY.get());
    })
    .onUpdate((e) => {
      translateX.set(savedX.get() + e.translationX);
      translateY.set(savedY.get() + e.translationY);
    })
    .onEnd(() => {
      savedX.set(translateX.get());
      savedY.set(translateY.get());
    });

  const boardPinch = Gesture.Pinch()
    .onStart(() => {
      savedScale.set(scale.get());
    })
    .onUpdate((e) => {
      const next = Math.max(0.42, Math.min(2, savedScale.get() * e.scale));
      scale.set(next);
    })
    .onEnd(() => {
      savedScale.set(scale.get());
    });

  const composedBoardGesture = Gesture.Simultaneous(boardPan, boardPinch);

  const boardAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.get() },
      { translateY: translateY.get() },
      { scale: scale.get() },
    ],
  }));

  const handlePressCard = (note: NoteItem) => {
    haptics.selection();
    if (connectMode) {
      if (!connectSourceId) {
        setConnectSourceId(note.id);
        setSelectedNoteId(note.id);
        return;
      }
      if (connectSourceId === note.id) {
        setConnectSourceId(null);
        return;
      }
      toggleNoteLink(connectSourceId, note.id);
      setConnectSourceId(null);
      setConnectMode(false);
      setSelectedNoteId(note.id);
      return;
    }

    setSelectedNoteId((prev) => (prev === note.id ? null : note.id));
  };

  const selectedNote = notes.find((n) => n.id === selectedNoteId);
  const selectedTone = selectedNote
    ? resolveSoftNoteTone(selectedNote.accentColor, colorScheme)
    : null;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: canvasBg,
          borderColor: palette.separator,
        },
      ]}>
      <GestureDetector gesture={composedBoardGesture}>
        <Animated.View style={styles.gestureArea}>
          <Animated.View
            style={[
              styles.boardWorld,
              { width: CANVAS_SIZE, height: CANVAS_SIZE },
              boardAnimatedStyle,
            ]}>
            <Pressable
              onPress={() => {
                setSelectedNoteId(null);
                if (connectMode) {
                  setConnectMode(false);
                  setConnectSourceId(null);
                }
              }}
              style={StyleSheet.absoluteFill}>
              <Svg width={CANVAS_SIZE} height={CANVAS_SIZE}>
                <Defs>
                  <Pattern
                    id="canvasGrid"
                    width="24"
                    height="24"
                    patternUnits="userSpaceOnUse">
                    <Circle
                      cx="2"
                      cy="2"
                      r="1"
                      fill={isDark ? '#8E8E93' : '#9AA3B2'}
                      opacity={isDark ? 0.16 : 0.24}
                    />
                  </Pattern>
                </Defs>
                <Rect
                  x="0"
                  y="0"
                  width={CANVAS_SIZE}
                  height={CANVAS_SIZE}
                  fill="url(#canvasGrid)"
                />

                {edges.map((edge) => {
                  const srcPos = positions.get(edge.sourceId);
                  const tgtPos = positions.get(edge.targetId);
                  if (!srcPos || !tgtPos) return null;

                  const x1 = srcPos.x + CARD_WIDTH / 2;
                  const y1 = srcPos.y + CARD_ESTIMATED_HEIGHT / 2;
                  const x2 = tgtPos.x + CARD_WIDTH / 2;
                  const y2 = tgtPos.y + CARD_ESTIMATED_HEIGHT / 2;

                  const dx = x2 - x1;
                  const dy = y2 - y1;
                  const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
                  const ux = dx / dist;
                  const uy = dy / dist;

                  const startX = x1 + ux * 46;
                  const startY = y1 + uy * 36;
                  const endX = x2 - ux * 60;
                  const endY = y2 - uy * 48;

                  const midX = (startX + endX) / 2;
                  const midY = (startY + endY) / 2;
                  const ctrlX = midX - uy * 26;
                  const ctrlY = midY + ux * 26;

                  const isActive =
                    selectedNoteId === edge.sourceId || selectedNoteId === edge.targetId;
                  const color = isActive
                    ? (selectedTone?.accent ?? '#5B9BF8')
                    : isDark
                      ? '#7B8494'
                      : '#9AA8BD';

                  // Subtle rounded chevron arrowhead
                  const tipAngle = Math.atan2(endY - ctrlY, endX - ctrlX);
                  const arrowLen = 8;
                  const p1x = endX - arrowLen * Math.cos(tipAngle - 0.5);
                  const p1y = endY - arrowLen * Math.sin(tipAngle - 0.5);
                  const p2x = endX - arrowLen * Math.cos(tipAngle + 0.5);
                  const p2y = endY - arrowLen * Math.sin(tipAngle + 0.5);

                  return (
                    <React.Fragment key={`${edge.sourceId}->${edge.targetId}`}>
                      <Path
                        d={`M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`}
                        stroke={color}
                        strokeWidth={isActive ? 2 : 1.5}
                        strokeLinecap="round"
                        fill="none"
                        opacity={isActive ? 0.85 : 0.45}
                      />
                      <Path
                        d={`M ${p1x} ${p1y} L ${endX} ${endY} L ${p2x} ${p2y}`}
                        stroke={color}
                        strokeWidth={isActive ? 2 : 1.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                        opacity={isActive ? 0.9 : 0.55}
                      />
                    </React.Fragment>
                  );
                })}
              </Svg>
            </Pressable>

            {notes.map((note) => {
              const pos = positions.get(note.id) ?? { x: 60, y: 60 };
              return (
                <DraggableCanvasCard
                  key={note.id}
                  note={note}
                  posX={pos.x}
                  posY={pos.y}
                  boardScale={scale}
                  isSelected={selectedNoteId === note.id}
                  isConnectSource={connectSourceId === note.id}
                  isConnectMode={connectMode}
                  onPressCard={handlePressCard}
                  onDragEnd={(id, x, y) => updateNote(id, { canvasX: x, canvasY: y })}
                  onOpenNote={onOpenNote}
                />
              );
            })}
          </Animated.View>
        </Animated.View>
      </GestureDetector>

      {/* Top Glass Toolbar */}
      <View pointerEvents="box-none" style={styles.topOverlay}>
        <View style={styles.leftActions}>
          <Pressable
            onPress={() => {
              haptics.selection();
              setConnectMode((v) => !v);
              setConnectSourceId(null);
            }}>
            <BlurView
              intensity={Platform.OS === 'ios' ? 65 : 0}
              tint={glassTint}
              style={[
                styles.toolChip,
                {
                  backgroundColor: connectMode
                    ? isDark
                      ? 'rgba(232, 155, 84, 0.22)'
                      : 'rgba(255, 244, 234, 0.94)'
                    : glassFallbackBg,
                  borderColor: connectMode ? 'rgba(232, 155, 84, 0.55)' : palette.separator,
                },
              ]}>
              <IOSIcon
                name="arrowRight"
                size={13}
                color={connectMode ? '#E89B54' : palette.accent}
              />
              <Text
                style={[
                  styles.toolChipText,
                  { color: connectMode ? '#E89B54' : palette.accent },
                ]}>
                {connectMode
                  ? connectSourceId
                    ? 'Выберите цель'
                    : 'Откуда?'
                  : 'Связать'}
              </Text>
            </BlurView>
          </Pressable>

          <Pressable onPress={autoArrange}>
            <BlurView
              intensity={Platform.OS === 'ios' ? 65 : 0}
              tint={glassTint}
              style={[
                styles.toolChip,
                {
                  backgroundColor: glassFallbackBg,
                  borderColor: palette.separator,
                },
              ]}>
              <Text style={[styles.toolChipText, { color: palette.textSecondary }]}>Сетка</Text>
            </BlurView>
          </Pressable>
        </View>

        <BlurView
          intensity={Platform.OS === 'ios' ? 65 : 0}
          tint={glassTint}
          style={[
            styles.zoomGroup,
            { backgroundColor: glassFallbackBg, borderColor: palette.separator },
          ]}>
          <Pressable onPress={() => adjustZoom(1.2)} style={styles.zoomBtn}>
            <Text style={[styles.zoomGlyph, { color: palette.text }]}>+</Text>
          </Pressable>
          <View style={[styles.zoomDivider, { backgroundColor: palette.separator }]} />
          <Pressable onPress={() => adjustZoom(0.84)} style={styles.zoomBtn}>
            <Text style={[styles.zoomGlyph, { color: palette.text }]}>−</Text>
          </Pressable>
          <View style={[styles.zoomDivider, { backgroundColor: palette.separator }]} />
          <Pressable onPress={resetCamera} style={styles.zoomBtn}>
            <IOSIcon name="sparkles" size={14} color={palette.accent} />
          </Pressable>
        </BlurView>
      </View>

      {/* Selected Card Floating Bar */}
      {selectedNote && !connectMode ? (
        <BlurView
          intensity={Platform.OS === 'ios' ? 80 : 0}
          tint={glassTint}
          style={[
            styles.bottomBar,
            { backgroundColor: glassFallbackBg, borderColor: palette.separator },
          ]}>
          <View style={styles.bottomTitleRow}>
            <View
              style={[
                styles.cardDot,
                { backgroundColor: selectedTone?.accent ?? palette.accent },
              ]}
            />
            <Text numberOfLines={1} style={[styles.bottomTitle, { color: palette.text }]}>
              {selectedNote.title}
            </Text>
          </View>
          <View style={styles.bottomActions}>
            <Pressable
              onPress={() => {
                haptics.selection();
                setConnectMode(true);
                setConnectSourceId(selectedNote.id);
              }}
              style={[styles.barBtn, { backgroundColor: palette.inputBackground }]}>
              <Text style={[styles.barBtnText, { color: palette.text }]}>Связать →</Text>
            </Pressable>
            <Pressable
              onPress={() => onOpenNote(selectedNote)}
              style={[styles.barBtn, { backgroundColor: palette.accent }]}>
              <Text style={[styles.barBtnText, { color: '#FFFFFF' }]}>Открыть</Text>
            </Pressable>
          </View>
        </BlurView>
      ) : (
        <BlurView
          intensity={Platform.OS === 'ios' ? 60 : 0}
          tint={glassTint}
          pointerEvents="none"
          style={[
            styles.hintPill,
            { backgroundColor: glassFallbackBg, borderColor: palette.separator },
          ]}>
          <Text style={[styles.hintText, { color: palette.textSecondary }]}>
            Тяните карточки · долгое нажатие — открыть
          </Text>
        </BlurView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    position: 'relative',
  },
  gestureArea: {
    flex: 1,
    overflow: 'hidden',
  },
  boardWorld: {
    position: 'relative',
  },
  cardWrap: {
    position: 'absolute',
    width: CARD_WIDTH,
    borderRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  cardInner: {
    padding: 13,
    gap: 6,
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
    letterSpacing: -0.1,
    flex: 1,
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
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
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
  topOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftActions: {
    flexDirection: 'row',
    gap: 6,
  },
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  toolChipText: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
  },
  zoomGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  zoomBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomGlyph: {
    fontFamily: Fonts.sans,
    fontSize: 16,
    fontWeight: '500',
    lineHeight: 18,
  },
  zoomDivider: {
    width: StyleSheet.hairlineWidth,
    height: 15,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 84,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 8,
    overflow: 'hidden',
  },
  bottomTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  bottomTitle: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  bottomActions: {
    flexDirection: 'row',
    gap: 8,
  },
  barBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  barBtnText: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
  },
  hintPill: {
    position: 'absolute',
    bottom: 14,
    left: 14,
    right: 84,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  hintText: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    fontWeight: '500',
  },
});
