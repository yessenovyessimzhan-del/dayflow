import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { IOSIcon } from '@/components/ios-icon';
import { Fonts, ListAccentColors, Radii } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { AppIconName } from '@/types/planner';

interface ListEditorModalProps {
  visible: boolean;
  onClose: () => void;
}

const LIST_ICONS: AppIconName[] = [
  'list',
  'briefcase',
  'person',
  'heart',
  'cart',
  'book',
  'bolt',
  'home',
];

export function ListEditorModal({ visible, onClose }: ListEditorModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      {visible ? <ListEditorBody onClose={onClose} /> : null}
    </Modal>
  );
}

function ListEditorBody({ onClose }: { onClose: () => void }) {
  const { palette, addList } = usePlanner();
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(ListAccentColors[0].hex);
  const [icon, setIcon] = useState<AppIconName>('list');

  const handleSave = () => {
    const clean = name.trim();
    if (!clean) return;
    addList({ name: clean, color, icon });
    onClose();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: palette.background }]}>
        <View style={[styles.header, { borderBottomColor: palette.separator }]}>
          <Pressable onPress={onClose} hitSlop={8} style={styles.headerBtn}>
            <Text style={[styles.cancelText, { color: palette.accent }]}>Отмена</Text>
          </Pressable>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Новый список</Text>
          <Pressable
            onPress={handleSave}
            disabled={!name.trim()}
            hitSlop={8}
            style={styles.headerBtn}>
            <Text
              style={[
                styles.saveText,
                { color: name.trim() ? palette.accent : palette.textTertiary },
              ]}>
              Готово
            </Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* Preview Icon + Name Card */}
          <View style={[styles.card, { backgroundColor: palette.card }]}>
            <View style={[styles.previewCircle, { backgroundColor: color }]}>
              <IOSIcon name={icon} size={34} filled color="#FFFFFF" />
            </View>

            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Название списка"
              placeholderTextColor={palette.textTertiary}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleSave}
              style={[
                styles.nameInput,
                { backgroundColor: palette.inputBackground, color: palette.text },
              ]}
            />
          </View>

          {/* Colors */}
          <View style={[styles.gridCard, { backgroundColor: palette.card }]}>
            <View style={styles.swatchRow}>
              {ListAccentColors.map((item) => {
                const active = color === item.hex;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      haptics.selection();
                      setColor(item.hex);
                    }}
                    style={[
                      styles.swatchOuter,
                      active && { borderColor: palette.textTertiary, borderWidth: 2.5 },
                    ]}>
                    <View style={[styles.swatchInner, { backgroundColor: item.hex }]} />
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Icons */}
          <View style={[styles.gridCard, { backgroundColor: palette.card }]}>
            <View style={styles.swatchRow}>
              {LIST_ICONS.map((iconName) => {
                const active = icon === iconName;
                return (
                  <Pressable
                    key={iconName}
                    onPress={() => {
                      haptics.selection();
                      setIcon(iconName);
                    }}
                    style={[
                      styles.iconTile,
                      {
                        backgroundColor: active ? color : palette.inputBackground,
                      },
                    ]}>
                    <IOSIcon
                      name={iconName}
                      size={22}
                      filled={active}
                      color={active ? '#FFFFFF' : palette.textSecondary}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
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
  content: {
    padding: 16,
    gap: 16,
  },
  card: {
    borderRadius: Radii.xl,
    padding: 20,
    alignItems: 'center',
    gap: 18,
  },
  previewCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 6,
  },
  nameInput: {
    width: '100%',
    borderRadius: Radii.md,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontFamily: Fonts.sans,
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  gridCard: {
    borderRadius: Radii.lg,
    padding: 16,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  swatchOuter: {
    width: 46,
    height: 46,
    borderRadius: 23,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchInner: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
  },
  iconTile: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
