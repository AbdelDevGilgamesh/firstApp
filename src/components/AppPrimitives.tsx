import Svg, { Path } from 'react-native-svg';
import { HudButton } from './HudButton';
import { GameTitle, raised } from '@/src/components/GameKit';
import { appIcons } from '@/src/icons/appIcons';
import { StarCoin } from '@/src/components/StarCoin';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { ComponentProps, PropsWithChildren, useEffect, useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewProps,
  ViewStyle,
} from 'react-native';

import { useLanguage } from '@/src/context/LanguageContext';
import { useTokens } from '@/src/context/TokenContext';
import { useAppTheme } from '@/src/theme/appTheme';
import { designTypography, interaction, softShadow } from '@/src/theme/designSystem';

type AppCardProps = PropsWithChildren<{
  muted?: boolean;
  style?: StyleProp<ViewStyle>;
}>;

type AppButtonVariant = 'primary' | 'success' | 'secondary' | 'ghost' | 'danger';

type AppButtonProps = {
  disabled?: boolean;
  icon?: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  variant?: AppButtonVariant;
};

type AppChipProps = PropsWithChildren<{
  active?: boolean;
  tone?: 'neutral' | 'success' | 'warning';
  style?: StyleProp<ViewStyle>;
}>;

type AppHeaderProps = {
  onBack?: () => void;
  showTokenPill?: boolean;
  subtitle?: string;
  title: string;
};

type AppTextInputProps = TextInputProps & {
  error?: string | null;
  helperText?: string;
  label: string;
  unit?: string;
};

type SectionHeaderProps = {
  caption?: string;
  title: string;
};

type MacroDisplayProps = {
  color?: string;
  label: string;
  value: string;
};

export function AppCard({ children, muted = false, style }: AppCardProps) {
  const theme = useAppTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: muted ? theme.cardAlt : theme.card,
          borderColor: theme.cardBorder,
          borderRadius: theme.radii.xl,
          padding: theme.spacing.cardPadding,

        },
        style,
      ]}>
      {children}
    </View>
  );
}

export function AppButton({
  disabled = false,
  icon,
  label,
  onPress,
  style,
  variant = 'primary',
}: AppButtonProps) {
  const theme = useAppTheme();
  const isFilled = variant === 'primary' || variant === 'success' || variant === 'danger';
  const backgroundColor =
    variant === 'success'
      ? theme.success
      : variant === 'danger'
        ? theme.danger
        : variant === 'secondary'
          ? theme.card
          : variant === 'ghost'
            ? theme.chipBackground
            : theme.primary;
  const foregroundColor = isFilled ? theme.onPrimary : theme.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: disabled ? theme.chipBackground : backgroundColor,
          borderColor: isFilled ? 'transparent' : theme.cardBorder,
          borderRadius: theme.radii.large,

        },
        isFilled && !disabled && raised,
        disabled && styles.disabled,
        pressed && !disabled ? styles.pressed : null,
        style,
      ]}>
      {icon ? (
        <Ionicons color={disabled ? theme.mutedText : foregroundColor} name={icon} size={18} />
      ) : null}
      <Text style={[styles.buttonText, { color: disabled ? theme.mutedText : foregroundColor }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function AppChip({ active = false, children, style, tone = 'neutral' }: AppChipProps) {
  const theme = useAppTheme();
  const toneColor = tone === 'success' ? theme.success : tone === 'warning' ? theme.warning : theme.primary;

  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: active ? toneColor : theme.chipBackground,
          borderColor: active ? toneColor : theme.cardBorder,
          borderRadius: theme.radii.full,
        },
        style,
      ]}>
      <Text style={[styles.chipText, { color: active ? theme.onPrimary : theme.mutedText }]}>
        {children}
      </Text>
    </View>
  );
}

