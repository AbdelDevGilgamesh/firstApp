import { GameBadge, raised } from '@/src/components/GameKit';
import { useLanguage } from '@/src/context/LanguageContext';
import { designTypography, softShadow } from '@/src/theme/designSystem';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useAppTheme } from '@/src/theme/appTheme';

export type AppDialogVariant = 'success' | 'info' | 'warning' | 'danger' | 'snack';
export type AppDialogActionVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export type AppDialogAction = {
  icon?: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress?: () => void | Promise<void>;
  variant?: AppDialogActionVariant;
};

export type AppDialogState = {
  actions?: AppDialogAction[];
  dismissOnBackdropPress?: boolean;
  summary?: React.ReactElement;
  helperText?: string;
  message?: string;
  title: string;
  variant?: AppDialogVariant;
};

type AppDialogProps = {
  dialog: AppDialogState | null;
  isActionPending?: boolean;
  onActionPress: (action: AppDialogAction) => void;
  onDismiss: () => void;
};

const ICON_BY_VARIANT: Record<AppDialogVariant, keyof typeof Ionicons.glyphMap> = {
  snack: 'restaurant',
  danger: 'alert-circle-outline',
  info: 'information-circle-outline',
  success: 'checkmark-circle-outline',
  warning: 'alert-circle-outline',
};

export function AppDialog({ dialog, isActionPending = false, onActionPress, onDismiss }: AppDialogProps) {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const variant = dialog?.variant ?? 'info';
  const { width, fontScale } = useWindowDimensions();
  const snack = variant === 'snack';
  const inline = snack && width >= 350 && fontScale <= 1.15;


  return (
    <Modal
      animationType="fade"
      onRequestClose={onDismiss}
      transparent
      visible={Boolean(dialog)}>
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          disabled={!dialog?.dismissOnBackdropPress || isActionPending}
          onPress={onDismiss}
          style={styles.backdrop}
        />
        {dialog ? (
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
            <View style={dialog.summary ? styles.inlineHeader : styles.header}>
              <GameBadge icon={dialog.summary && variant === 'success' ? 'checkmark' : ICON_BY_VARIANT[variant]} size={dialog.summary ? 34 : 46}
                tone={snack ? 'violet' : variant === 'danger' ? 'rose' : variant === 'warning' ? 'orange' : variant === 'success' ? 'green' : 'blue'} />
              <Text style={[styles.title, snack && {textAlign:'auto'}, { color: theme.text }]}>{dialog.title}</Text>
            </View>
            {dialog.summary}
            {dialog.message ? (
              <Text style={[styles.message, { color: theme.mutedText }]}>{dialog.message}</Text>
            ) : null}
            {dialog.helperText ? (
              <View style={[styles.helperBox, { backgroundColor: theme.cardAlt }]}>
                <Text style={[styles.helperText, { color: theme.mutedText }]}>{dialog.helperText}</Text>
              </View>
            ) : null}
            <View style={[styles.actions, snack ? styles.snackActions : dialog.summary && styles.compactActions, inline && styles.inlineActions]}>
              {(dialog.actions?.length
                ? dialog.actions
                : ([{ label: t('common.done'), variant: 'primary' }] satisfies AppDialogAction[])).map((action) => {
                const actionVariant = action.variant ?? 'primary';
                const actionColors = snack && actionVariant === 'primary'
                  ? { background: '#7043BD', border: '#472384', text: '#FFFFFF' }
                  : getActionColors(actionVariant, theme);

                return (
                  <Pressable
                    accessibilityRole="button"
                    disabled={isActionPending}
                    key={`${action.label}-${actionVariant}`}
                    onPress={() => onActionPress(action)}
                    style={({ pressed }) => [
                      styles.actionButton,
                      dialog.summary && styles.compactButton,
                      snack && styles.snackButton,
                      inline && { flex: actionVariant === 'primary' ? 1.6 : 1 },
                      (actionVariant === "primary" || actionVariant === "danger") && raised,
                      {
                        backgroundColor: actionColors.background,
                        borderColor: actionColors.border,
                      },
                      pressed && !isActionPending ? styles.pressed : null,
                      isActionPending ? styles.disabled : null,
                    ]}>
                    {isActionPending && actionVariant === 'primary' ? (
                      <ActivityIndicator color={actionColors.text} size="small" />
                    ) : action.icon ? (
                      <Ionicons name={action.icon} color={actionColors.text} size={20} />
                    ) : null}
                    <Text style={[styles.actionText, { color: actionColors.text }]}>{action.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

function getActionColors(variant: AppDialogActionVariant, theme: ReturnType<typeof useAppTheme>) {
  if (variant === 'secondary') {
    return {
      background: theme.cardAlt,
      border: theme.cardBorder,
      text: theme.text,
    };
  }

  if (variant === 'danger') {
    return {
      background: theme.danger,
      border: theme.danger,
      text: theme.onPrimary,
    };
  }

  if (variant === 'ghost') {
    return {
      background: 'transparent',
      border: 'transparent',
      text: theme.mutedText,
    };
  }

  return {
    background: theme.primary,
    border: theme.primary,
    text: theme.onPrimary,
  };
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20, 23, 20, 0.42)',
  },
  card: { ...softShadow, width: '100%', maxWidth: 420, alignItems: 'center', borderWidth: 1, borderRadius: 24, padding: 20 },
  header: { alignItems: 'center' },
  inlineHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%' },
  snackActions: { gap: 10, marginTop: 18 },
  inlineActions: { flexDirection: 'row' },
  snackButton: { paddingHorizontal: 8, paddingVertical: 9 },
  compactActions: { gap: 4, marginTop: 14, marginBottom: -10 },
  compactButton: { minHeight: 48 },
  title: { flexShrink: 1, ...designTypography.sectionTitle, textAlign: 'center' },
  message: { ...designTypography.body, marginTop: 8, textAlign: 'center' },
  helperBox: {
    width: '100%',
    borderRadius: 18,
    marginTop: 16,
    padding: 13,
  },
  helperText: {
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 18,
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    gap: 10,
    marginTop: 18,
  },
  actionButton: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  actionText: {
    flexShrink: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '900',
  },
  disabled: {
    opacity: 0.65,
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.99 }],
  },
});
