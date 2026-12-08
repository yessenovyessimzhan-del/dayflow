import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FloatingAddButton } from '@/components/floating-add-button';
import { IOSIcon } from '@/components/ios-icon';
import { NoteEditorModal } from '@/components/note-editor-modal';
import { NotesCanvasView } from '@/components/notes-canvas-view';
import { NotesGraphView } from '@/components/notes-graph-view';
import { EmptyState } from '@/components/ui/empty-state';
import { GlassContextMenu } from '@/components/ui/glass-context-menu';
import { GlassInput } from '@/components/ui/glass-input';
import { GlassSegmentedControl } from '@/components/ui/glass-segmented-control';
import { GlassSurface } from '@/components/ui/glass-surface';
import { ConcentricRadii, TypographyTokens } from '@/constants/design-tokens';
import { BottomTabInset, Fonts, MaxContentWidth, resolveSoftNoteTone } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { NoteItem } from '@/types/planner';
import { formatShortDateLabel, toLocalDateKey } from '@/utils/date';

type NotesViewMode = 'list' | 'graph' | 'canvas';

const VIEW_MODES: { id: NotesViewMode; label: string }[] = [
  { id: 'list', label: 'Список' },
  { id: 'graph', label: 'Граф' },
  { id: 'canvas', label: 'Доска' },
];

