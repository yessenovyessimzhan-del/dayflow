import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { IOSIcon } from '@/components/ios-icon';
import { Fonts, Radii, SoftNotePalettes } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { NoteItem } from '@/types/planner';
import { getNoteConnections } from '@/utils/knowledge-graph';

interface NoteEditorModalProps {
  visible: boolean;
  editingNote?: NoteItem | null;
  defaultCanvasPos?: { x: number; y: number };
  onClose: () => void;
  onSelectNote?: (note: NoteItem) => void;
  onConvertedToTask?: () => void;
}

export function NoteEditorModal({
  visible,
  editingNote,
  defaultCanvasPos,
  onClose,
  onSelectNote,
  onConvertedToTask,
}: NoteEditorModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      {visible ? (
        <NoteEditorBody
          key={editingNote?.id ?? 'new'}
          editingNote={editingNote}
          defaultCanvasPos={defaultCanvasPos}
          onClose={onClose}
          onSelectNote={onSelectNote}
          onConvertedToTask={onConvertedToTask}
        />
      ) : null}
    </Modal>
  );
}

function NoteEditorBody({
  editingNote,
  defaultCanvasPos,
  onClose,
  onSelectNote,
  onConvertedToTask,
}: Omit<NoteEditorModalProps, 'visible'>) {
  const { palette, notes, addNote, updateNote, deleteNote, convertNoteToTask } = usePlanner();

  const [title, setTitle] = useState(editingNote?.title ?? '');
  const [content, setContent] = useState(editingNote?.content ?? '');
  const [pinned, setPinned] = useState(editingNote?.pinned ?? false);
  const [accentColor, setAccentColor] = useState<string>(
    editingNote?.accentColor ?? SoftNotePalettes[0].accent
  );
  const [tags, setTags] = useState<string[]>(editingNote?.tags ?? []);
  const [linkedNoteIds, setLinkedNoteIds] = useState<string[]>(
    editingNote?.linkedNoteIds ?? []
  );
  const [tagInput, setTagInput] = useState('');

  const otherNotes = useMemo(
    () => notes.filter((n) => n.id !== editingNote?.id),
    [notes, editingNote?.id]
  );

  const connections = useMemo(() => {
    if (!editingNote) return { outgoing: [], incoming: [] };
    return getNoteConnections(editingNote.id, notes);
  }, [editingNote, notes]);

  const handleAddTag = (raw: string) => {
    const clean = raw.trim().replace(/^#/, '').toLowerCase();
    if (!clean) return;
    if (!tags.includes(clean)) {
      setTags((prev) => [...prev, clean]);
    }
    setTagInput('');
  };

  const handleInsertWikiLink = (target: NoteItem) => {
    haptics.selection();
    const token = `[[${target.title}]]`;
    if (!content.includes(token)) {
      setContent((prev) => {
        const trimmed = prev.trimEnd();
        return trimmed ? `${trimmed} ${token}` : token;
      });
    }
    if (!linkedNoteIds.includes(target.id)) {
      setLinkedNoteIds((prev) => [...prev, target.id]);
    }
  };

  const handleToggleLinkedId = (targetId: string) => {
    haptics.selection();
    setLinkedNoteIds((prev) =>
      prev.includes(targetId) ? prev.filter((id) => id !== targetId) : [...prev, targetId]
    );
  };

  const canSave = Boolean(title.trim() || content.trim());

  const handleSave = () => {
    if (!canSave) return;
    const pendingTag = tagInput.trim().replace(/^#/, '').toLowerCase();
    const finalTags = pendingTag && !tags.includes(pendingTag) ? [...tags, pendingTag] : tags;

    if (editingNote) {
      updateNote(editingNote.id, {
        title: title.trim() || 'Без названия',
        content: content.trim(),
        pinned,
        accentColor,
        tags: finalTags,
        linkedNoteIds,
      });
    } else {
      addNote({
        title: title.trim() || 'Без названия',
        content: content.trim(),
        pinned,
        accentColor,
        tags: finalTags,
        linkedNoteIds,
        canvasX: defaultCanvasPos?.x,
        canvasY: defaultCanvasPos?.y,
      });
    }
    onClose();
  };

  const handleConvert = async () => {
    if (!editingNote) return;
    await convertNoteToTask(editingNote.id);
    onClose();
    onConvertedToTask?.();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: palette.background }]}>
      <View style={[styles.header, { borderBottomColor: palette.separator }]}>
        <Pressable onPress={onClose} hitSlop={8} style={styles.headerBtn}>
          <Text style={[styles.cancelText, { color: palette.accent }]}>Отмена</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: palette.text }]}>
          {editingNote ? 'Заметка' : 'Новая заметка'}
        </Text>
        <Pressable
          onPress={handleSave}
          disabled={!canSave}
          hitSlop={8}
          style={styles.headerBtn}>
          <Text
            style={[
              styles.saveText,
              { color: canSave ? palette.accent : palette.textTertiary },
            ]}>
            Готово
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={[styles.card, { backgroundColor: palette.card }]}>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Заголовок заметки"
            placeholderTextColor={palette.textTertiary}
            autoFocus={!editingNote}
            style={[styles.titleInput, { color: palette.text }]}
          />
          <View style={[styles.separator, { backgroundColor: palette.separator }]} />
          <TextInput
            value={content}
            onChangeText={setContent}
            placeholder="Запишите мысль, идею или [[ссылку на заметку]]..."
            placeholderTextColor={palette.textTertiary}
            multiline
            style={[styles.bodyInput, { color: palette.text }]}
          />

          {otherNotes.length > 0 ? (
            <>
              <View style={[styles.separator, { backgroundColor: palette.separator }]} />
              <View style={styles.wikiBarWrap}>
                <Text style={[styles.wikiBarTitle, { color: palette.textSecondary }]}>
                  Вставить [[ссылку]]:
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.wikiChipsScroll}>
                  {otherNotes.map((target) => (
                    <Pressable
                      key={target.id}
                      onPress={() => handleInsertWikiLink(target)}
                      style={[styles.wikiChip, { backgroundColor: palette.inputBackground }]}>
                      <View
                        style={[
                          styles.wikiDot,
                          { backgroundColor: target.accentColor ?? palette.accent },
                        ]}
                      />
                      <Text numberOfLines={1} style={[styles.wikiChipText, { color: palette.text }]}>
                        [[{target.title}]]
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </>
          ) : null}
        </View>

        {/* Graph & Canvas Connections */}
        {otherNotes.length > 0 ? (
          <View style={[styles.card, { backgroundColor: palette.card }]}>
            <View style={styles.connectionsHeader}>
              <Text style={[styles.rowLabel, { color: palette.text }]}>
                Связи для Графа и Доски
              </Text>
              <Text style={[styles.connectionsCount, { color: palette.textSecondary }]}>
                {linkedNoteIds.length}
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.wikiChipsScroll}>
              {otherNotes.map((target) => {
                const isLinked = linkedNoteIds.includes(target.id);
                return (
                  <Pressable
                    key={target.id}
                    onPress={() => handleToggleLinkedId(target.id)}
                    style={[
                      styles.linkToggleChip,
                      {
                        backgroundColor: isLinked ? palette.accentSoft : palette.inputBackground,
                        borderColor: isLinked ? palette.accent : 'transparent',
                      },
                    ]}>
                    <View
                      style={[
                        styles.wikiDot,
                        { backgroundColor: target.accentColor ?? palette.accent },
                      ]}
                    />
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.linkToggleText,
                        { color: isLinked ? palette.accent : palette.textSecondary },
                      ]}>
                      {target.title}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {connections.incoming.length > 0 ? (
              <>
                <View style={[styles.separator, { backgroundColor: palette.separator }]} />
                <View style={styles.backlinksWrap}>
                  <Text style={[styles.wikiBarTitle, { color: palette.textSecondary }]}>
                    Обратные ссылки (Backlinks):
                  </Text>
                  <View style={styles.tagsWrap}>
                    {connections.incoming.map((source) => (
                      <Pressable
                        key={source.id}
                        onPress={() => {
                          haptics.light();
                          onSelectNote?.(source);
                        }}
                        style={[styles.backlinkChip, { backgroundColor: palette.purpleSoft }]}>
                        <Text style={[styles.backlinkText, { color: palette.purple }]}>
                          ← {source.title}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </>
            ) : null}
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: palette.card }]}>
          <View style={styles.rowControl}>
            <View style={styles.rowLeft}>
              <View style={[styles.badgeIcon, { backgroundColor: palette.orangeSoft }]}>
                <IOSIcon name="pin" size={16} filled color={palette.orange} />
              </View>
              <Text style={[styles.rowLabel, { color: palette.text }]}>Закрепить сверху</Text>
            </View>
            <Switch
              value={pinned}
              onValueChange={(val) => {
                haptics.selection();
                setPinned(val);
              }}
              trackColor={{ true: palette.orange }}
            />
          </View>

          <View style={[styles.separator, { backgroundColor: palette.separator }]} />

          <View style={styles.colorRow}>
            <Text style={[styles.rowLabel, { color: palette.text }]}>Цвет узла и акцента</Text>
            <View style={styles.dotsRow}>
              {SoftNotePalettes.map((c) => {
                const active = accentColor.toLowerCase() === c.accent.toLowerCase();
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      haptics.selection();
                      setAccentColor(c.accent);
                    }}
                    style={[
                      styles.dotOuter,
                      active && { borderColor: palette.textTertiary, borderWidth: 2 },
                    ]}>
                    <View style={[styles.dotInner, { backgroundColor: c.accent }]} />
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.separator, { backgroundColor: palette.separator }]} />

          <View style={styles.tagSection}>
            <View style={styles.tagInputRow}>
              <IOSIcon name="tag" size={16} color={palette.accent} />
              <TextInput
                value={tagInput}
                onChangeText={setTagInput}
                onSubmitEditing={() => handleAddTag(tagInput)}
                placeholder="Добавить тег (#идея, #книги...)"
                placeholderTextColor={palette.textTertiary}
                returnKeyType="done"
                style={[styles.tagInput, { color: palette.text }]}
              />
              {tagInput.trim() ? (
                <Pressable onPress={() => handleAddTag(tagInput)}>
                  <Text style={[styles.addTagText, { color: palette.accent }]}>+</Text>
                </Pressable>
              ) : null}
            </View>

            {tags.length > 0 ? (
              <View style={styles.tagsWrap}>
                {tags.map((tag) => (
                  <Pressable
                    key={tag}
                    onPress={() => setTags((prev) => prev.filter((t) => t !== tag))}
                    style={[styles.tagPill, { backgroundColor: palette.accentSoft }]}>
                    <Text style={[styles.tagPillText, { color: palette.accent }]}>#{tag} ×</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        </View>

        {editingNote ? (
          <View style={styles.actionsGroup}>
            <Pressable
              onPress={handleConvert}
              style={[styles.actionBtn, { backgroundColor: palette.card }]}>
              <IOSIcon name="arrowRight" size={17} color={palette.accent} />
              <Text style={[styles.actionText, { color: palette.accent }]}>
                Превратить в задачу на сегодня
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                deleteNote(editingNote.id);
                onClose();
              }}
              style={[styles.actionBtn, { backgroundColor: palette.card }]}>
              <Text style={[styles.actionText, { color: palette.red }]}>Удалить заметку</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: {
    minWidth: 70,
  },
  headerTitle: {
    fontFamily: Fonts.sans,
    fontSize: 17,
    fontWeight: '600',
  },
  cancelText: {
    fontFamily: Fonts.sans,
    fontSize: 17,
  },
  saveText: {
    fontFamily: Fonts.sans,
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'right',
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 48,
  },
  card: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  titleInput: {
    fontFamily: Fonts.sans,
    fontSize: 19,
    fontWeight: '700',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
  },
  bodyInput: {
    fontFamily: Fonts.sans,
    fontSize: 16,
    lineHeight: 23,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 150,
    textAlignVertical: 'top',
  },
  wikiBarWrap: {
    paddingVertical: 10,
    gap: 8,
  },
  wikiBarTitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 16,
  },
  wikiChipsScroll: {
    paddingHorizontal: 14,
    paddingBottom: 12,
    gap: 8,
  },
  wikiChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    maxWidth: 190,
  },
  wikiDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  wikiChipText: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
  },
  connectionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  connectionsCount: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  linkToggleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    maxWidth: 180,
  },
  linkToggleText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  backlinksWrap: {
    paddingVertical: 12,
    gap: 8,
  },
  backlinkChip: {
    marginLeft: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  backlinkText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  rowControl: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  badgeIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    fontWeight: '500',
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dotOuter: {
    width: 28,
    height: 28,
    borderRadius: 14,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotInner: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  tagSection: {
    padding: 14,
    gap: 10,
  },
  tagInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tagInput: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: 15,
    paddingVertical: 4,
  },
  addTagText: {
    fontSize: 22,
    fontWeight: '600',
    paddingHorizontal: 6,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  tagPillText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  actionsGroup: {
    gap: 10,
    marginTop: 4,
  },
  actionBtn: {
    borderRadius: Radii.lg,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionText: {
    fontFamily: Fonts.sans,
    fontSize: 16,
    fontWeight: '600',
  },
});
