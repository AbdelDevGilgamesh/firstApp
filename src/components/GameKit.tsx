import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useAppTheme } from '@/src/theme/appTheme';

export const gameColors = {
  blue: ['#3479EA', '#1B4CA5'],
  green: ['#129267', '#075A48'],
  rose: ['#DC4065', '#A12444'],
  orange: ['#E9781C', '#A74111'],
  violet: ['#8256DC', '#56349C'],
} as const;
export type GameTone = keyof typeof gameColors;
type Icon = ComponentProps<typeof Ionicons>['name'];

export const raised = {
  borderBottomWidth: 4,
  borderBottomColor: 'rgba(0, 12, 42, 0.27)',
} as const;

export function GameBadge({ icon, tone, size = 36, soft = false }: {
  icon: Icon; tone: GameTone; size?: number; soft?: boolean;
}) {
  const { isDark } = useAppTheme();
  const [face, edge] = gameColors[tone];
  const ink = soft ? (isDark ? { blue: "#92C5FF", green: "#78E4B9", rose: "#FF99B5", orange: "#FFBC76", violet: "#CCAAFF" }[tone] : edge) : "white";
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.badge, { width: size, height: size, borderRadius: size * 0.34,
        backgroundColor: face, borderBottomColor: edge, borderBottomWidth: Math.ceil(size / 14) },
        soft && { backgroundColor: face + (isDark ? "30" : "17"), borderWidth: 1, borderBottomWidth: 2, borderColor: face + "38" }]}>
      <View style={[styles.gloss, soft && { opacity: 0.32 }]} />
      <Ionicons color={ink} name={icon} size={Math.round(size * 0.51)} />
      <Svg width={size * 0.26} height={size * 0.26} viewBox="0 0 12 12"
        style={{ position: 'absolute', right: 2, top: 1 }}>
        <Path d="M6 0Q6 6 12 6Q6 6 6 12Q6 6 0 6Q6 6 6 0" fill={soft ? ink : "#FFF6CE"} />
      </Svg>
    </View>
  );
}

export function GameTitle({ icon, tone, children, small = false }: {
  icon: Icon; tone: GameTone; children: ReactNode; small?: boolean;
}) {
  const theme = useAppTheme();
  return (
    <View style={styles.heading}>
      <GameBadge icon={icon} tone={tone} size={small ? 32 : 39} />
      <Text accessibilityRole="header" style={[styles.title, { color: theme.text, fontSize: small ? 20 : 25 }]}>
        {children}
      </Text>
    </View>
  );
}

const worlds = {
  camp: ['#123763', '#3771AF', '#153765'],
  ruins: ['#A83D0B', '#ED7023', '#BE480F'],
  keep: ['#362060', '#674591', '#2B1B54'],
  lake: ['#083859', '#17779D', '#0A4B78'],
} as const;

// Use a fixed-width scene at the trailing edge. Text can grow independently of the art.
export function GameScene({ world }: { world: keyof typeof worlds }) {
  const [night, ridge, ground] = worlds[world];
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: night, overflow: 'hidden' }]}>
      <Svg width={155} height={110} viewBox="0 0 155 110" style={{ position: 'absolute', right: 0, top: 0 }}>
        <Circle cx={109} cy={50} r={48} fill="#FFE7CC" opacity={0.06} />
        <Circle cx={109} cy={50} r={36} fill="#FFE7CC" opacity={0.12} />
        <Circle cx={109} cy={50} r={26} fill={world === 'ruins' ? '#FFE58C' : '#FFEDBC'} />
        <Path d="M5 88L58 47 75 63 106 46 123 62 155 36V110H5Z" fill={ridge} />
        <Path d="M0 100L60 67 90 85 155 58V110H0Z" fill={ground} />
        {world === 'camp' && <>
          {[60, 73, 136, 149].map((x, i) => (
            <G key={x} transform={`translate(${x} ${80-i*4}) scale(${i%2 ? 1 : 0.72})`}>
              <Path d="M0 -40L-9 -21H-5L-14 -8H-9L-16 1H16L9 -8H14L5 -21H9Z" fill="#071F42" />
            </G>
          ))}
          <Path d="M74 85L96 50 118 55 137 81 112 86Z" fill="#F29335" />
          <Path d="M74 85L96 50 113 86Z" fill="#FFDF76" />
          <Path d="M87 85L96 61 102 85Z" fill="#753537" />
          <Path d="M96 51V35L112 39 96 45" fill="#FF6751" stroke="#FF9265" />
        </>}
        {world === 'ruins' && <>
          <Path d="M44 86L66 78 73 42H86L89 60 102 68 109 54 116 52 119 32H136L142 66 155 64V100H44Z" fill="#C44D0D" />
          <Path d="M73 42H86L81 46 78 65 69 72Z M119 32H136L128 39 122 65 113 71Z" fill="#FFAC43" />
          <Path d="M22 98L81 71 110 84 155 62V110H22Z" fill="#933309" />
          <Path d="M59 95Q114 85 126 79T155 73" stroke="#FFCC76" strokeWidth={2} strokeDasharray="2 5" fill="none" />
        </>}
        {world === 'keep' && <>
          <Path d="M64 92V53H83V65H93V39H112V63H122V48H140V91Z" fill="#261947" />
          <Path d="M59 53L74 32 88 53Z M87 39L102 16 118 39Z M117 48L131 27 145 48Z" fill="#A680EF" />
          <Path d="M102 16V6L118 9 102 14Z" fill="#FFD457" />
          <Path d="M72 59v8M102 45v9M131 54v9M100 74v12" stroke="#FFD576" strokeWidth={4} />
        </>}
        {world === 'lake' && <>
          <Path d="M21 74Q60 62 93 72T155 65V110H21Z" fill="#269CDC" />
          <Path d="M36 83Q64 77 100 84T155 78V110H36Z" fill="#165899" />
          <Path d="M76 65H131L122 74H84Z" fill="#132D50" />
          <Path d="M102 60V25L78 60Z" fill="white" />
          <Path d="M106 60V33L125 60Z" fill="#FF8B4C" />
        </>}
        <Path d="M34 26l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z M146 9l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z" fill="#FFE88B" />
        <Circle cx={68} cy={12} r={1.6} fill="#FFF" />
        <Circle cx={47} cy={48} r={1.5} fill="#FFF" />
        <Path d="M0 110V70Q30 103 101 94T155 88V110Z" fill={night} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  gloss: { position: 'absolute', top: 2, left: 3, right: 3, height: '43%', backgroundColor: '#FFFFFF30',
    borderRadius: 16, borderTopWidth: 1, borderColor: '#FFFFFF80' },
  heading: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 10 },
  title: { fontWeight: '800', flexShrink: 1, letterSpacing: -0.45 },
});
