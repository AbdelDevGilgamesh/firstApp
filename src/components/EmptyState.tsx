import { GameBadge } from '@/src/components/GameKit';
import { appIcons } from '@/src/icons/appIcons';

import { designTypography, softShadow } from '@/src/theme/designSystem';
import { AppButton } from '@/src/components/AppPrimitives';
import { StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/src/theme/appTheme';

type EmptyStateProps = {
  tone?: 'orange' | 'blue';
  actionLabel?: string;
  onAction?: () => void;
  title: string;
  message: string;
};

export function EmptyState({ title, message, onAction, actionLabel, tone = 'blue' }: EmptyStateProps) {
  const theme = useAppTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.card,
          borderColor: theme.cardBorder,
          borderRadius: theme.radii.xl,
        },
      ]}>
      <GameBadge icon={appIcons.goals} tone={tone} size={48} />
      <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.message, { color: theme.mutedText }]}>{message}</Text>
      {onAction && actionLabel ? (
        <AppButton style={tone === 'orange' ? { backgroundColor: theme.isDark ? '#FFB45F' : '#B94709' } : undefined}
          icon={appIcons.add} label={actionLabel} onPress={onAction} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { ...softShadow, alignItems: 'center', borderWidth: 1, gap: 8, padding: 16 },
  title: { ...designTypography.cardTitle, textAlign: 'center' },
  message: { ...designTypography.body, textAlign: 'center', marginBottom: 4 },
});
