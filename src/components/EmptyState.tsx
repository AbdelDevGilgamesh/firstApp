import { Ionicons } from '@expo/vector-icons';
import { designTypography } from '@/src/theme/designSystem';
import { AppButton } from '@/src/components/AppPrimitives';
import { StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/src/theme/appTheme';

type EmptyStateProps = {
  actionLabel?: string;
  onAction?: () => void;
  title: string;
  message: string;
};

export function EmptyState({ title, message, onAction, actionLabel }: EmptyStateProps) {
  const theme = useAppTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: 'transparent',
          borderColor: theme.cardBorder,
          borderRadius: theme.radii.xl,
        },
      ]}>
      <Ionicons name="restaurant-outline" size={36} color={theme.primary} />
      <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.message, { color: theme.mutedText }]}>{message}</Text>
      {onAction && actionLabel ? (
        <AppButton icon="add" label={actionLabel} onPress={onAction} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: 10, paddingVertical: 32, paddingHorizontal: 20 },
  title: { ...designTypography.sectionTitle, textAlign: 'center' },
  message: { ...designTypography.body, textAlign: 'center', marginBottom: 4 },
});
