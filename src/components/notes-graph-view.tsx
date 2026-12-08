import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeInDown,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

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
import {
  ConcentricRadii,
  SpringPresets,
  TypographyTokens,
} from '@/constants/design-tokens';
import { Fonts, resolveSoftNoteTone } from '@/constants/theme';
import { useSpatialCamera } from '@/hooks/use-spatial-camera';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { NoteItem } from '@/types/planner';
import {
  buildKnowledgeGraph,
  type GraphEdge,
  type GraphNode,
} from '@/utils/knowledge-graph';
import type { WorldBounds } from '@/utils/spatial-camera';

interface NotesGraphViewProps {
  notes: NoteItem[];
  onOpenNote: (note: NoteItem) => void;
  onCreateNote?: () => void;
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
  dragDisabled: boolean;
  isSelected: boolean;
  isHovered: boolean;
  isLinkSource: boolean;
  isDimmedByLinkMode: boolean;
  isNeighbor: boolean;
  colorScheme: 'light' | 'dark';
  labelBg: string;
  separatorColor: string;
  onHoverChange: (nodeId: string | null) => void;
  onTap: (node: GraphNode) => void;
  onLongPress: (node: GraphNode) => void;
  onDragStart: (nodeId: string) => void;
  onDragMove: (nodeId: string, dx: number, dy: number) => void;
  onDragEnd: (nodeId: string) => void;
}