export function TokenPill({ dashboard = false }: { dashboard?: boolean } = {}) {
  const { tokenBalance, walletReady } = useTokens();
  const { t } = useLanguage();
  const theme = useAppTheme();
  const reducedMotion = useReducedMotion();
  const pulse = useRef(new Animated.Value(1)).current;
  const previousBalance = useRef(tokenBalance);

  useEffect(() => {
    if (previousBalance.current === tokenBalance) {
      return;
    }

    previousBalance.current = tokenBalance;
    if (reducedMotion) return;
    const animation = Animated.sequence([
      Animated.timing(pulse, { toValue: 1.14, duration: 95, useNativeDriver: true }),
      Animated.spring(pulse, { toValue: 1, friction: 5, useNativeDriver: true }),
    ]);
    animation.start();
    return () => {
      animation.stop();
      pulse.setValue(1);
    };
  }, [pulse, reducedMotion, tokenBalance]);

  const label = walletReady ? t('today.tokens', { count: tokenBalance }) : t('settings.tokens');
  const openTokens = () => router.push({ pathname: '/settings', params: { panel: 'tokens' } });
  const coin = (
    <Animated.View style={{ transform: [{ scale: pulse }] }}>
      <StarCoin size={dashboard ? 27 : 28} />
      {dashboard && (
        <Svg width={16} height={16} viewBox="0 0 16 16" accessible={false}
          style={{ position: 'absolute', right: -3, bottom: -2 }}>
          <Path d="M6 1H10V6H15V10H10V15H6V10H1V6H6Z"
            fill="#78F0A4" stroke="#103C28" strokeWidth={1.6} strokeLinejoin="round" />
        </Svg>
      )}
    </Animated.View>
  );
  const plus = (
    <View style={styles.tokenPlus}>
      <Ionicons color='#073D2D' name={appIcons.add} size={15} />
    </View>
  );
  if (dashboard) {
    return <HudButton tone="token" label={label} onPress={openTokens} icon={<View style={{ paddingEnd: 3 }}>{coin}</View>} count={walletReady ? tokenBalance : undefined} />;
  }

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole='button'
      onPress={openTokens}
      style={({ pressed }) => [styles.tokenTarget, pressed && styles.tokenPressed]}
    >
      <View style={[styles.tokenBar, { backgroundColor: theme.token.background, borderColor: theme.token.border }]}>
        {coin}
        <Text style={[styles.tokenText, { color: theme.token.text }]}>{walletReady ? tokenBalance : '—'}</Text>
        {plus}
      </View>
    </Pressable>
  );
}

export function AppHeader({ onBack, showTokenPill = false, subtitle, title }: AppHeaderProps) {
  const theme = useAppTheme();
  const { t } = useLanguage();

  return (
    <View style={styles.header}>
      <View style={styles.headerTopRow}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            onPress={onBack}
            style={({ pressed }) => [styles.headerBack, pressed && styles.pressed]}>
            <Ionicons color={theme.primary} name={appIcons.chevronBack} size={17} />
            <Text style={[styles.headerBackText, { color: theme.primary }]}>{t('common.back')}</Text>
          </Pressable>
        ) : (
          <View />
        )}
        {showTokenPill ? <TokenPill /> : null}
      </View>
      <View style={styles.headerTextBlock}>
        <GameTitle icon={appIcons.nutrition} tone="green">{title}</GameTitle>
        {subtitle ? (
          <Text style={[styles.headerSubtitle, { color: theme.mutedText }]}>{subtitle}</Text>
        ) : null}
      </View>
    </View>
  );
}

export function SectionHeader({ caption, title }: SectionHeaderProps) {
  const theme = useAppTheme();

  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: theme.text }]}>{title}</Text>
      {caption ? <Text style={[styles.sectionCaption, { color: theme.mutedText }]}>{caption}</Text> : null}
    </View>
  );
}

