import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';
import { designTypography } from '@/src/theme/designSystem';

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
  const highlight = over ? '#FFCDAB' : '#DCFF81';

  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.panel, { backgroundColor: theme.isDark ? '#193991' : '#204AE0', opacity: pressed ? 0.9 : 1 }]}>
      <View style={styles.line}>
        <Text style={styles.label}>{t(over ? 'today.overGoal' : 'today.remaining')}</Text>
        <Ionicons name="arrow-forward" color="white" size={21} />
      </View>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.total}>
        {Math.abs(goal - consumed)}<Text style={styles.unit}> kcal</Text>
      </Text>
      <View style={styles.ruler}>
        {Array.from({ length: 48 }, (_, i) => (
          <View key={i} style={{ flex: 1, height: i % 4 === 0 ? 24 : 16, borderRadius: 1,
            backgroundColor: i < Math.round(progress * 48) ? highlight : '#FFFFFF56' }} />
        ))}
      </View>
      <View style={styles.line}>
        <Text style={styles.label}>{t('today.eaten')}</Text>
        <Text style={styles.label}>{consumed} / {goal} kcal</Text>
      </View>
      <View style={styles.nutrients}>
        {(['protein', 'carbs', 'fat'] as const).map(key => (
          <View key={key} style={{ flex: 1, minWidth: 68, gap: 4 }}>
            <Text style={styles.label}>{t('today.' + key)}</Text>
            <Text style={styles.grams}>{Math.round(macros[key])}<Text style={styles.target}> / {goals[key]}g</Text></Text>
            <View style={styles.track}>
              <View style={{ height: 4, borderRadius: 2, backgroundColor: '#FFF', width: `${100 * ratio(macros[key], goals[key])}%` }} />
            </View>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 20, borderRadius: 22 },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 4 },
  label: { ...designTypography.label, color: '#FFF' },
  total: { fontSize: 56, fontWeight: '700', letterSpacing: -2, color: '#FFF' },
  unit: { fontSize: 22, fontWeight: '500', letterSpacing: 0 },
  ruler: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, marginVertical: 10 },
  nutrients: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderColor: '#FFFFFF40' },
  grams: { fontWeight: '600', fontSize: 18, color: '#FFF' },
  target: { fontSize: 12, fontWeight: '400', color: '#E4EBFF' },
  track: { height: 4, backgroundColor: '#FFFFFF44', marginTop: 4, borderRadius: 2 },
});
