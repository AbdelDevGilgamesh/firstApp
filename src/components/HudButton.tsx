import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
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
  const { text } = useAppTheme();
  const streak = tone === 'streak';
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress}
      hitSlop={streak ? { top: 6, bottom: 6, left: 6, right: 6 } : undefined}
      style={({pressed}) => [styles.target, streak && styles.streak, pressed && {opacity: 0.6}]}>
      {icon}
      {count !== undefined && <Text style={[styles.count, {color: text, fontSize: streak ? 16 : 19}]}>{count}</Text>}
      {trailing}
    </Pressable>
  );
}

export function HydrationRing({ progress }: { progress: number }) {
  const { isDark } = useAppTheme();
  const circumference = 2 * Math.PI * 20;
  const fill = Math.min(1, Math.max(0, progress));
  return (
    <View style={styles.ring}>
      <Svg width={46} height={46} viewBox="0 0 46 46" accessible={false} style={StyleSheet.absoluteFill}>
        <Circle cx={23} cy={23} r={20} fill="none" stroke={isDark ? '#294568' : '#CEE5FF'} strokeWidth={3.5} />
        {fill > 0 && <Circle cx={23} cy={23} r={20} fill="none" stroke={isDark ? '#68B7FF' : '#2685FB'}
          strokeWidth={3.5} strokeLinecap="round" transform="rotate(-90 23 23)"
          strokeDasharray={[circumference, circumference]} strokeDashoffset={circumference * (1 - fill)} />}
      </Svg>
      <WaterDrop />
    </View>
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
  target: { minWidth: 46, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  streak: { minHeight: 32, justifyContent: 'flex-start', gap: 4 },
  ring: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  count: { fontWeight: '800', fontVariant: ['tabular-nums'] },
});
