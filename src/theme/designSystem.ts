import { Platform, type ViewStyle } from 'react-native';

export const motion = { press: 100, select: 150, enter: 200, sheet: 240, progress: 300 } as const;
export const iconSizes = { inline: 16, action: 20, navigation: 24, feature: 28 } as const;
export const interaction = { target: 44, pressed: 0.84, disabled: 0.55 } as const;

export const softShadow: ViewStyle = Platform.select({
  web: { boxShadow: '0 3px 12px rgba(24, 52, 37, 0.06)' },
  ios: { shadowColor: '#183425', shadowOffset: { width: 0, height: 3 }, shadowRadius: 8, shadowOpacity: 0.07 },
  default: { elevation: 1 },
})!;

export const designColors = {
  appBackground: '#FBFAF5',
  surface: '#FFFDF8',
  surfaceSoft: '#F2F4ED',
  surfaceMuted: '#ECEFE8',
  textPrimary: '#151922',
  textSecondary: '#58635D',
  textMuted: '#68736D',
  border: '#E9E4D9',
  primary: '#176B45',
  primarySoft: '#EAF7EE',
  success: '#2F855A',
  successDark: '#1F5E3F',
  successSoft: '#E7F3EA',
  warning: '#B96935',
  warningSoft: '#FFF0E6',
  danger: '#C2413A',
  dangerSoft: '#FDECEC',
  purple: '#7C4DFF',
  purpleSoft: '#EFE9FF',
} as const;

export const headerPillColors = {
  streakBg: '#EAF7EE',
  streakBorder: '#2E8B57',
  streakIcon: '#F59E0B',
  streakText: '#14532D',
  tokenBg: '#FFF9F0',
  tokenBorder: '#E7DDCF',
  tokenCoinBg: '#FFE8BF',
  tokenCoinIcon: '#D97706',
  tokenText: '#111827',
  tokenLabel: '#374151',
  addTokenBg: '#2F6BFF',
} as const;

export const todayLightColors = {
  background: '#FBFAF5',
  cardBase: '#FFFDF8',
  textPrimary: '#151922',
  textSecondary: '#626A73',
  textMuted: '#68736D',
  todayStatLabel: '#5B6068',
  todayStatUnit: '#68736D',

  cardBlueBg: '#FCFCFF',
  cardBlueBorder: '#CFE1FF',
  cardBlueIconBg: '#EEF5FF',
  accentBlue: '#2F6BFF',
  accentBlueSecondary: '#4BA3FF',
  waterBorder: '#B9DAFF',
  blueTrack: '#DDEBFF',
  blueDot: '#DCEBFF',

  cardGreenBg: '#F8FEF8',
  cardGreenBorder: '#B9E8C9',
  cardGreenStrongBorder: '#18A957',
  cardGreenIconBg: '#EAF8EF',
  accentGreen: '#0E9B5B',
  accentGreenDark: '#11834E',
  caloriesGreen: '#168A55',
  foodIconGreen: '#0E7A4A',
  greenDecoration: '#DDF4E6',

  cardWarmBg: '#FDFBFA',
  todayNetCardBg: '#FEFCFA',
  todayNetCardBorder: '#FEF0EB',
  cardOrangeBg: '#FFF8ED',
  cardCoralBg: '#FFF4F3',
  cardOrangeBorder: '#F6D8B7',
  cardCoralBorder: '#FFD2D2',
  cardWarmIconBg: '#FFF0E8',
  cardOrangeIconBg: '#FFEFD6',
  cardCoralIconBg: '#FFE8E8',
  accentOrange: '#F58220',
  accentCoral: '#F97373',
  trendOrange: '#EA580C',

  foodCardBg: '#FFFDF8',
  foodCardBorder: '#EDE3D4',
  foodGreenBorder: '#D8EEDB',
  menuBg: '#F7F5EF',
  menuDots: '#666A70',
  macroProteinBg: '#EAF8EF',
  macroCarbsBg: '#EEF5FF',
  macroFatBg: '#FFF3E2',
} as const;

export const todayDarkColors = {
  background: '#101915',
  cardBase: '#18231E',
  textPrimary: '#F8FAFC',
  textSecondary: '#B7C5BC',
  textMuted: '#A1B1A7',
  todayStatLabel: '#B7C5BC',
  todayStatUnit: '#A1B1A7',

  cardBlueBg: '#0D2238',
  cardBlueBorder: '#1D4F86',
  cardBlueIconBg: '#102B49',
  accentBlue: '#60A5FA',
  accentBlueSecondary: '#38BDF8',
  waterBorder: '#1D4F86',
  blueTrack: '#12395F',
  blueDot: '#12395F',

  cardGreenBg: '#0D261A',
  cardGreenBorder: '#247B4F',
  cardGreenStrongBorder: '#22C55E',
  cardGreenIconBg: '#123322',
  accentGreen: '#86EFAC',
  accentGreenDark: '#86EFAC',
  caloriesGreen: '#86EFAC',
  foodIconGreen: '#86EFAC',
  greenDecoration: '#16432B',

  cardWarmBg: '#2B1B0C',
  todayNetCardBg: '#2B1B0C',
  todayNetCardBorder: '#8B4A16',
  cardOrangeBg: '#2B1B0C',
  cardCoralBg: '#2B1218',
  cardOrangeBorder: '#8B4A16',
  cardCoralBorder: '#80343F',
  cardWarmIconBg: '#3B2411',
  cardOrangeIconBg: '#3B2411',
  cardCoralIconBg: '#3B1720',
  accentOrange: '#FDBA74',
  accentCoral: '#FDA4AF',
  trendOrange: '#FDBA74',

  foodCardBg: '#18231E',
  foodCardBorder: '#324239',
  foodGreenBorder: '#247B4F',
  menuBg: '#1E293B',
  menuDots: '#B7C5BC',
  macroProteinBg: 'rgba(134, 239, 172, 0.16)',
  macroCarbsBg: 'rgba(96, 165, 250, 0.16)',
  macroFatBg: 'rgba(253, 186, 116, 0.16)',
} as const;

export const designRadii = {
  small: 12,
  medium: 16,
  large: 20,
  xl: 24,
  full: 999,
} as const;

export const designSpacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  screenHorizontal: 20,
  cardPadding: 16,
  sectionGap: 24,
  bottomPaddingWithTabs: 24,
} as const;

export const designTypography = {
  display: { fontSize: 40, lineHeight: 48, fontWeight: '800' },
  metric: { fontSize: 24, lineHeight: 30, fontWeight: '800' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  screenTitle: {
    fontSize: 30,
    fontWeight: '800',
    lineHeight: 36,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 24,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 22,
  },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  body: {
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 21,
  },
  caption: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 17,
  },
  badge: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0,
  },
} as const;