export default function NotesScreen() {
  const { palette, colorScheme, notes, updateNote, deleteNote, convertNoteToTask } = usePlanner();
  const [viewMode, setViewMode] = useState<NotesViewMode>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [newNoteCanvasPos, setNewNoteCanvasPos] = useState<{ x: number; y: number } | undefined>(
    undefined
  );
  const [contextNote, setContextNote] = useState<NoteItem | null>(null);

  const noteTags = useMemo(() => {
    const set = new Set<string>();
    notes.forEach((n) => n.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ru'));
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (selectedTag && !n.tags.includes(selectedTag)) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((t) => t.includes(q.replace(/^#/, '')))
      );
    });
  }, [notes, searchQuery, selectedTag]);

  const pinnedNotes = useMemo(
    () =>
      filteredNotes
        .filter((n) => n.pinned)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [filteredNotes]
  );

  const regularNotes = useMemo(
    () =>
      filteredNotes
        .filter((n) => !n.pinned)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [filteredNotes]
  );

  const openNewNote = (canvasPos?: { x: number; y: number }) => {
    setEditingNote(null);
    setNewNoteCanvasPos(canvasPos);
    setEditorVisible(true);
  };

  const openEditNote = (note: NoteItem) => {
    haptics.light();
    setEditingNote(note);
    setNewNoteCanvasPos(undefined);
    setEditorVisible(true);
  };

  const handleQuickConvert = async (note: NoteItem) => {
    await convertNoteToTask(note.id);
    Alert.alert('Добавлено в «Сегодня»', `Задача «${note.title}» создана из заметки.`);
  };

  const renderNoteCard = (note: NoteItem) => {
    const updatedDate = formatShortDateLabel(toLocalDateKey(new Date(note.updatedAt)));
    const tone = resolveSoftNoteTone(note.accentColor, colorScheme);

    return (
      <Pressable
        key={note.id}
        onPress={() => openEditNote(note)}
        onLongPress={() => {
          haptics.medium();
          setContextNote(note);
        }}
        style={({ pressed }) => pressed && styles.cardPressed}>
        <GlassSurface
          level={1}
          fast
          radius={ConcentricRadii.card}
          borderColor={tone.border}
          contentStyle={styles.noteCard}>
          <View style={styles.noteHeader}>
            <View style={styles.noteTitleWrap}>
              <View style={[styles.accentDot, { backgroundColor: tone.accent }]} />
              <Text numberOfLines={1} style={[styles.noteTitle, { color: palette.text }]}>
                {note.title}
              </Text>
            </View>

            <View style={styles.noteIcons}>
              <Pressable
                onPress={() => {
                  haptics.selection();
                  updateNote(note.id, { pinned: !note.pinned });
                }}
                hitSlop={8}
                style={styles.pinBtn}>
                <IOSIcon
                  name="pin"
                  size={15}
                  filled={note.pinned}
                  color={note.pinned ? palette.orange : palette.textTertiary}
                />
              </Pressable>

              <Pressable
                onPress={() => handleQuickConvert(note)}
                hitSlop={8}
                style={[styles.toTaskBtn, { backgroundColor: palette.accentSoft }]}>
                <IOSIcon name="arrowRight" size={13} color={palette.accent} />
                <Text style={[styles.toTaskLabel, { color: palette.accent }]}>В задачу</Text>
              </Pressable>
            </View>
          </View>

          {note.content ? (
            <Text numberOfLines={3} style={[styles.notePreview, { color: palette.textSecondary }]}>
              {note.content}
            </Text>
          ) : null}

          <View style={styles.noteFooter}>
            <Text style={[styles.noteDate, { color: palette.textTertiary }]}>{updatedDate}</Text>
            <View style={styles.noteTagsRow}>
              {note.tags.map((tag) => (
                <View key={tag} style={[styles.tagChip, { backgroundColor: tone.halo }]}>
                  <Text style={[styles.tagChipText, { color: tone.accent }]}>#{tag}</Text>
                </View>
              ))}
            </View>
          </View>
        </GlassSurface>
      </Pressable>
    );
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.outerColumn}>
        {/* Header + Sliding Glass Segmented Control */}
        <View style={styles.headerBlock}>
          <View style={styles.headerRow}>
            <View style={styles.headerCopy}>
              <Text style={[styles.subtitle, { color: palette.purple }]}>БАЗА ЗНАНИЙ</Text>
              <Text style={[styles.largeTitle, { color: palette.text }]}>Заметки</Text>
            </View>
            <Text
              style={[
                styles.countLabel,
                TypographyTokens.tabular,
                { color: palette.textSecondary },
              ]}>
              {notes.length}
            </Text>
          </View>

          <GlassSegmentedControl
            options={VIEW_MODES}
            value={viewMode}
            onChange={setViewMode}
          />
        </View>

        {viewMode === 'list' ? (
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: BottomTabInset + 48 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            <GlassInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              onClear={() => setSearchQuery('')}
              placeholder="Поиск по заметкам и #тегам..."
            />

            {noteTags.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tagsFilterScroll}>
                <Pressable
                  onPress={() => {
                    haptics.selection();
                    setSelectedTag(null);
                  }}>
                  <GlassSurface
                    level={1}
                    fast
                    radius={ConcentricRadii.pill}
                    tintColor={selectedTag === null ? palette.text : undefined}
                    noShadow
                    contentStyle={styles.filterChip}>
                    <Text
                      style={[
                        styles.filterChipText,
                        {
                          color:
                            selectedTag === null ? palette.background : palette.textSecondary,
                        },
                      ]}>
                      Все
                    </Text>
                  </GlassSurface>
                </Pressable>
                {noteTags.map((tag) => {
                  const active = selectedTag === tag;
                  return (
                    <Pressable
                      key={tag}
                      onPress={() => {
                        haptics.selection();
                        setSelectedTag(active ? null : tag);
                      }}>
                      <GlassSurface
                        level={1}
                        fast
                        radius={ConcentricRadii.pill}
                        tintColor={active ? palette.accent : undefined}
                        noShadow
                        contentStyle={styles.filterChip}>
                        <Text
                          style={[
                            styles.filterChipText,
                            { color: active ? '#FFFFFF' : palette.textSecondary },
                          ]}>
                          #{tag}
                        </Text>
                      </GlassSurface>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            {pinnedNotes.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
                  Закреплённые
                </Text>
                <View style={styles.cardsStack}>{pinnedNotes.map(renderNoteCard)}</View>
              </View>
            ) : null}

            {regularNotes.length > 0 ? (
              <View style={styles.section}>
                {pinnedNotes.length > 0 ? (
                  <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
                    Остальные
                  </Text>
                ) : null}
                <View style={styles.cardsStack}>{regularNotes.map(renderNoteCard)}</View>
              </View>
            ) : null}

            {filteredNotes.length === 0 ? (
              <EmptyState
                icon="note"
                iconColor={palette.purple}
                iconBg={palette.purpleSoft}
                title="Пока пусто"
                description="Записывайте мысли, связывайте их через [[ссылки]] и исследуйте на Графе и Доске."
                actionLabel="Создать заметку"
                onAction={() => openNewNote()}
              />
            ) : null}
          </ScrollView>
        ) : viewMode === 'graph' ? (
          <View style={[styles.visualWrap, { paddingBottom: BottomTabInset - 4 }]}>
            <NotesGraphView
              notes={notes}
              onOpenNote={openEditNote}
              onCreateNote={() => openNewNote()}
              onSelectTagFilter={(tag) => {
                setSelectedTag(tag);
                setViewMode('list');
              }}
            />
          </View>
        ) : (
          <View style={[styles.visualWrap, { paddingBottom: BottomTabInset - 4 }]}>
            <NotesCanvasView
              notes={notes}
              onOpenNote={openEditNote}
              onCreateNoteAt={(pos) => openNewNote(pos)}
            />
          </View>
        )}
      </View>

      {viewMode === 'list' ? (
        <FloatingAddButton
          onPress={() => openNewNote()}
          color={palette.accent}
          accessibilityLabel="Создать заметку"
        />
      ) : null}

      <NoteEditorModal
        visible={editorVisible}
        editingNote={editingNote}
        defaultCanvasPos={newNoteCanvasPos}
        onClose={() => setEditorVisible(false)}
        onSelectNote={(target) => setEditingNote(target)}
        onConvertedToTask={() =>
          Alert.alert('Готово', 'Задача добавлена в список «Сегодня».')
        }
      />

      <GlassContextMenu
        visible={Boolean(contextNote)}
        title={contextNote?.title}
        subtitle="Быстрые действия с заметкой"
        onClose={() => setContextNote(null)}
        items={
          contextNote
            ? [
                {
                  id: 'open',
                  label: 'Открыть заметку',
                  icon: 'note',
                  onPress: () => openEditNote(contextNote),
                },
                {
                  id: 'pin',
                  label: contextNote.pinned ? 'Открепить' : 'Закрепить сверху',
                  icon: 'pin',
                  iconFilled: contextNote.pinned,
                  onPress: () =>
                    updateNote(contextNote.id, { pinned: !contextNote.pinned }),
                },
                {
                  id: 'convert',
                  label: 'Превратить в задачу',
                  icon: 'arrowRight',
                  onPress: () => handleQuickConvert(contextNote),
                },
                {
                  id: 'delete',
                  label: 'Удалить заметку',
                  icon: 'trash',
                  destructive: true,
                  onPress: () => deleteNote(contextNote.id),
                },
              ]
            : []
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  outerColumn: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: 18,
  },
  headerBlock: {
    paddingTop: 10,
    gap: 14,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  headerCopy: {
    gap: 3,
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  largeTitle: {
    fontFamily: Fonts.sans,
    ...TypographyTokens.largeTitle,
  },
  countLabel: {
    fontFamily: Fonts.sans,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  scrollContent: {
    gap: 16,
  },
  visualWrap: {
    flex: 1,
  },
  tagsFilterScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 7,
    justifyContent: 'center',
  },
  filterChipText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  cardsStack: {
    gap: 12,
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  noteCard: {
    padding: 16,
    gap: 9,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  noteTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  accentDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  noteTitle: {
    fontFamily: Fonts.sans,
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.25,
    flex: 1,
  },
  noteIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pinBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toTaskBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 30,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: ConcentricRadii.pill,
  },
  toTaskLabel: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
  },
  notePreview: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  noteFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  noteDate: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '500',
  },
  noteTagsRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  tagChip: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: ConcentricRadii.pill,
  },
  tagChipText: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    fontWeight: '600',
  },
});
