import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';
import { designTypography, softShadow } from '@/src/theme/designSystem';

type Nutrition = Record<'protein' | 'carbs' | 'fat', number>;
type Props = { consumed: number; goal: number; goals: Nutrition; macros: Nutrition; onPress: () => void };

function ratio(value: number, goal: number) {
  return goal > 0 ? Math.min(1, Math.max(0, value / goal)) : 0;
}

export function DailyBalance({ consumed, goal, goals, macros, onPress }: Props) {
  const { t } = useLanguage();
  const theme = useAppTheme();
  const over = consumed > goal;
  const progress = ratio(consumed, goal);
  const ink = over ? theme.warning : theme.primary;
  const colors = { protein: theme.today.accentBlue, carbs: theme.today.accentOrange, fat: theme.primary };
  const perimeter = 84 * Math.PI;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.panel, { backgroundColor: theme.card, borderColor: theme.cardBorder, opacity: pressed ? 0.85 : 1 }]}>
      <View style={styles.line}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[designTypography.label, { color: theme.mutedText }]}>{t(over ? 'today.overGoal' : 'today.remaining')}</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.total, { color: theme.text }]}>
            {Math.abs(goal - consumed)}<Text style={styles.unit}> kcal</Text>
          </Text>
          <Text style={[designTypography.caption, { color: theme.mutedText }]}>{t('today.eaten')} · {consumed} / {goal}</Text>
        </View>
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Svg height={94} width={94} viewBox="0 0 100 100">
            <Circle cx={50} cy={50} r={42} stroke={theme.surfaceMuted} strokeWidth={9} fill="none" />
            {progress > 0 && <Circle cx={50} cy={50} r={42} stroke={ink} strokeWidth={9} fill="none"
              strokeLinecap="round" transform="rotate(-90 50 50)" strokeDasharray={[perimeter, perimeter]} strokeDashoffset={perimeter * (1 - progress)} />}
          </Svg>
          <View style={{ position: 'absolute', alignItems: 'center' }}>
            <Ionicons name="flame" color={ink} size={21} />
            <Text style={[designTypography.bodyStrong, { color: theme.text }]}>{goal > 0 ? Math.round(100 * consumed / goal) + '%' : '—'}</Text>
          </View>
        </View>
      </View>
      <View style={[styles.nutrients, { borderColor: theme.cardBorder }]}>
        {(['protein', 'carbs', 'fat'] as const).map(key => (
          <View key={key} style={{ flex: 1, minWidth: 68, gap: 5 }}>
            <Text style={[designTypography.caption, { color: theme.text }]}>{t('today.' + key)}</Text>
            <View style={{ height: 5, backgroundColor: theme.surfaceMuted, borderRadius: 3 }}>
              <View style={{ height: 5, borderRadius: 3, backgroundColor: colors[key], width: `${100 * ratio(macros[key], goals[key])}%` }} />
            </View>
            <Text style={[designTypography.caption, { color: theme.mutedText }]}>{Math.round(macros[key])} / {goals[key]}g</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: { ...softShadow, padding: 16, borderRadius: 18, borderWidth: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  total: { fontSize: 40, fontWeight: '700', letterSpacing: -1 },
  unit: { fontSize: 18, fontWeight: '500', letterSpacing: 0 },
  nutrients: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 13, paddingTop: 12, borderTopWidth: 1 },
});
