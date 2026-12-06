import { BlurView } from 'expo-blur';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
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
import {
  buildKnowledgeGraph,
  type GraphEdge,
  type GraphNode,
} from '@/utils/knowledge-graph';

interface NotesGraphViewProps {
  notes: NoteItem[];
  onOpenNote: (note: NoteItem) => void;
  onSelectTagFilter?: (tag: string) => void;
}

interface PhysicsBody {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  anchorX: number;
  anchorY: number;
  radius: number;
}

interface PlanetaryNodeProps {
  node: GraphNode;
  x: number;
  y: number;
  boardScale: SharedValue<number>;
  isSelected: boolean;
  isLinkSource: boolean;
  isDimmedByLinkMode: boolean;
  isNeighbor: boolean;
  colorScheme: 'light' | 'dark';
  labelBg: string;
  separatorColor: string;
  onTap: (node: GraphNode) => void;
  onLongPress: (node: GraphNode) => void;
  onDragStart: (nodeId: string) => void;
  onDragMove: (nodeId: string, dx: number, dy: number) => void;
  onDragEnd: (nodeId: string) => void;
}

function PlanetaryNode({
  node,
  x,
  y,
  boardScale,
  isSelected,
  isLinkSource,
  isDimmedByLinkMode,
  isNeighbor,
  colorScheme,
  labelBg,
  separatorColor,
  onTap,
  onLongPress,
  onDragStart,
  onDragMove,
  onDragEnd,
}: PlanetaryNodeProps) {
  const size = node.radius * 2;
  const haloSize = size + 14;
  const isHub = node.kind === 'note' && node.degree >= 2;
  const tone = resolveSoftNoteTone(node.color, colorScheme);

  const panNodeGesture = Gesture.Pan()
    .runOnJS(true)
    .minDistance(3)
    .onStart(() => {
      onDragStart(node.id);
    })
    .onUpdate((e) => {
      const s = Math.max(0.4, boardScale.get());
      onDragMove(node.id, e.translationX / s, e.translationY / s);
    })
    .onEnd(() => {
      onDragEnd(node.id);
    });

  return (
    <GestureDetector gesture={panNodeGesture}>
      <View
        style={[
          styles.nodeAnchor,
          {
            left: x - 76,
            top: y - haloSize / 2,
            opacity: isDimmedByLinkMode ? 0.22 : isNeighbor ? 1 : 0.2,
          },
        ]}>
        <View
          style={[
            styles.haloWrap,
            {
              width: haloSize,
              height: haloSize,
              borderRadius: node.kind === 'task' ? 12 : haloSize / 2,
              backgroundColor:
                isSelected || isHub || isLinkSource ? tone.halo : 'transparent',
            },
          ]}>
          <Pressable
            onPress={() => onTap(node)}
            onLongPress={() => onLongPress(node)}
            hitSlop={8}
            style={[
              styles.nodeCircle,
              {
                width: size,
                height: size,
                borderRadius: node.kind === 'task' ? 8 : node.radius,
                backgroundColor: tone.fill,
                borderColor: isLinkSource
                  ? '#E89B54'
                  : isSelected
                    ? tone.accent
                    : tone.border,
                borderWidth: isSelected || isLinkSource ? 2 : 1.4,
                shadowColor: tone.accent,
                shadowOpacity: isSelected ? 0.25 : 0.1,
              },
            ]}>
            {node.kind === 'tag' ? (
              <Text style={[styles.tagNodeGlyph, { color: tone.accent }]}>#</Text>
            ) : node.kind === 'task' ? (
              <IOSIcon name="checkmark" size={11} color={tone.accent} weight="bold" />
            ) : isHub ? (
              <Text style={[styles.hubDegreeText, { color: tone.accent }]}>{node.degree}</Text>
            ) : (
              <View style={[styles.innerDot, { backgroundColor: tone.accent }]} />
            )}
          </Pressable>
        </View>

        <View
          style={[
            styles.nodeLabelPill,
            {
              backgroundColor: isSelected ? tone.accent : labelBg,
              borderColor: isSelected ? tone.accent : separatorColor,
            },
          ]}>
          <Text
            numberOfLines={1}
            style={[
              styles.nodeLabel,
              {
                color: isSelected ? '#FFFFFF' : colorScheme === 'dark' ? '#FFFFFF' : '#1C1C1E',
                fontWeight: isHub ? '600' : '500',
                fontSize: isHub ? 12 : 11,
              },
            ]}>
            {node.label}
          </Text>
        </View>
      </View>
    </GestureDetector>
  );
}

