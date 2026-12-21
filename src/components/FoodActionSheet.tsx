import { appIcons } from '@/src/icons/appIcons';
import { FoodIcon } from '@/src/icons/FoodIcon';
import { useLanguage } from '@/src/context/LanguageContext';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/src/theme/appTheme';
import { FoodEntry } from '@/src/types';

type FoodActionSheetProps = {
  entry: FoodEntry | null;
  onCancel: () => void;
  onDelete: (entry: FoodEntry) => void;
  onDuplicate?: (entry: FoodEntry) => void;
  onEdit: (entry: FoodEntry) => void;
  visible: boolean;
};

export function FoodActionSheet({
  entry,
  onCancel,
  onDelete,
  onDuplicate,
  onEdit,
  visible,
}: FoodActionSheetProps) {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const portion = entry?.quantity || (entry?.quantityValue ? [entry.quantityValue, entry.unit].join(' ') : '');
  const summary = [portion, entry && entry.calories + ' kcal'].filter(Boolean).join(' · ');

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable
          style={[
            styles.sheet,
            {
              paddingBottom: insets.bottom + 16,
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
            },
          ]}>
          <View style={styles.handle} />
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <FoodIcon name={entry?.name ?? ''} source={entry?.source} size={50} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.title, { color: theme.text, flexShrink: 1 }]} numberOfLines={2}>
                  {entry?.name ?? t('add.foodName')}
                </Text>
                <Text style={[styles.subtitle, { color: theme.mutedText }]}>
                  {summary}
                </Text>
              </View>
            </View>

            <View style={styles.actions}>
              <ActionRow icon="pencil-outline" label={t('common.edit')} onPress={() => entry && onEdit(entry)} />
              {onDuplicate ? (
                <ActionRow icon="copy-outline" label={t('food.duplicate')} onPress={() => entry && onDuplicate(entry)} />
              ) : null}
            </View>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.cardBorder }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => entry && onDelete(entry)}
              style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}>
              <Ionicons name="trash-outline" size={23} color={theme.danger} />
              <Text style={[styles.actionText, { color: theme.danger }]}>{t('common.delete')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={({ pressed }) => [
                styles.cancelButton,
                { backgroundColor: theme.actionFill },
                pressed && styles.pressed,
              ]}>
              <Text style={styles.cancelText}>{t('common.cancel')}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ActionRow({ icon, label, onPress }: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
}) {
  const theme = useAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: theme.primarySoft }]}>
      <Ionicons name={icon} size={23} color={theme.primary} />
      <Text style={[styles.actionText, { flex: 1, color: theme.text }]}>{label}</Text>
      <Ionicons name={appIcons.chevronForward} size={19} color={theme.mutedText} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.48)',
  },
  sheet: {
    maxHeight: '90%',
    gap: 8,
    borderTopWidth: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    paddingBottom: 28,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(148, 163, 184, 0.55)',
    marginBottom: 8,
  },
  content: { gap: 14 },
  title: { fontSize: 20, fontWeight: '800' },
  subtitle: { fontSize: 14, fontWeight: '600' },
  actions: { gap: 2 },
  actionRow: {
    minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingVertical: 9, paddingHorizontal: 6, borderRadius: 12,
  },
  actionText: { flexShrink: 1, fontSize: 17, fontWeight: '700' },
  footer: {
    borderTopWidth: 1, paddingTop: 14, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', gap: 12,
  },
  deleteButton: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48,
    paddingHorizontal: 6, flexShrink: 1,
  },
  cancelButton: {
    minHeight: 46, minWidth: 100, maxWidth: '48%', paddingHorizontal: 18, paddingVertical: 8,
    alignItems: 'center', justifyContent: 'center', borderRadius: 17,
    borderBottomWidth: 3, borderBottomColor: '#0C5036',
  },
  cancelText: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  pressed: { opacity: 0.76 },
});