/** 60 FPS fast-glass planetary node with spring drag-lift & hover focus */
function PlanetaryNode({
  node,
  x,
  y,
  boardScale,
  dragDisabled,
  isSelected,
  isHovered,
  isLinkSource,
  isDimmedByLinkMode,
  isNeighbor,
  colorScheme,
  labelBg,
  separatorColor,
  onHoverChange,
  onTap,
  onLongPress,
  onDragStart,
  onDragMove,
  onDragEnd,
}: PlanetaryNodeProps) {
  const size = node.radius * 2;
  const haloSize = size + (isSelected || isHovered ? 22 : 14);
  const isHub = node.kind === 'note' && node.degree >= 2;
  const tone = resolveSoftNoteTone(node.color, colorScheme);
  const liftScale = useSharedValue(1);

  const panNodeGesture = Gesture.Pan()
    .enabled(!dragDisabled)
    .runOnJS(true)
    .minDistance(3)
    .onStart(() => {
      liftScale.set(withSpring(1.07, SpringPresets.snappy));
      onDragStart(node.id);
    })
    .onUpdate((e) => {
      const s = Math.max(0.35, boardScale.get());
      onDragMove(node.id, e.translationX / s, e.translationY / s);
    })
    .onEnd(() => {
      liftScale.set(withSpring(1, SpringPresets.fluid));
      onDragEnd(node.id);
    });

  const liftStyle = useAnimatedStyle(() => ({
    transform: [{ scale: liftScale.get() }],
  }));

  return (
    <GestureDetector gesture={panNodeGesture}>
      <Animated.View
        style={[
          styles.nodeAnchor,
          {
            left: x - 78,
            top: y - haloSize / 2,
            opacity: isDimmedByLinkMode ? 0.2 : isNeighbor ? 1 : 0.24,
          },
          liftStyle,
        ]}>
        <View
          style={[
            styles.haloWrap,
            {
              width: haloSize,
              height: haloSize,
              borderRadius: node.kind === 'task' ? 14 : haloSize / 2,
              backgroundColor:
                isSelected || isHovered || isHub || isLinkSource ? tone.halo : 'transparent',
              borderWidth: isSelected || isHovered ? 1.2 : 0,
              borderColor: isSelected || isHovered ? `${tone.accent}52` : 'transparent',
            },
          ]}>
          <Pressable
            onHoverIn={() => onHoverChange(node.id)}
            onHoverOut={() => onHoverChange(null)}
            onPress={() => onTap(node)}
            onLongPress={() => onLongPress(node)}
            hitSlop={10}
            style={[
              styles.nodeCircle,
              {
                width: size,
                height: size,
                borderRadius: node.kind === 'task' ? 9 : node.radius,
                backgroundColor: tone.fill,
                borderColor: isLinkSource
                  ? '#E89B54'
                  : isSelected || isHovered
                    ? tone.accent
                    : tone.border,
                borderWidth: isSelected || isHovered || isLinkSource ? 2 : 1.4,
                shadowColor: tone.accent,
                shadowOpacity: isSelected || isHovered ? 0.36 : isHub ? 0.18 : 0.08,
                shadowRadius: isSelected || isHovered ? 15 : 8,
              },
            ]}>
            <View pointerEvents="none" style={styles.nodeSpecular} />
            {node.kind === 'tag' ? (
              <Text style={[styles.tagNodeGlyph, { color: tone.accent }]}>#</Text>
            ) : node.kind === 'task' ? (
              <IOSIcon name="checkmark" size={11} color={tone.accent} weight="bold" />
            ) : isHub ? (
              <Text style={[styles.hubDegreeText, TypographyTokens.tabular, { color: tone.accent }]}>
                {node.degree}
              </Text>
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
                color: isSelected ? '#FFFFFF' : colorScheme === 'dark' ? '#F8FAFC' : '#0F172A',
                fontWeight: isHub || isSelected ? '600' : '500',
                fontSize: isHub ? 12 : 11,
              },
            ]}>
            {node.label}
          </Text>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

export function NotesGraphView({
  notes,
  onOpenNote,
  onCreateNote,
  onSelectTagFilter,
}: NotesGraphViewProps) {
  const {
    palette,
    colorScheme,
    tasks,
    toggleTaskCompletion,
    toggleNoteLink,
    updateNote,
    deleteNote,
    convertNoteToTask,
  } = usePlanner();

  const [showTags, setShowTags] = useState(true);
  const [showTasks, setShowTasks] = useState(false);
  const [handMode, setHandMode] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [flowOffset, setFlowOffset] = useState(0);
  const [linkSourceNoteId, setLinkSourceNoteId] = useState<string | null>(null);
  const [isLinkingMode, setIsLinkingMode] = useState(false);
  const [minimapOpen, setMinimapOpen] = useState(false);
  const [contextNote, setContextNote] = useState<NoteItem | null>(null);

  const focusNodeId = hoveredNodeId ?? selectedNodeId;

  useEffect(() => {
    if (!focusNodeId) return;
    const timer = setInterval(() => {
      setFlowOffset((prev) => (prev - 2) % 16);
    }, 60);
    return () => clearInterval(timer);
  }, [focusNodeId]);

  // Keyboard shortcuts on Web (Esc clears selection/linking, Delete deletes selected note)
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

      if (e.key === 'Escape') {
        setSelectedNodeId(null);
        setIsLinkingMode(false);
        setLinkSourceNoteId(null);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNodeId?.startsWith('note:')) {
        e.preventDefault();
        const id = selectedNodeId.slice(5);
        deleteNote(id);
        setSelectedNodeId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedNodeId, deleteNote]);

  const isDark = colorScheme === 'dark';
  const canvasBg = isDark ? 'rgba(13, 15, 22, 0.72)' : 'rgba(248, 250, 255, 0.76)';
  const labelBg = isDark ? 'rgba(24, 27, 36, 0.88)' : 'rgba(255, 255, 255, 0.90)';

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
        body.anchorX = body.anchorX * 0.55 + body.x * 0.45;
        body.anchorY = body.anchorY * 0.55 + body.y * 0.45;
      }
      draggedIdRef.current = null;
      wakePhysics();
    },
    [wakePhysics]
  );

  const getFitBounds = useCallback((): WorldBounds => {
    if (graph.nodes.length === 0) {
      return { minX: 200, minY: 200, maxX: 720, maxY: 720 };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    graph.nodes.forEach((n) => {
      const p = positions[n.id] ?? n;
      minX = Math.min(minX, p.x - n.radius - 42);
      minY = Math.min(minY, p.y - n.radius - 28);
      maxX = Math.max(maxX, p.x + n.radius + 42);
      maxY = Math.max(maxY, p.y + n.radius + 42);
    });
    return { minX, minY, maxX, maxY };
  }, [graph.nodes, positions]);

  const camera = useSpatialCamera({
    worldWidth: graph.width,
    worldHeight: graph.height,
    getFitBounds,
    panEnabled: true,
  });

  const isHandActive = handMode || camera.spacePressed;

  const nodeMap = useMemo(
    () => new Map(graph.nodes.map((n) => [n.id, n])),
    [graph.nodes]
  );

  const neighborSet = useMemo(() => {
    const set = new Set<string>();
    if (!focusNodeId) return set;
    set.add(focusNodeId);
    graph.edges.forEach((edge) => {
      if (edge.source === focusNodeId) set.add(edge.target);
      if (edge.target === focusNodeId) set.add(edge.source);
    });
    return set;
  }, [focusNodeId, graph.edges]);

  const resetEquilibrium = () => {
    haptics.medium();
    graph.nodes.forEach((n) => {
      const b = bodiesRef.current.get(n.id);
      if (b) {
        b.anchorX = n.x;
        b.anchorY = n.y;
      }
    });
    wakePhysics();
    camera.fitToView(true);
  };

  const selectedNode: GraphNode | undefined = selectedNodeId
    ? nodeMap.get(selectedNodeId)
    : undefined;
  const focusedNode: GraphNode | undefined = focusNodeId
    ? nodeMap.get(focusNodeId)
    : undefined;

  const selectedTone = selectedNode
    ? resolveSoftNoteTone(selectedNode.color, colorScheme)
    : null;
  const focusedTone = focusedNode
    ? resolveSoftNoteTone(focusedNode.color, colorScheme)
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

  const searchableNodes = useMemo<SearchableSpatialNode[]>(
    () =>
      graph.nodes.map((n) => {
        const live = positions[n.id] ?? n;
        const tone = resolveSoftNoteTone(n.color, colorScheme);
        return {
          id: n.id,
          label: n.label,
          color: tone.accent,
          x: live.x,
          y: live.y,
        };
      }),
    [graph.nodes, positions, colorScheme]
  );

  const minimapNodes = useMemo<MinimapNode[]>(
    () =>
      graph.nodes.map((n) => {
        const live = positions[n.id] ?? n;
        const tone = resolveSoftNoteTone(n.color, colorScheme);
        return {
          id: n.id,
          x: live.x - n.radius,
          y: live.y - n.radius,
          w: n.radius * 2,
          h: n.radius * 2,
          color: tone.accent,
          selected: n.id === selectedNodeId,
        };
      }),
    [graph.nodes, positions, colorScheme, selectedNodeId]
  );

  const minimapEdges = useMemo<MinimapEdge[]>(
    () =>
      graph.edges
        .map((e) => {
          const s = positions[e.source] ?? nodeMap.get(e.source);
          const t = positions[e.target] ?? nodeMap.get(e.target);
          if (!s || !t) return null;
          return { x1: s.x, y1: s.y, x2: t.x, y2: t.y };
        })
        .filter((e): e is MinimapEdge => Boolean(e)),
    [graph.edges, positions, nodeMap]
  );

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
        <GestureDetector gesture={camera.gesture}>
          <Animated.View style={styles.gestureArea}>
            <Animated.View
              style={[
                styles.world,
                { width: graph.width, height: graph.height },
                camera.worldAnimatedStyle,
              ]}>
              <Pressable
                onPress={() => {
                  setSelectedNodeId(null);
                  setIsLinkingMode(false);
                  setLinkSourceNoteId(null);
                }}
                style={StyleSheet.absoluteFill}>
                <Svg width={graph.width} height={graph.height}>
                  <AdaptiveDotGrid
                    id="graphAdaptiveGrid"
                    width={graph.width}
                    height={graph.height}
                    lod={camera.gridLod}
                    isDark={isDark}
                  />

                  {graph.edges.map((edge) => {
                    const srcNode = nodeMap.get(edge.source);
                    const tgtNode = nodeMap.get(edge.target);
                    if (!srcNode || !tgtNode) return null;

                    const srcPos = positions[edge.source] ?? srcNode;
                    const tgtPos = positions[edge.target] ?? tgtNode;

                    const isHighlighted =
                      !focusNodeId ||
                      edge.source === focusNodeId ||
                      edge.target === focusNodeId;

                    const dx = tgtPos.x - srcPos.x;
                    const dy = tgtPos.y - srcPos.y;
                    const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
                    const curveOffset = Math.min(28, dist * 0.12);
                    const mx = (srcPos.x + tgtPos.x) / 2 - (dy / dist) * curveOffset;
                    const my = (srcPos.y + tgtPos.y) / 2 + (dx / dist) * curveOffset;
                    const curvePath = `M ${srcPos.x} ${srcPos.y} Q ${mx} ${my} ${tgtPos.x} ${tgtPos.y}`;

                    const baseStroke = isDark ? '#7B8599' : '#90A0B7';
                    const activeStroke = focusedTone?.accent ?? '#5B9BF8';
                    const strokeColor =
                      focusNodeId && isHighlighted ? activeStroke : baseStroke;

                    return (
                      <React.Fragment key={edge.id}>
                        <Path
                          d={curvePath}
                          stroke={strokeColor}
                          strokeWidth={
                            edge.kind === 'link'
                              ? isHighlighted && focusNodeId
                                ? 2.4
                                : 1.5
                              : 1.15
                          }
                          strokeDasharray={edge.kind === 'task-tag' ? '4,4' : undefined}
                          strokeLinecap="round"
                          fill="none"
                          opacity={
                            isHighlighted
                              ? focusNodeId
                                ? 0.82
                                : edge.kind === 'link'
                                  ? 0.45
                                  : 0.28
                              : 0.08
                          }
                        />
                        {focusNodeId && isHighlighted && edge.kind === 'link' ? (
                          <Path
                            d={curvePath}
                            stroke="#FFFFFF"
                            strokeWidth={1.5}
                            strokeDasharray="5,11"
                            strokeDashoffset={flowOffset}
                            strokeLinecap="round"
                            fill="none"
                            opacity={isDark ? 0.4 : 0.62}
                          />
                        ) : null}
                      </React.Fragment>
                    );
                  })}
                </Svg>
              </Pressable>

              {graph.nodes.map((node) => {
                const live = positions[node.id] ?? { x: node.x, y: node.y };
                const isSelected = node.id === selectedNodeId;
                const isHovered = node.id === hoveredNodeId;
                const isLinkSource =
                  Boolean(linkSourceNoteId) && node.note?.id === linkSourceNoteId;
                const isDimmedByLinkMode = isLinkingMode && node.kind !== 'note';
                const isNeighbor = !focusNodeId || neighborSet.has(node.id);

                return (
                  <PlanetaryNode
                    key={node.id}
                    node={node}
                    x={live.x}
                    y={live.y}
                    boardScale={camera.scale}
                    dragDisabled={isHandActive}
                    isSelected={isSelected}
                    isHovered={isHovered}
                    isLinkSource={isLinkSource}
                    isDimmedByLinkMode={isDimmedByLinkMode}
                    isNeighbor={isNeighbor}
                    colorScheme={colorScheme}
                    labelBg={labelBg}
                    separatorColor={palette.separator}
                    onHoverChange={(id) => setHoveredNodeId(id)}
                    onTap={handlePressNode}
                    onLongPress={(n) => {
                      if (n.note) {
                        haptics.medium();
                        setContextNote(n.note);
                      }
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

        {/* Top Floating Search + Layer Filter Chips */}
        <SpatialSearchCapsule
          nodes={searchableNodes}
          placeholder="Найти узел графа..."
          onSelectNode={(item) => {
            setSelectedNodeId(item.id);
            pulseFromNode(item.id);
            camera.focusWorldPoint(item.x, item.y, 1.05);
          }}
          rightSlot={
            <View style={styles.topFilters}>
              <GlassButton
                label="#Теги"
                size="sm"
                variant={showTags ? 'tinted' : 'glass'}
                accentColor="#9D84E8"
                onPress={() => setShowTags((v) => !v)}
              />
              <GlassButton
                label="Задачи"
                size="sm"
                variant={showTasks ? 'tinted' : 'glass'}
                accentColor="#52B788"
                onPress={() => setShowTasks((v) => !v)}
              />
            </View>
          }
        />

        {/* Floating Glass Inspector Drawer */}
        {selectedNode && !isLinkingMode ? (
          <Animated.View
            entering={FadeInDown.springify().damping(22).stiffness(280)}
            style={[
              styles.inspectorOuter,
              { bottom: isCompactHud ? 124 : 78 },
            ]}>
            <GlassSurface
              level={3}
              radius={ConcentricRadii.panel}
              contentStyle={styles.inspectorCard}>
              <View style={styles.inspectorLeft}>
                <View style={styles.inspectorTitleRow}>
                  <View
                    style={[
                      styles.inspectorDot,
                      { backgroundColor: selectedTone?.accent ?? palette.accent },
                    ]}
                  />
                  <Text
                    numberOfLines={1}
                    style={[styles.inspectorTitle, { color: palette.text }]}>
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
                        TypographyTokens.tabular,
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
                    <GlassButton
                      label="Связать"
                      icon="link"
                      iconSize={13}
                      size="sm"
                      variant="subtle"
                      onPress={() => startLinkingFromNote(selectedNode.note!.id)}
                    />
                    <GlassButton
                      label="Открыть"
                      size="sm"
                      variant="primary"
                      onPress={() => onOpenNote(selectedNode.note!)}
                    />
                  </View>
                ) : null}
              </View>

              {selectedNode.tag && onSelectTagFilter ? (
                <GlassButton
                  label="Фильтр"
                  size="sm"
                  variant="primary"
                  accentColor="#9D84E8"
                  onPress={() => onSelectTagFilter(selectedNode.tag!)}
                />
              ) : selectedNode.task ? (
                <GlassButton
                  label="Готово"
                  size="sm"
                  variant="primary"
                  accentColor="#52B788"
                  onPress={() => {
                    toggleTaskCompletion(selectedNode.task!.id);
                    setSelectedNodeId(null);
                  }}
                />
              ) : null}
            </GlassSurface>
          </Animated.View>
        ) : null}

        {/* Minimap */}
        <View
          pointerEvents="box-none"
          style={[
            styles.minimapAnchor,
            { bottom: isCompactHud ? 122 : 70 },
          ]}>
          <SpatialMinimap
            visible={minimapOpen && !(isCompactHud && Boolean(selectedNode) && !isLinkingMode)}
            worldWidth={graph.width}
            worldHeight={graph.height}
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
                label: 'Планеты',
                active: !isHandActive && !isLinkingMode,
                onPress: () => {
                  setHandMode(false);
                  setIsLinkingMode(false);
                  setLinkSourceNoteId(null);
                },
              },
              {
                id: 'hand',
                icon: 'hand',
                label: 'Рука',
                active: isHandActive,
                onPress: () => {
                  setHandMode(true);
                  setIsLinkingMode(false);
                  setLinkSourceNoteId(null);
                },
              },
              {
                id: 'add',
                icon: 'plus',
                label: 'Новый узел',
                accentColor: palette.accent,
                onPress: () => onCreateNote?.(),
              },
              {
                id: 'link',
                icon: 'link',
                label: 'Связь',
                active: isLinkingMode,
                accentColor: '#E89B54',
                onPress: () => {
                  if (isLinkingMode) {
                    setIsLinkingMode(false);
                    setLinkSourceNoteId(null);
                  } else {
                    setHandMode(false);
                    startLinkingFromNote(selectedNode?.note?.id);
                  }
                },
              },
              {
                id: 'reset',
                icon: 'grid',
                label: 'Авто-раскладка',
                onPress: resetEquilibrium,
              },
            ]}
          />
        </View>
      </View>

      <GlassContextMenu
        visible={Boolean(contextNote)}
        title={contextNote?.title}
        subtitle="Узел графа знаний"
        onClose={() => setContextNote(null)}
        items={
          contextNote
            ? [
                {
                  id: 'open',
                  label: 'Открыть заметку',
                  icon: 'note',
                  shortcut: '↵',
                  onPress: () => onOpenNote(contextNote),
                },
                {
                  id: 'link',
                  label: 'Связать с другой точкой',
                  icon: 'link',
                  onPress: () => startLinkingFromNote(contextNote.id),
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
                  label: 'Удалить заметку',
                  icon: 'trash',
                  shortcut: '⌫',
                  destructive: true,
                  onPress: () => {
                    deleteNote(contextNote.id);
                    setSelectedNodeId(null);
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
  world: {
    position: 'relative',
  },
  nodeAnchor: {
    position: 'absolute',
    width: 156,
    alignItems: 'center',
    gap: 5,
  },
  haloWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
    overflow: 'hidden',
  },
  nodeSpecular: {
    position: 'absolute',
    top: 1,
    left: 6,
    right: 6,
    height: 8,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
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
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: ConcentricRadii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 146,
  },
  nodeLabel: {
    fontFamily: Fonts.sans,
    textAlign: 'center',
  },
  topFilters: {
    flexDirection: 'row',
    gap: 6,
  },
  inspectorOuter: {
    position: 'absolute',
    left: 16,
    maxWidth: 310,
    zIndex: 25,
  },
  inspectorCard: {
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inspectorLeft: {
    flex: 1,
    gap: 6,
  },
  inspectorTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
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
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  degreePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: ConcentricRadii.pill,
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
