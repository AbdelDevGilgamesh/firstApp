import { GameBadge } from '@/src/components/GameKit';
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
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <FoodIcon name={entry?.name ?? ''} source={entry?.source} size={46} />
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
              <ActionRow icon={appIcons.edit} label={t('common.edit')} onPress={() => entry && onEdit(entry)} />
              {onDuplicate ? (
                <ActionRow icon={appIcons.duplicate} label={t('food.duplicate')} onPress={() => entry && onDuplicate(entry)} />
              ) : null}
            </View>
            <ActionRow danger icon={appIcons.deleteItem} label={t('common.delete')} onPress={() => entry && onDelete(entry)} />
          </ScrollView>

          <Pressable
            accessibilityRole="button"
            onPress={onCancel}
            style={({ pressed }) => [
              styles.cancelButton,
              { backgroundColor: theme.chipBackground },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.cancelText, { color: theme.text }]}>{t('common.cancel')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ActionRow({ danger, icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; danger?: boolean; label: string; onPress: () => void }) {
  const theme = useAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionRow,
        { borderColor: danger ? theme.danger + '44' : theme.cardBorder,
          backgroundColor: danger ? (theme.isDark ? '#3D202B' : '#FFF2F3') : theme.background },
        pressed && styles.pressed,
      ]}>
      <GameBadge icon={icon} size={31} tone={danger ? "rose" : icon === appIcons.edit ? "blue" : "green"} />
      <Text style={[styles.actionText, { color: danger ? theme.danger : theme.text }]}>{label}</Text>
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
  title: {
    fontSize: 19,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  actions: {
    gap: 8,
    borderRadius: 14,
  },
  actionRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1, borderBottomWidth: 3, borderRadius: 16, paddingVertical: 8,
    paddingHorizontal: 14,
  },
  actionText: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '700',
  },
  cancelButton: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    marginTop: 8,
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
  },
});
