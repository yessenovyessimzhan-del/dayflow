import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FloatingAddButton } from '@/components/floating-add-button';
import { IOSIcon } from '@/components/ios-icon';
import { NoteEditorModal } from '@/components/note-editor-modal';
import { NotesCanvasView } from '@/components/notes-canvas-view';
import { NotesGraphView } from '@/components/notes-graph-view';
import { BottomTabInset, Fonts, MaxContentWidth, Radii } from '@/constants/theme';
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
  const { palette, notes, updateNote, convertNoteToTask } = usePlanner();
  const [viewMode, setViewMode] = useState<NotesViewMode>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);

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

  const openNewNote = () => {
    setEditingNote(null);
    setEditorVisible(true);
  };

  const openEditNote = (note: NoteItem) => {
    haptics.light();
    setEditingNote(note);
    setEditorVisible(true);
  };

  const handleQuickConvert = async (note: NoteItem) => {
    await convertNoteToTask(note.id);
    Alert.alert('Добавлено в «Сегодня»', `Задача «${note.title}» создана из заметки.`);
  };

  const renderNoteCard = (note: NoteItem) => {
    const updatedDate = formatShortDateLabel(toLocalDateKey(new Date(note.updatedAt)));
    return (
      <Pressable
        key={note.id}
        onPress={() => openEditNote(note)}
        style={({ pressed }) => [
          styles.noteCard,
          { backgroundColor: palette.card },
          pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
        ]}>
        <View style={styles.noteHeader}>
          <View style={styles.noteTitleWrap}>
            <View
              style={[
                styles.accentDot,
                { backgroundColor: note.accentColor ?? palette.accent },
              ]}
            />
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
              hitSlop={8}>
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
              <View key={tag} style={[styles.tagChip, { backgroundColor: palette.inputBackground }]}>
                <Text style={[styles.tagChipText, { color: palette.textSecondary }]}>#{tag}</Text>
              </View>
            ))}
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: palette.background }]}>
      <View style={styles.outerColumn}>
        {/* Header + Segmented View Mode Switcher */}
        <View style={styles.headerBlock}>
          <View style={styles.headerRow}>
            <View>
              <Text style={[styles.subtitle, { color: palette.purple }]}>БАЗА ЗНАНИЙ</Text>
              <Text style={[styles.largeTitle, { color: palette.text }]}>Заметки</Text>
            </View>
            <Text style={[styles.countLabel, styles.tabular, { color: palette.textSecondary }]}>
              {notes.length}
            </Text>
          </View>

          <View style={[styles.segmented, { backgroundColor: palette.backgroundElement }]}>
            {VIEW_MODES.map((mode) => {
              const active = viewMode === mode.id;
              return (
                <Pressable
                  key={mode.id}
                  onPress={() => {
                    haptics.selection();
                    setViewMode(mode.id);
                  }}
                  style={[
                    styles.segmentBtn,
                    active && [styles.segmentActive, { backgroundColor: palette.card }],
                  ]}>
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? palette.text : palette.textSecondary },
                    ]}>
                    {mode.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {viewMode === 'list' ? (
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: BottomTabInset + 40 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            <View style={[styles.searchBar, { backgroundColor: palette.card }]}>
              <IOSIcon name="search" size={16} color={palette.textTertiary} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Поиск по заметкам и #тегам..."
                placeholderTextColor={palette.textTertiary}
                style={[styles.searchInput, { color: palette.text }]}
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                  <IOSIcon name="close" size={16} filled color={palette.textTertiary} />
                </Pressable>
              ) : null}
            </View>

            {noteTags.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tagsFilterScroll}>
                <Pressable
                  onPress={() => {
                    haptics.selection();
                    setSelectedTag(null);
                  }}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: selectedTag === null ? palette.text : palette.card,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterChipText,
                      { color: selectedTag === null ? palette.background : palette.textSecondary },
                    ]}>
                    Все
                  </Text>
                </Pressable>
                {noteTags.map((tag) => {
                  const active = selectedTag === tag;
                  return (
                    <Pressable
                      key={tag}
                      onPress={() => {
                        haptics.selection();
                        setSelectedTag(active ? null : tag);
                      }}
                      style={[
                        styles.filterChip,
                        { backgroundColor: active ? palette.accent : palette.card },
                      ]}>
                      <Text
                        style={[
                          styles.filterChipText,
                          { color: active ? '#FFFFFF' : palette.textSecondary },
                        ]}>
                        #{tag}
                      </Text>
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
              <View style={[styles.emptyCard, { backgroundColor: palette.card }]}>
                <View style={[styles.emptyIcon, { backgroundColor: palette.purpleSoft }]}>
                  <IOSIcon name="note" size={24} color={palette.purple} />
                </View>
                <Text style={[styles.emptyTitle, { color: palette.text }]}>Пока пусто</Text>
                <Text style={[styles.emptyBody, { color: palette.textSecondary }]}>
                  Записывайте мысли, связывайте их через [[ссылки]] и смотрите связи на Графе и Доске.
                </Text>
              </View>
            ) : null}
          </ScrollView>
        ) : viewMode === 'graph' ? (
          <View style={[styles.visualWrap, { paddingBottom: BottomTabInset - 6 }]}>
            <NotesGraphView
              notes={notes}
              onOpenNote={openEditNote}
              onSelectTagFilter={(tag) => {
                setSelectedTag(tag);
                setViewMode('list');
              }}
            />
          </View>
        ) : (
          <View style={[styles.visualWrap, { paddingBottom: BottomTabInset - 6 }]}>
            <NotesCanvasView notes={notes} onOpenNote={openEditNote} />
          </View>
        )}
      </View>

      <FloatingAddButton
        onPress={openNewNote}
        color={palette.accent}
        accessibilityLabel="Создать заметку"
      />

      <NoteEditorModal
        visible={editorVisible}
        editingNote={editingNote}
        onClose={() => setEditorVisible(false)}
        onSelectNote={(target) => setEditingNote(target)}
        onConvertedToTask={() =>
          Alert.alert('Готово', 'Задача добавлена в список «Сегодня».')
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    alignItems: 'center',
  },
  outerColumn: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: 16,
  },
  headerBlock: {
    paddingTop: 10,
    gap: 12,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  largeTitle: {
    fontFamily: Fonts.sans,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  countLabel: {
    fontFamily: Fonts.sans,
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 4,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  segmented: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 12,
    gap: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  segmentText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  scrollContent: {
    gap: 14,
  },
  visualWrap: {
    flex: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radii.md,
  },
  searchInput: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: 15,
    paddingVertical: 0,
  },
  tagsFilterScroll: {
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  filterChipText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  cardsStack: {
    gap: 10,
  },
  noteCard: {
    borderRadius: Radii.lg,
    padding: 15,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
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
    letterSpacing: -0.2,
    flex: 1,
  },
  noteIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  toTaskBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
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
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tagChipText: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    fontWeight: '600',
  },
  emptyCard: {
    borderRadius: Radii.xl,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: Fonts.sans,
    fontSize: 18,
    fontWeight: '600',
  },
  emptyBody: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 280,
  },
});
