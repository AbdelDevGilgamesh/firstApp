import { Platform, type ViewStyle } from 'react-native';

export const motion = { press: 100, select: 150, enter: 200, sheet: 240, progress: 300 } as const;
export const iconSizes = { inline: 16, action: 20, navigation: 24, feature: 28 } as const;
export const interaction = { target: 44, pressed: 0.84, disabled: 0.55 } as const;

export const softShadow: ViewStyle = Platform.select({
  web: { boxShadow: '0 1px 2px rgba(39, 37, 28, 0.04)' },
  ios: { shadowColor: '#183425', shadowOffset: { width: 0, height: 3 }, shadowRadius: 8, shadowOpacity: 0.035 },
  default: { elevation: 1 },
})!;

export const designColors = {
  appBackground: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceSoft: '#F6F7FA',
  surfaceMuted: '#F1F3F7',
  textPrimary: '#111522',
  textSecondary: '#565F71',
  textMuted: '#636D7D',
  border: '#E4E7ED',
  primary: '#244FE7',
  primarySoft: '#EBF0FF',
  success: '#087960',
  successDark: '#006751',
  successSoft: '#EBF0FF',
  warning: '#BB450E',
  warningSoft: '#FFF0E6',
  danger: '#C2413A',
  dangerSoft: '#FDECEC',
  purple: '#74566C',
  purpleSoft: '#EFE9FF',
} as const;

export const headerPillColors = {
  streakBg: '#EBF0FF',
  streakBorder: '#2E8B57',
  streakIcon: '#BC542D',
  streakText: '#14532D',
  tokenBg: '#FFF9F0',
  tokenBorder: '#E7DDCF',
  tokenCoinBg: '#FFE8BF',
  tokenCoinIcon: '#D97706',
  tokenText: '#111827',
  tokenLabel: '#374151',
  addTokenBg: '#244FE7',
} as const;

export const todayLightColors = {
  background: '#FFFFFF',
  cardBase: '#FFFFFF',
  textPrimary: '#111522',
  textSecondary: '#566075',
  textMuted: '#636D7D',
  todayStatLabel: '#5B6068',
  todayStatUnit: '#636D7D',

  cardBlueBg: '#FCFCFF',
  cardBlueBorder: '#CFE1FF',
  cardBlueIconBg: '#E4EEED',
  accentBlue: '#244FE7',
  accentBlueSecondary: '#4BA3FF',
  waterBorder: '#B9DAFF',
  blueTrack: '#DDEBFF',
  blueDot: '#DCEBFF',

  cardGreenBg: '#F8FEF8',
  cardGreenBorder: '#B9E8C9',
  cardGreenStrongBorder: '#18A957',
  cardGreenIconBg: '#E4EDDF',
  accentGreen: '#087960',
  accentGreenDark: '#11834E',
  caloriesGreen: '#244FE7',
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
  accentOrange: '#B75329',
  accentCoral: '#F97373',
  trendOrange: '#EA580C',

  foodCardBg: '#FFFFFF',
  foodCardBorder: '#E4E7ED',
  foodGreenBorder: '#D8EEDB',
  menuBg: '#F1F3F7',
  menuDots: '#666A70',
  macroProteinBg: '#E4EDDF',
  macroCarbsBg: '#E4EEED',
  macroFatBg: '#FFF3E2',
} as const;

export const todayDarkColors = {
  background: '#101218',
  cardBase: '#191D27',
  textPrimary: '#F8FAFC',
  textSecondary: '#B0B9CD',
  textMuted: '#A3ADC2',
  todayStatLabel: '#B0B9CD',
  todayStatUnit: '#A3ADC2',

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
  accentGreen: '#92ADFF',
  accentGreenDark: '#92ADFF',
  caloriesGreen: '#92ADFF',
  foodIconGreen: '#92ADFF',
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

  foodCardBg: '#191D27',
  foodCardBorder: '#303745',
  foodGreenBorder: '#247B4F',
  menuBg: '#1E293B',
  menuDots: '#B0B9CD',
  macroProteinBg: 'rgba(134, 239, 172, 0.16)',
  macroCarbsBg: 'rgba(96, 165, 250, 0.16)',
  macroFatBg: 'rgba(253, 186, 116, 0.16)',
} as const;

export const designRadii = {
  small: 8,
  medium: 12,
  large: 15,
  xl: 18,
  full: 999,
} as const;

export const designSpacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 18,
  screenHorizontal: 20,
  cardPadding: 16,
  sectionGap: 24,
  bottomPaddingWithTabs: 24,
} as const;

export const designTypography = {
  display: { fontSize: 40, lineHeight: 48, fontWeight: '600' },
  metric: { fontSize: 24, lineHeight: 30, fontWeight: '600' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  screenTitle: {
    fontWeight: '700',
    fontSize: 31,
    lineHeight: 38,
    letterSpacing: -1.2,
  },
  sectionTitle: {
    fontWeight: '700',
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.5,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '600',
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
