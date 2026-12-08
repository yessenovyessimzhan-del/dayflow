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
import { AmbientBackground } from '@/components/ui/ambient-background';
import { GlassButton } from '@/components/ui/glass-button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { ConcentricRadii, TypographyTokens } from '@/constants/design-tokens';
import { Fonts, ListAccentColors } from '@/constants/theme';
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
    <View style={styles.root}>
      <AmbientBackground />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}>
        <View style={[styles.header, { borderBottomColor: palette.separator }]}>
          <GlassButton label="Отмена" size="sm" variant="subtle" onPress={onClose} />
          <Text style={[styles.headerTitle, { color: palette.text }]}>Новый список</Text>
          <GlassButton
            label="Готово"
            size="sm"
            variant="primary"
            disabled={!name.trim()}
            onPress={handleSave}
          />
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <GlassSurface level={1} fast radius={ConcentricRadii.panel} contentStyle={styles.card}>
            <View
              style={[
                styles.previewCircle,
                { backgroundColor: color, shadowColor: color },
              ]}>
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
          </GlassSurface>

          <GlassSurface level={1} fast radius={ConcentricRadii.card} contentStyle={styles.gridCard}>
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
                      active && { borderColor: item.hex, borderWidth: 2 },
                    ]}>
                    <View style={[styles.swatchInner, { backgroundColor: item.hex }]} />
                  </Pressable>
                );
              })}
            </View>
          </GlassSurface>

          <GlassSurface level={1} fast radius={ConcentricRadii.card} contentStyle={styles.gridCard}>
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
          </GlassSurface>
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
  content: {
    padding: 18,
    gap: 16,
  },
  card: {
    padding: 22,
    alignItems: 'center',
    gap: 18,
  },
  previewCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  nameInput: {
    width: '100%',
    borderRadius: ConcentricRadii.control,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: Fonts.sans,
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  gridCard: {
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
