import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useAppTheme } from '@/src/theme/appTheme';

type HudButtonProps = {
  label: string;
  onPress: () => void;
  tone: 'streak' | 'token' | 'water';
  icon: ReactNode;
  count?: number;
  trailing?: ReactNode;
};

export function HudButton({ label, onPress, tone, icon, count, trailing }: HudButtonProps) {
  const { isDark, token } = useAppTheme();
  const palette = {
    streak: isDark ? ['#42291E', '#945334', '#FFD1A1'] : ['#FFF0E2', '#E9AD80', '#843A12'],
    token: [token.background, token.border, token.text],
    water: isDark ? ['#192F52', '#396BB3', '#97C6FF'] : ['#E6F2FF', '#92BBF4', '#225CC7'],
  }[tone];
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={styles.target}>
      {({ pressed }) => (
        <View style={[styles.face, { backgroundColor: palette[0], borderColor: palette[1] },
          count !== undefined && { paddingEnd: trailing ? 5 : 9 }, pressed && styles.down]}>
          {icon}
          {count !== undefined && <Text style={[styles.count, { color: palette[2] }]}>{count}</Text>}
          {trailing}
        </View>
      )}
    </Pressable>
  );
}

export function StreakFlame() {
  return (
    <Svg width={23} height={25} viewBox="0 0 24 26" accessible={false}>
      <Path d="M10 1C17 4 16 10 18 11L20 7C27 19 19 25 12 25S0 19 3 11L6 6L7 12C10 10 12 6 10 1Z" fill="#F56820" stroke="#C44A0C" strokeLinejoin="round" />
      <Path d="M13 8C14 13 20 15 17 21C14 26 5 23 6 17L8 14L9 17Q13 14 13 8" fill="#FFB52A" />
      <Path d="M12 16Q18 23 12 23Q7 23 12 16" fill="#FFF7AD" />
    </Svg>
  );
}

export function WaterDrop() {
  return (
    <Svg width={24} height={26} viewBox="0 0 24 26" accessible={false}>
      <Path d="M12 1C10 5 3 11 3 16A9 9 0 0 0 21 16C21 11 14 5 12 1Z" fill="#358CFA" stroke="#235BC6" />
      <Path d="M4 16Q8 20 13 16T20 14A8.2 8.2 0 0 1 4 16" fill="#2163DF" />
      <Path d="M11 7Q7 12 7 14" stroke="#D3FAFF" strokeWidth={2.6} strokeLinecap="round" />
      <Path d="M14 21Q17 20 17 18" stroke="#84E7FF" strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  target: { minWidth: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  face: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minWidth: 40,
    minHeight: 38, borderWidth: 1, borderBottomWidth: 3, borderRadius: 14, gap: 4, paddingHorizontal: 5 },
  down: { transform: [{ translateY: 2 }], borderBottomWidth: 1, paddingBottom: 2 },
  count: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