export function NotesGraphView({
  notes,
  onOpenNote,
  onSelectTagFilter,
}: NotesGraphViewProps) {
  const { palette, colorScheme, tasks, toggleTaskCompletion, toggleNoteLink } = usePlanner();
  const [showTags, setShowTags] = useState(true);
  const [showTasks, setShowTasks] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [linkSourceNoteId, setLinkSourceNoteId] = useState<string | null>(null);
  const [isLinkingMode, setIsLinkingMode] = useState(false);
  const [viewport, setViewport] = useState({ width: 360, height: 480 });

  const isDark = colorScheme === 'dark';
  const canvasBg = isDark ? '#121215' : '#F7F8FB';
  const glassFallbackBg = isDark ? 'rgba(30, 30, 34, 0.88)' : 'rgba(255, 255, 255, 0.86)';
  const glassTint = isDark ? 'dark' : 'light';
  const labelBg = isDark ? 'rgba(28, 28, 32, 0.85)' : 'rgba(255, 255, 255, 0.88)';

  const graph = useMemo(
    () =>
      buildKnowledgeGraph({
        notes,
        tasks,
        showTags,
        showTasks,
        accentColor: '#5B9BF8',
        tagColor: '#9D84E8',
        taskColor: '#52B788',
      }),
    [notes, tasks, showTags, showTasks]
  );

  // Live planetary physics simulation state
  const bodiesRef = useRef<Map<string, PhysicsBody>>(new Map());
  const edgesRef = useRef<GraphEdge[]>(graph.edges);
  const draggedIdRef = useRef<string | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({});

  useEffect(() => {
    edgesRef.current = graph.edges;
    const nextBodies = new Map<string, PhysicsBody>();
    const initialPositions: Record<string, { x: number; y: number }> = {};

    graph.nodes.forEach((n) => {
      const existing = bodiesRef.current.get(n.id);
      const body: PhysicsBody = {
        id: n.id,
        x: existing ? existing.x : n.x,
        y: existing ? existing.y : n.y,
        vx: existing ? existing.vx : 0,
        vy: existing ? existing.vy : 0,
        anchorX: n.x,
        anchorY: n.y,
        radius: n.radius,
      };
      nextBodies.set(n.id, body);
      initialPositions[n.id] = { x: body.x, y: body.y };
    });

    bodiesRef.current = nextBodies;
    setPositions(initialPositions);
  }, [graph]);

  const stopPhysics = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => () => stopPhysics(), [stopPhysics]);

  const wakePhysics = useCallback(() => {
    if (rafRef.current !== null) return;

    function tick() {
      const bodies = Array.from(bodiesRef.current.values());
      const edges = edgesRef.current;
      const draggedId = draggedIdRef.current;

      // Gentle planetary repulsion so nodes drift apart smoothly when touched
      for (let i = 0; i < bodies.length; i += 1) {
        for (let j = i + 1; j < bodies.length; j += 1) {
          const a = bodies[i];
          const b = bodies[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let distSq = dx * dx + dy * dy;
          if (distSq < 4) {
            dx = 2;
            dy = 2;
            distSq = 8;
          }
          const dist = Math.sqrt(distSq);
          const minDist = a.radius + b.radius + 68;
          if (dist < minDist * 1.45) {
            const push = ((minDist * 1.45 - dist) / minDist) * 0.65;
            const fx = (dx / dist) * push;
            const fy = (dy / dist) * push;
            if (a.id !== draggedId) {
              a.vx -= fx;
              a.vy -= fy;
            }
            if (b.id !== draggedId) {
              b.vx += fx;
              b.vy += fy;
            }
          }
        }
      }

      // Connected planets follow softly along elastic springs
      edges.forEach((edge) => {
        const src = bodiesRef.current.get(edge.source);
        const tgt = bodiesRef.current.get(edge.target);
        if (!src || !tgt) return;
        const dx = tgt.x - src.x;
        const dy = tgt.y - src.y;
        const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const rest = src.radius + tgt.radius + 95;
        const pull = (dist - rest) * 0.032;
        const fx = (dx / dist) * pull;
        const fy = (dy / dist) * pull;
        if (src.id !== draggedId) {
          src.vx += fx;
          src.vy += fy;
        }
        if (tgt.id !== draggedId) {
          tgt.vx -= fx;
          tgt.vy -= fy;
        }
      });

      // Anchor memory + smooth space-like damping
      let totalEnergy = draggedId ? 1 : 0;
      const nextPos: Record<string, { x: number; y: number }> = {};

      bodies.forEach((b) => {
        if (b.id !== draggedId) {
          b.vx = (b.vx + (b.anchorX - b.x) * 0.018) * 0.84;
          b.vy = (b.vy + (b.anchorY - b.y) * 0.018) * 0.84;
          b.x = Math.max(65, Math.min(graph.width - 65, b.x + b.vx));
          b.y = Math.max(65, Math.min(graph.height - 65, b.y + b.vy));
          totalEnergy += Math.abs(b.vx) + Math.abs(b.vy);
        }
        nextPos[b.id] = { x: b.x, y: b.y };
      });

      setPositions(nextPos);

      if (totalEnergy > 0.14) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    }

    rafRef.current = requestAnimationFrame(tick);
  }, [graph.width, graph.height]);

  const pulseFromNode = useCallback(
    (nodeId: string) => {
      const center = bodiesRef.current.get(nodeId);
      if (!center) return;
      bodiesRef.current.forEach((b) => {
        if (b.id === nodeId) return;
        const dx = b.x - center.x;
        const dy = b.y - center.y;
        const dist = Math.max(18, Math.sqrt(dx * dx + dy * dy));
        if (dist < 240) {
          const impulse = (1 - dist / 240) * 5.2;
          b.vx += (dx / dist) * impulse;
          b.vy += (dy / dist) * impulse;
        }
      });
      wakePhysics();
    },
    [wakePhysics]
  );

  const handleNodeDragStart = useCallback(
    (nodeId: string) => {
      haptics.light();
      const body = bodiesRef.current.get(nodeId);
      if (body) {
        dragOriginRef.current = { x: body.x, y: body.y };
      }
      draggedIdRef.current = nodeId;
      wakePhysics();
    },
    [wakePhysics]
  );

  const handleNodeDragMove = useCallback(
    (nodeId: string, deltaX: number, deltaY: number) => {
      const body = bodiesRef.current.get(nodeId);
      if (!body) return;
      body.x = Math.max(65, Math.min(graph.width - 65, dragOriginRef.current.x + deltaX));
      body.y = Math.max(65, Math.min(graph.height - 65, dragOriginRef.current.y + deltaY));
      body.vx = 0;
      body.vy = 0;
      wakePhysics();
    },
    [graph.width, graph.height, wakePhysics]
  );

  const handleNodeDragEnd = useCallback(
    (nodeId: string) => {
      const body = bodiesRef.current.get(nodeId);
      if (body) {
        // Gently shift anchor slightly toward where user dragged, then float smoothly
        body.anchorX = body.anchorX * 0.55 + body.x * 0.45;
        body.anchorY = body.anchorY * 0.55 + body.y * 0.45;
      }
      draggedIdRef.current = null;
      wakePhysics();
    },
    [wakePhysics]
  );

  const nodeMap = useMemo(
    () => new Map(graph.nodes.map((n) => [n.id, n])),
    [graph.nodes]
  );

  const neighborSet = useMemo(() => {
    const set = new Set<string>();
    if (!selectedNodeId) return set;
    set.add(selectedNodeId);
    graph.edges.forEach((edge) => {
      if (edge.source === selectedNodeId) set.add(edge.target);
      if (edge.target === selectedNodeId) set.add(edge.source);
    });
    return set;
  }, [selectedNodeId, graph.edges]);

  const getCenteredPosition = (vpWidth: number, vpHeight: number) => ({
    x: vpWidth / 2 - graph.centerX,
    y: vpHeight / 2 - graph.centerY,
  });

  const startPos = getCenteredPosition(viewport.width, viewport.height);
  const translateX = useSharedValue(startPos.x);
  const translateY = useSharedValue(startPos.y);
  const savedX = useSharedValue(startPos.x);
  const savedY = useSharedValue(startPos.y);
  const scale = useSharedValue(graph.fitScale);
  const savedScale = useSharedValue(graph.fitScale);

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0 && (width !== viewport.width || height !== viewport.height)) {
      setViewport({ width, height });
      const pos = getCenteredPosition(width, height);
      translateX.set(pos.x);
      translateY.set(pos.y);
      savedX.set(pos.x);
      savedY.set(pos.y);
      scale.set(graph.fitScale);
      savedScale.set(graph.fitScale);
    }
  };

  const resetCamera = () => {
    haptics.selection();
    graph.nodes.forEach((n) => {
      const b = bodiesRef.current.get(n.id);
      if (b) {
        b.anchorX = n.x;
        b.anchorY = n.y;
      }
    });
    wakePhysics();
    const pos = getCenteredPosition(viewport.width, viewport.height);
    translateX.set(withSpring(pos.x, { damping: 18, stiffness: 180 }));
    translateY.set(withSpring(pos.y, { damping: 18, stiffness: 180 }));
    savedX.set(pos.x);
    savedY.set(pos.y);
    scale.set(withSpring(graph.fitScale, { damping: 18, stiffness: 180 }));
    savedScale.set(graph.fitScale);
  };

  const adjustZoom = (factor: number) => {
    haptics.selection();
    const next = Math.max(0.42, Math.min(2.2, savedScale.get() * factor));
    scale.set(withSpring(next, { damping: 18, stiffness: 200 }));
    savedScale.set(next);
  };

  const panGesture = Gesture.Pan()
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

  const pinchGesture = Gesture.Pinch()
    .onStart(() => {
      savedScale.set(scale.get());
    })
    .onUpdate((e) => {
      const next = Math.max(0.4, Math.min(2.4, savedScale.get() * e.scale));
      scale.set(next);
    })
    .onEnd(() => {
      savedScale.set(scale.get());
    });

  const composedGesture = Gesture.Simultaneous(panGesture, pinchGesture);

  const canvasAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.get() },
      { translateY: translateY.get() },
      { scale: scale.get() },
    ],
  }));

  const selectedNode: GraphNode | undefined = selectedNodeId
    ? nodeMap.get(selectedNodeId)
    : undefined;

  const selectedTone = selectedNode
    ? resolveSoftNoteTone(selectedNode.color, colorScheme)
    : null;

  const handlePressNode = (node: GraphNode) => {
    haptics.selection();
    pulseFromNode(node.id);

    if (isLinkingMode) {
      if (node.kind !== 'note' || !node.note) return;
      if (!linkSourceNoteId) {
        setLinkSourceNoteId(node.note.id);
        setSelectedNodeId(node.id);
        return;
      }
      if (linkSourceNoteId === node.note.id) {
        setLinkSourceNoteId(null);
        setIsLinkingMode(false);
        return;
      }
      toggleNoteLink(linkSourceNoteId, node.note.id);
      setIsLinkingMode(false);
      setLinkSourceNoteId(null);
      setSelectedNodeId(node.id);
      return;
    }

    setSelectedNodeId((prev) => (prev === node.id ? null : node.id));
  };

  const startLinkingFromNote = (noteId?: string) => {
    haptics.selection();
    setIsLinkingMode(true);
    setLinkSourceNoteId(noteId ?? null);
  };

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.container,
        {
          backgroundColor: canvasBg,
          borderColor: palette.separator,
        },
      ]}>
      <GestureDetector gesture={composedGesture}>
        <Animated.View style={styles.gestureArea}>
          <Animated.View
            style={[
              styles.world,
              { width: graph.width, height: graph.height },
              canvasAnimatedStyle,
            ]}>
            <Pressable
              onPress={() => {
                setSelectedNodeId(null);
                setIsLinkingMode(false);
                setLinkSourceNoteId(null);
              }}
              style={StyleSheet.absoluteFill}>
              <Svg width={graph.width} height={graph.height}>
                <Defs>
                  <Pattern
                    id="graphDots"
                    width="26"
                    height="26"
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
                  width={graph.width}
                  height={graph.height}
                  fill="url(#graphDots)"
                />

                {graph.edges.map((edge) => {
                  const srcNode = nodeMap.get(edge.source);
                  const tgtNode = nodeMap.get(edge.target);
                  if (!srcNode || !tgtNode) return null;

                  const srcPos = positions[edge.source] ?? srcNode;
                  const tgtPos = positions[edge.target] ?? tgtNode;

                  const isHighlighted =
                    !selectedNodeId ||
                    edge.source === selectedNodeId ||
                    edge.target === selectedNodeId;

                  const dx = tgtPos.x - srcPos.x;
                  const dy = tgtPos.y - srcPos.y;
                  const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
                  const curveOffset = Math.min(28, dist * 0.12);
                  const mx = (srcPos.x + tgtPos.x) / 2 - (dy / dist) * curveOffset;
                  const my = (srcPos.y + tgtPos.y) / 2 + (dx / dist) * curveOffset;

                  const baseStroke = isDark ? '#7B8494' : '#94A1B5';
                  const activeStroke = selectedTone?.accent ?? '#5B9BF8';
                  const strokeColor =
                    selectedNodeId && isHighlighted ? activeStroke : baseStroke;

                  return (
                    <Path
                      key={edge.id}
                      d={`M ${srcPos.x} ${srcPos.y} Q ${mx} ${my} ${tgtPos.x} ${tgtPos.y}`}
                      stroke={strokeColor}
                      strokeWidth={
                        edge.kind === 'link'
                          ? isHighlighted && selectedNodeId
                            ? 2.2
                            : 1.5
                          : 1.15
                      }
                      strokeDasharray={edge.kind === 'task-tag' ? '4,4' : undefined}
                      strokeLinecap="round"
                      fill="none"
                      opacity={
                        isHighlighted
                          ? selectedNodeId
                            ? 0.72
                            : edge.kind === 'link'
                              ? 0.48
                              : 0.3
                          : 0.08
                      }
                    />
                  );
                })}
              </Svg>
            </Pressable>

            {/* Draggable Planetary Nodes */}
            {graph.nodes.map((node) => {
              const live = positions[node.id] ?? { x: node.x, y: node.y };
              const isSelected = node.id === selectedNodeId;
              const isLinkSource =
                Boolean(linkSourceNoteId) && node.note?.id === linkSourceNoteId;
              const isDimmedByLinkMode = isLinkingMode && node.kind !== 'note';
              const isNeighbor = !selectedNodeId || neighborSet.has(node.id);

              return (
                <PlanetaryNode
                  key={node.id}
                  node={node}
                  x={live.x}
                  y={live.y}
                  boardScale={scale}
                  isSelected={isSelected}
                  isLinkSource={isLinkSource}
                  isDimmedByLinkMode={isDimmedByLinkMode}
                  isNeighbor={isNeighbor}
                  colorScheme={colorScheme}
                  labelBg={labelBg}
                  separatorColor={palette.separator}
                  onTap={handlePressNode}
                  onLongPress={(n) => {
                    if (n.note) onOpenNote(n.note);
                  }}
                  onDragStart={handleNodeDragStart}
                  onDragMove={handleNodeDragMove}
                  onDragEnd={handleNodeDragEnd}
                />
              );
            })}
          </Animated.View>
        </Animated.View>
      </GestureDetector>

      {/* Top Glass Controls */}
      <View pointerEvents="box-none" style={styles.topOverlay}>
        <View style={styles.filterPills}>
          <Pressable
            onPress={() => {
              if (isLinkingMode) {
                setIsLinkingMode(false);
                setLinkSourceNoteId(null);
              } else {
                startLinkingFromNote(selectedNode?.note?.id);
              }
            }}>
            <BlurView
              intensity={Platform.OS === 'ios' ? 65 : 0}
              tint={glassTint}
              style={[
                styles.overlayChip,
                {
                  backgroundColor: isLinkingMode
                    ? isDark
                      ? 'rgba(232, 155, 84, 0.22)'
                      : 'rgba(255, 244, 234, 0.94)'
                    : glassFallbackBg,
                  borderColor: isLinkingMode ? 'rgba(232, 155, 84, 0.55)' : palette.separator,
                },
              ]}>
              <Text
                style={[
                  styles.overlayChipText,
                  { color: isLinkingMode ? '#E89B54' : palette.accent },
                ]}>
                {isLinkingMode
                  ? linkSourceNoteId
                    ? 'Выберите 2-ю'
                    : 'Выберите 1-ю'
                  : '+ Связать'}
              </Text>
            </BlurView>
          </Pressable>

          <Pressable
            onPress={() => {
              haptics.selection();
              setShowTags((v) => !v);
            }}>
            <BlurView
              intensity={Platform.OS === 'ios' ? 65 : 0}
              tint={glassTint}
              style={[
                styles.overlayChip,
                {
                  backgroundColor: showTags
                    ? isDark
                      ? 'rgba(157, 132, 232, 0.22)'
                      : 'rgba(244, 240, 255, 0.94)'
                    : glassFallbackBg,
                  borderColor: showTags ? 'rgba(157, 132, 232, 0.45)' : palette.separator,
                },
              ]}>
              <Text
                style={[
                  styles.overlayChipText,
                  { color: showTags ? '#9D84E8' : palette.textSecondary },
                ]}>
                #Теги
              </Text>
            </BlurView>
          </Pressable>

          <Pressable
            onPress={() => {
              haptics.selection();
              setShowTasks((v) => !v);
            }}>
            <BlurView
              intensity={Platform.OS === 'ios' ? 65 : 0}
              tint={glassTint}
              style={[
                styles.overlayChip,
                {
                  backgroundColor: showTasks
                    ? isDark
                      ? 'rgba(82, 183, 136, 0.22)'
                      : 'rgba(236, 248, 242, 0.94)'
                    : glassFallbackBg,
                  borderColor: showTasks ? 'rgba(82, 183, 136, 0.45)' : palette.separator,
                },
              ]}>
              <Text
                style={[
                  styles.overlayChipText,
                  { color: showTasks ? '#52B788' : palette.textSecondary },
                ]}>
                Задачи
              </Text>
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
          <Pressable onPress={() => adjustZoom(1.22)} style={styles.zoomBtn}>
            <Text style={[styles.zoomGlyph, { color: palette.text }]}>+</Text>
          </Pressable>
          <View style={[styles.zoomDivider, { backgroundColor: palette.separator }]} />
          <Pressable onPress={() => adjustZoom(0.82)} style={styles.zoomBtn}>
            <Text style={[styles.zoomGlyph, { color: palette.text }]}>−</Text>
          </Pressable>
          <View style={[styles.zoomDivider, { backgroundColor: palette.separator }]} />
          <Pressable onPress={resetCamera} style={styles.zoomBtn}>
            <IOSIcon name="sparkles" size={14} color={palette.accent} />
          </Pressable>
        </BlurView>
      </View>

      {/* Bottom Selected Node Inspector */}
      {selectedNode && !isLinkingMode ? (
        <BlurView
          intensity={Platform.OS === 'ios' ? 80 : 0}
          tint={glassTint}
          style={[
            styles.inspectorCard,
            {
              backgroundColor: glassFallbackBg,
              borderColor: palette.separator,
            },
          ]}>
          <View style={styles.inspectorLeft}>
            <View style={styles.inspectorTitleRow}>
              <View
                style={[
                  styles.inspectorDot,
                  { backgroundColor: selectedTone?.accent ?? palette.accent },
                ]}
              />
              <Text numberOfLines={1} style={[styles.inspectorTitle, { color: palette.text }]}>
                {selectedNode.label}
              </Text>
              <View
                style={[
                  styles.degreePill,
                  { backgroundColor: selectedTone?.halo ?? palette.inputBackground },
                ]}>
                <Text
                  style={[
                    styles.degreeText,
                    { color: selectedTone?.accent ?? palette.textSecondary },
                  ]}>
                  {selectedNode.degree}
                </Text>
              </View>
            </View>
            {selectedNode.note?.content ? (
              <Text
                numberOfLines={2}
                style={[styles.inspectorSnippet, { color: palette.textSecondary }]}>
                {selectedNode.note.content}
              </Text>
            ) : selectedNode.kind === 'tag' ? (
              <Text style={[styles.inspectorSnippet, { color: palette.textSecondary }]}>
                Тег объединяет заметки и задачи.
              </Text>
            ) : selectedNode.task ? (
              <Text style={[styles.inspectorSnippet, { color: palette.textSecondary }]}>
                Задача · {selectedNode.task.tags.map((t) => `#${t}`).join(' ')}
              </Text>
            ) : null}

            {selectedNode.note ? (
              <View style={styles.inspectorButtonsRow}>
                <Pressable
                  onPress={() => startLinkingFromNote(selectedNode.note!.id)}
                  style={[styles.secondaryAction, { backgroundColor: palette.inputBackground }]}>
                  <Text style={[styles.secondaryActionText, { color: palette.text }]}>
                    + Связать
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => onOpenNote(selectedNode.note!)}
                  style={[styles.inspectorAction, { backgroundColor: palette.accent }]}>
                  <Text style={styles.inspectorActionText}>Открыть</Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          {selectedNode.tag && onSelectTagFilter ? (
            <Pressable
              onPress={() => onSelectTagFilter(selectedNode.tag!)}
              style={[styles.inspectorAction, { backgroundColor: '#9D84E8' }]}>
              <Text style={styles.inspectorActionText}>Фильтр</Text>
            </Pressable>
          ) : selectedNode.task ? (
            <Pressable
              onPress={() => {
                toggleTaskCompletion(selectedNode.task!.id);
                setSelectedNodeId(null);
              }}
              style={[styles.inspectorAction, { backgroundColor: '#52B788' }]}>
              <Text style={styles.inspectorActionText}>Готово</Text>
            </Pressable>
          ) : null}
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
            {isLinkingMode
              ? 'Нажмите на другую заметку, чтобы связать'
              : 'Тяните точки как планеты · чем больше связей, тем крупнее узел'}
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
  world: {
    position: 'relative',
  },
  nodeAnchor: {
    position: 'absolute',
    width: 152,
    alignItems: 'center',
    gap: 4,
  },
  haloWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
    elevation: 2,
  },
  innerDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  hubDegreeText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '700',
  },
  tagNodeGlyph: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '700',
  },
  nodeLabelPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 140,
  },
  nodeLabel: {
    fontFamily: Fonts.sans,
    textAlign: 'center',
  },
  topOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  filterPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  overlayChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  overlayChipText: {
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
  inspectorCard: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 84,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    overflow: 'hidden',
  },
  inspectorLeft: {
    flex: 1,
    gap: 5,
  },
  inspectorTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inspectorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  inspectorTitle: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
  },
  degreePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 7,
  },
  degreeText: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    fontWeight: '700',
  },
  inspectorSnippet: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 16,
  },
  inspectorButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  secondaryAction: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  secondaryActionText: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
  },
  inspectorAction: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  inspectorActionText: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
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