export function AppTextInput({
  error,
  helperText,
  label,
  multiline,
  style,
  unit,
  ...props
}: AppTextInputProps) {
  const theme = useAppTheme();
  const hasError = Boolean(error);

  return (
    <View style={styles.inputField}>
      <View style={styles.inputLabelRow}>
        <Text style={[styles.inputLabel, { color: theme.text }]}>{label}</Text>
        {unit ? <Text style={[styles.inputUnit, { color: theme.mutedText }]}>{unit}</Text> : null}
      </View>
      <TextInput
        accessibilityLabel={label}
        multiline={multiline}
        placeholderTextColor={theme.textTertiary}
        style={[
          styles.textInput,
          multiline && styles.textArea,
          {
            backgroundColor: theme.inputBackground,
            borderColor: hasError ? theme.warning : theme.cardBorder,
            color: theme.text,
          },
          style,
        ]}
        textAlignVertical={multiline ? 'top' : props.textAlignVertical}
        {...props}
      />
      {error || helperText ? (
        <Text style={[styles.inputHelper, { color: error ? theme.warning : theme.mutedText }]}>
          {error ?? helperText}
        </Text>
      ) : null}
    </View>
  );
}

export function MacroPill({ color, label, value }: MacroDisplayProps) {
  const theme = useAppTheme();
  const activeColor = color ?? theme.primary;

  return (
    <View style={[styles.macroPill, { backgroundColor: `${activeColor}14` }]}>
      <Text style={[styles.macroLabel, { color: activeColor }]}>{label}</Text>
      <Text style={[styles.macroValue, { color: theme.text }]}>{value}</Text>
    </View>
  );
}

export function MacroRow({ color, label, value }: MacroDisplayProps) {
  const theme = useAppTheme();
  const activeColor = color ?? theme.primary;

  return (
    <View style={styles.macroRow}>
      <View style={[styles.macroDot, { backgroundColor: activeColor }]} />
      <Text style={[styles.macroRowLabel, { color: theme.text }]}>{label}</Text>
      <Text style={[styles.macroRowValue, { color: theme.text }]}>{value}</Text>
    </View>
  );
}

export function ErrorState({
  children,
  style,
  ...props
}: PropsWithChildren<ViewProps>) {
  const theme = useAppTheme();

  return (
    <View
      {...props}
      style={[
        styles.errorState,
        {
          backgroundColor: theme.warningSoft,
          borderColor: theme.cardBorder,
          borderRadius: theme.radii.large,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 14,
    borderWidth: 1,
    ...softShadow,
  },
  button: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    paddingHorizontal: 18,
    ...softShadow,
  },
  buttonText: {
    flexShrink: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
  },
  chip: {
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  errorState: {
    gap: 8,
    borderWidth: 1,
    padding: 14,
  },
  header: {
    gap: 12,
    paddingBottom: 18,
  },
  headerTopRow: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerBack: {
    minHeight: interaction.target,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingRight: 12,
  },
  headerBackText: {
    fontSize: 13,
    fontWeight: '700',
  },
  headerTextBlock: {
    gap: 5,
  },
  headerTitle: designTypography.screenTitle,
  headerSubtitle: {
    maxWidth: 380,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  inputField: {
    gap: 8,
  },
  inputHelper: {
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 17,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  inputLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  inputUnit: {
    fontSize: 12,
    fontWeight: '700',
  },
  macroDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  macroLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  macroPill: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
  },
  macroRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  macroRowLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
  },
  macroRowValue: {
    fontSize: 14,
    fontWeight: '700',
  },
  macroValue: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionCaption: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  sectionHeader: {
    gap: 4,
  },
  sectionTitle: designTypography.sectionTitle,
  textArea: {
    minHeight: 140,
    paddingTop: 14,
  },
  textInput: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    fontSize: 15,
    fontWeight: '800',
  },
  tokenTarget: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center' },
  tokenPressed: { transform: [{ scale: 0.95 }] },
  tokenBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingEnd: 5,
    borderRadius: 20,
    borderWidth: 1,
  },
  tokenText: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  tokenPlus: {
    width: 17,
    height: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: '#78E6AE',
    borderBottomWidth: 2,
    borderBottomColor: '#30A979',
  },
  disabled: {
    opacity: interaction.disabled,
    elevation: 0,
  },
  pressed: {
    opacity: 0.86,
  },
});
