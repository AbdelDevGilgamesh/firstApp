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
  inputBackground: designColors.surface,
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
  background: '#171B18',
  card: '#222A24',
  cardAlt: '#202E27',
  cardBorder: '#324239',
  surfaceMuted: '#24332B',
  text: '#F7F2E6',
  mutedText: '#B7C5BC',
  textTertiary: '#A1B1A7',
  primary: '#B9D6A2',
  onPrimary: '#10251A',
  actionFill: '#28563F',
  primarySoft: '#183C2B',
  warning: '#F97316',
  warningSoft: '#3B2415',
  success: '#B9D6A2',
  successDark: '#B9D6A2',
  successSoft: '#123123',
  danger: '#FB7185',
  dangerSoft: '#3B1720',
  purple: '#A78BFA',
  purpleSoft: '#2E2355',
  inputBackground: '#202E27',
  chipBackground: '#324239',
  tabBarBackground: '#222A24',
  tabBarBorder: '#324239',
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
