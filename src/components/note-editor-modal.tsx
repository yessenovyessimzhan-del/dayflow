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
import { AmbientBackground } from '@/components/ui/ambient-background';
import { GlassButton } from '@/components/ui/glass-button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { ConcentricRadii, TypographyTokens } from '@/constants/design-tokens';
import { Fonts, SoftNotePalettes } from '@/constants/theme';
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
    <View style={styles.root}>
      <AmbientBackground />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}>
        <View style={[styles.header, { borderBottomColor: palette.separator }]}>
          <GlassButton label="Отмена" size="sm" variant="subtle" onPress={onClose} />
          <Text style={[styles.headerTitle, { color: palette.text }]}>
            {editingNote ? 'Заметка' : 'Новая заметка'}
          </Text>
          <GlassButton
            label="Готово"
            size="sm"
            variant="primary"
            disabled={!canSave}
            onPress={handleSave}
          />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <GlassSurface level={1} fast radius={ConcentricRadii.card}>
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
                        <Text
                          numberOfLines={1}
                          style={[styles.wikiChipText, { color: palette.text }]}>
                          [[{target.title}]]
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              </>
            ) : null}
          </GlassSurface>

          {otherNotes.length > 0 ? (
            <GlassSurface level={1} fast radius={ConcentricRadii.card}>
              <View style={styles.connectionsHeader}>
                <Text style={[styles.rowLabel, { color: palette.text }]}>
                  Связи для Графа и Доски
                </Text>
                <Text
                  style={[
                    styles.connectionsCount,
                    TypographyTokens.tabular,
                    { color: palette.textSecondary },
                  ]}>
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
                    <View style={styles.backlinksRow}>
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
            </GlassSurface>
          ) : null}

          <GlassSurface level={1} fast radius={ConcentricRadii.card}>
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
              <Text style={[styles.rowLabel, { color: palette.text }]}>Оттенок узла</Text>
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
                        active && { borderColor: c.accent, borderWidth: 2 },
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
                  <Pressable onPress={() => handleAddTag(tagInput)} hitSlop={8}>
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
          </GlassSurface>

          {editingNote ? (
            <View style={styles.actionsGroup}>
              <GlassButton
                label="Превратить в задачу на сегодня"
                icon="arrowRight"
                variant="tinted"
                radius={ConcentricRadii.card}
                onPress={handleConvert}
              />

              <GlassButton
                label="Удалить заметку"
                icon="trash"
                variant="danger"
                radius={ConcentricRadii.card}
                onPress={() => {
                  deleteNote(editingNote.id);
                  onClose();
                }}
              />
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontFamily: Fonts.sans,
    ...TypographyTokens.headline,
  },
  scrollContent: {
    padding: 18,
    gap: 16,
    paddingBottom: 48,
  },
  titleInput: {
    fontFamily: Fonts.sans,
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
    paddingHorizontal: 16,
    paddingVertical: 15,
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
    paddingVertical: 12,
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
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: ConcentricRadii.pill,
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
    paddingTop: 14,
    paddingBottom: 8,
  },
  connectionsCount: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '700',
  },
  linkToggleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: ConcentricRadii.pill,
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
  backlinksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 14,
  },
  backlinkChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: ConcentricRadii.pill,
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
    paddingVertical: 12,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  badgeIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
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
    paddingVertical: 13,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 9,
  },
  dotOuter: {
    width: 30,
    height: 30,
    borderRadius: 15,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotInner: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  tagSection: {
    padding: 15,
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
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: ConcentricRadii.pill,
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
});
