import { useCalories } from '@/src/context/CalorieContext';
import {
  designColors,
  designRadii,
  designSpacing,
  todayDarkColors,
  todayLightColors,
} from '@/src/theme/designSystem';
import { TodayDashboardStyle } from '@/src/types';

export type AppThemeMode = TodayDashboardStyle;
type TodayThemeColors = { [K in keyof typeof todayLightColors]: string };

export type AppTheme = {
  mode: AppThemeMode;
  isDark: boolean;
  background: string;
  card: string;
  cardAlt: string;
  cardBorder: string;
  surfaceMuted: string;
  text: string;
  mutedText: string;
  textTertiary: string;
  primary: string;
  onPrimary: string;
  actionFill: string;
  primarySoft: string;
  warning: string;
  warningSoft: string;
  success: string;
  successDark: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  purple: string;
  purpleSoft: string;
  inputBackground: string;
  chipBackground: string;
  tabBarBackground: string;
  tabBarBorder: string;
  shadow: string;
  today: TodayThemeColors;
  radii: {
    small: number;
    medium: number;
    large: number;
    xl: number;
    full: number;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    screenHorizontal: number;
    cardPadding: number;
    sectionGap: number;
    bottomPaddingWithTabs: number;
  };
};

export const classicTheme: AppTheme = {
  mode: 'classic',
  isDark: false,
  background: designColors.appBackground,
  card: designColors.surface,
  cardAlt: designColors.surfaceSoft,
  cardBorder: designColors.border,
  surfaceMuted: designColors.surfaceMuted,
  text: designColors.textPrimary,
  mutedText: designColors.textSecondary,
  textTertiary: designColors.textMuted,
  primary: designColors.primary,
  onPrimary: '#FFFFFF',
  actionFill: designColors.primary,
  primarySoft: designColors.primarySoft,
  warning: designColors.warning,
  warningSoft: designColors.warningSoft,
  success: designColors.success,
  successDark: designColors.successDark,
  successSoft: designColors.successSoft,
  danger: designColors.danger,
  dangerSoft: designColors.dangerSoft,
  purple: designColors.purple,
  purpleSoft: designColors.purpleSoft,
  inputBackground: designColors.surfaceMuted,
  chipBackground: designColors.surfaceMuted,
  tabBarBackground: designColors.surface,
  tabBarBorder: designColors.border,
  shadow: designColors.textPrimary,
  today: todayLightColors,
  radii: designRadii,
  spacing: designSpacing,
};

export const premiumDarkTheme: AppTheme = {
  mode: 'premiumDark',
  isDark: true,
  background: '#101218',
  card: '#191D27',
  cardAlt: '#202532',
  cardBorder: '#303745',
  surfaceMuted: '#232936',
  text: '#F6F7FC',
  mutedText: '#B0B9CD',
  textTertiary: '#A3ADC2',
  primary: '#92ADFF',
  onPrimary: '#081636',
  actionFill: '#244FE7',
  primarySoft: '#1E3059',
  warning: '#F97316',
  warningSoft: '#3B2415',
  success: '#92ADFF',
  successDark: '#92ADFF',
  successSoft: '#123123',
  danger: '#FB7185',
  dangerSoft: '#3B1720',
  purple: '#A78BFA',
  purpleSoft: '#2E2355',
  inputBackground: '#202532',
  chipBackground: '#303745',
  tabBarBackground: '#191D27',
  tabBarBorder: '#303745',
  shadow: '#020617',
  today: todayDarkColors,
  radii: designRadii,
  spacing: designSpacing,
};

export function getAppTheme(mode: AppThemeMode): AppTheme {
  return mode === 'premiumDark' ? premiumDarkTheme : classicTheme;
}

export function useAppTheme() {
  const { todayDashboardStyle } = useCalories();

  return getAppTheme(todayDashboardStyle);
}
