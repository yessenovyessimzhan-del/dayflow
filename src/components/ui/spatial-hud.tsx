import React, { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeInUp, FadeOut } from 'react-native-reanimated';
import Svg, { Line, Rect } from 'react-native-svg';

import { IOSIcon } from '@/components/ios-icon';
import { GlassSurface } from '@/components/ui/glass-surface';
import {
  ConcentricRadii,
  TypographyTokens,
} from '@/constants/design-tokens';
import { Fonts } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { AppIconName } from '@/types/planner';
import type { CameraState, ViewportSize } from '@/utils/spatial-camera';

/* -------------------------------------------------------------------------- */
/* 1. Top Floating Search Capsule                                             */
/* -------------------------------------------------------------------------- */

export interface SearchableSpatialNode {
  id: string;
  label: string;
  color: string;
  x: number;
  y: number;
}

interface SpatialSearchCapsuleProps {
  nodes: SearchableSpatialNode[];
  placeholder?: string;
  onSelectNode: (node: SearchableSpatialNode) => void;
  rightSlot?: React.ReactNode;
}

export function SpatialSearchCapsule({
  nodes,
  placeholder = 'Найти узел...',
  onSelectNode,
  rightSlot,
}: SpatialSearchCapsuleProps) {
  const { palette, colorScheme } = usePlanner();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return nodes
      .filter((n) => n.label.toLowerCase().includes(q))
      .slice(0, 5);
  }, [nodes, query]);

  return (
    <View pointerEvents="box-none" style={styles.topHud}>
      <View style={styles.searchCol}>
        <GlassSurface
          level={2}
          interactive
          radius={ConcentricRadii.pill}
          borderColor={
            focused
              ? colorScheme === 'dark'
                ? 'rgba(59, 151, 255, 0.55)'
                : 'rgba(0, 122, 255, 0.42)'
              : undefined
          }
          contentStyle={styles.searchInner}>
          <IOSIcon
            name="search"
            size={15}
            color={focused ? palette.accent : palette.textTertiary}
          />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 160)}
            placeholder={placeholder}
            placeholderTextColor={palette.textTertiary}
            style={[styles.searchInput, { color: palette.text }]}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => {
                haptics.selection();
                setQuery('');
              }}
              hitSlop={8}
              style={styles.clearBtn}>
              <IOSIcon name="close" size={14} filled color={palette.textTertiary} />
            </Pressable>
          ) : null}
        </GlassSurface>

        {focused && matches.length > 0 ? (
          <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(100)}>
            <GlassSurface
              level={3}
              radius={18}
              style={styles.resultsWrap}
              contentStyle={styles.resultsInner}>
              {matches.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    haptics.selection();
                    setQuery('');
                    setFocused(false);
                    onSelectNode(item);
                  }}
                  style={({ pressed }) => [
                    styles.resultRow,
                    pressed && { backgroundColor: palette.inputBackground },
                  ]}>
                  <View style={[styles.resultDot, { backgroundColor: item.color }]} />
                  <Text numberOfLines={1} style={[styles.resultLabel, { color: palette.text }]}>
                    {item.label}
                  </Text>
                  <IOSIcon name="chevronRight" size={13} color={palette.textTertiary} />
                </Pressable>
              ))}
            </GlassSurface>
          </Animated.View>
        ) : null}
      </View>

      {rightSlot ? <View style={styles.topRightSlot}>{rightSlot}</View> : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Bottom-Center Floating Liquid Glass Tool Dock                           */
/* -------------------------------------------------------------------------- */

export interface ToolDockItem {
  id: string;
  icon: AppIconName;
  label: string;
  active?: boolean;
  accentColor?: string;
  onPress: () => void;
}

interface SpatialToolDockProps {
  items: ToolDockItem[];
}

export function SpatialToolDock({ items }: SpatialToolDockProps) {
  const { palette, colorScheme } = usePlanner();

  return (
    <GlassSurface
      level={2}
      interactive
      radius={ConcentricRadii.pill}
      contentStyle={styles.dockInner}>
      {items.map((item) => {
        const activeTint = item.accentColor ?? palette.accent;
        const activeBg =
          colorScheme === 'dark' ? `${activeTint}33` : `${activeTint}1E`;

        return (
          <Pressable
            key={item.id}
            onPress={() => {
              haptics.selection();
              item.onPress();
            }}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            style={({ pressed }) => [
              styles.dockBtn,
              item.active && { backgroundColor: activeBg },
              pressed && { transform: [{ scale: 0.94 }], opacity: 0.85 },
            ]}>
            <IOSIcon
              name={item.icon}
              size={18}
              filled={Boolean(item.active)}
              color={item.active ? activeTint : palette.text}
            />
          </Pressable>
        );
      })}
    </GlassSurface>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Bottom-Right Zoom & Minimap Capsule                                     */
/* -------------------------------------------------------------------------- */

interface SpatialZoomCapsuleProps {
  zoomPercent: number;
  minimapOpen: boolean;
  onZoomOut: () => void;
  onResetZoom100: () => void;
  onZoomIn: () => void;
  onFitToView: () => void;
  onToggleMinimap: () => void;
}

export function SpatialZoomCapsule({
  zoomPercent,
  minimapOpen,
  onZoomOut,
  onResetZoom100,
  onZoomIn,
  onFitToView,
  onToggleMinimap,
}: SpatialZoomCapsuleProps) {
  const { palette } = usePlanner();

  return (
    <GlassSurface
      level={2}
      interactive
      radius={ConcentricRadii.pill}
      contentStyle={styles.zoomInner}>
      <Pressable
        onPress={onZoomOut}
        accessibilityLabel="Отдалить"
        style={({ pressed }) => [styles.zoomIconBtn, pressed && styles.pressed]}>
        <IOSIcon name="minus" size={15} color={palette.text} />
      </Pressable>

      <Pressable
        onPress={onResetZoom100}
        accessibilityLabel="Сбросить масштаб к 100%"
        style={({ pressed }) => [styles.zoomPctBtn, pressed && styles.pressed]}>
        <Text
          style={[
            styles.zoomPctText,
            TypographyTokens.tabular,
            { color: palette.text },
          ]}>
          {zoomPercent}%
        </Text>
      </Pressable>

      <Pressable
        onPress={onZoomIn}
        accessibilityLabel="Приблизить"
        style={({ pressed }) => [styles.zoomIconBtn, pressed && styles.pressed]}>
        <IOSIcon name="plus" size={15} color={palette.text} />
      </Pressable>

      <View style={[styles.zoomSep, { backgroundColor: palette.separator }]} />

      <Pressable
        onPress={onFitToView}
        accessibilityLabel="Вписать всё в экран"
        style={({ pressed }) => [styles.zoomIconBtn, pressed && styles.pressed]}>
        <IOSIcon name="fit" size={15} color={palette.accent} />
      </Pressable>

      <Pressable
        onPress={() => {
          haptics.selection();
          onToggleMinimap();
        }}
        accessibilityLabel="Мини-карта"
        style={({ pressed }) => [
          styles.zoomIconBtn,
          minimapOpen && { backgroundColor: palette.accentSoft },
          pressed && styles.pressed,
        ]}>
        <IOSIcon
          name="map"
          size={15}
          filled={minimapOpen}
          color={minimapOpen ? palette.accent : palette.textSecondary}
        />
      </Pressable>
    </GlassSurface>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Compact Liquid Glass Minimap                                            */
/* -------------------------------------------------------------------------- */

export interface MinimapNode {
  id: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  color: string;
  selected?: boolean;
}

export interface MinimapEdge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface SpatialMinimapProps {
  visible: boolean;
  worldWidth: number;
  worldHeight: number;
  camera: CameraState;
  viewport: ViewportSize;
  nodes: MinimapNode[];
  edges: MinimapEdge[];
  onNavigateToWorldPoint: (worldX: number, worldY: number) => void;
}

const MINIMAP_W = 148;
const MINIMAP_H = 104;

export function SpatialMinimap({
  visible,
  worldWidth,
  worldHeight,
  camera,
  viewport,
  nodes,
  edges,
  onNavigateToWorldPoint,
}: SpatialMinimapProps) {
  const { palette, colorScheme } = usePlanner();

  if (!visible) return null;

  const scaleX = MINIMAP_W / worldWidth;
  const scaleY = MINIMAP_H / worldHeight;

  const viewLeft = Math.max(0, Math.min(worldWidth, -camera.tx / camera.scale));
  const viewTop = Math.max(0, Math.min(worldHeight, -camera.ty / camera.scale));
  const viewW = Math.min(worldWidth, viewport.width / camera.scale);
  const viewH = Math.min(worldHeight, viewport.height / camera.scale);

  return (
    <Animated.View entering={FadeInUp.springify().damping(22).stiffness(300)}>
      <GlassSurface
        level={2}
        radius={16}
        contentStyle={styles.minimapInner}>
        <Pressable
          onPress={(e) => {
            const { locationX, locationY } = e.nativeEvent;
            if (typeof locationX === 'number' && typeof locationY === 'number') {
              haptics.selection();
              onNavigateToWorldPoint(locationX / scaleX, locationY / scaleY);
            }
          }}
          style={{ width: MINIMAP_W, height: MINIMAP_H }}>
          <Svg width={MINIMAP_W} height={MINIMAP_H}>
            {edges.map((edge, idx) => (
              <Line
                key={idx}
                x1={edge.x1 * scaleX}
                y1={edge.y1 * scaleY}
                x2={edge.x2 * scaleX}
                y2={edge.y2 * scaleY}
                stroke={palette.textTertiary}
                strokeWidth={0.8}
                opacity={0.45}
              />
            ))}

            {nodes.map((node) => {
              const nw = Math.max(5, (node.w ?? 26) * scaleX);
              const nh = Math.max(4, (node.h ?? 26) * scaleY);
              return (
                <Rect
                  key={node.id}
                  x={node.x * scaleX}
                  y={node.y * scaleY}
                  width={nw}
                  height={nh}
                  rx={2}
                  fill={node.color}
                  opacity={node.selected ? 1 : 0.82}
                />
              );
            })}

            <Rect
              x={viewLeft * scaleX}
              y={viewTop * scaleY}
              width={Math.max(14, viewW * scaleX)}
              height={Math.max(12, viewH * scaleY)}
              rx={4}
              fill={
                colorScheme === 'dark'
                  ? 'rgba(59, 151, 255, 0.16)'
                  : 'rgba(0, 122, 255, 0.12)'
              }
              stroke={palette.accent}
              strokeWidth={1.2}
            />
          </Svg>
        </Pressable>
      </GlassSurface>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  topHud: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    zIndex: 30,
  },
  searchCol: {
    flex: 1,
    maxWidth: 250,
    gap: 6,
  },
  searchInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 38,
    paddingHorizontal: 13,
  },
  searchInput: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: 13,
    paddingVertical: 8,
  },
  clearBtn: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultsWrap: {
    width: '100%',
  },
  resultsInner: {
    padding: 6,
    gap: 2,
  },
  resultRow: {
    minHeight: 36,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resultDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  resultLabel: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '500',
  },
  topRightSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dockInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 5,
    gap: 4,
  },
  dockBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    gap: 2,
  },
  zoomIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomPctBtn: {
    minWidth: 44,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  zoomPctText: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
  },
  zoomSep: {
    width: StyleSheet.hairlineWidth,
    height: 16,
    marginHorizontal: 2,
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.94 }],
  },
  minimapInner: {
    padding: 6,
  },
});
