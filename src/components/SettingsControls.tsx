import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { GameBadge, GameScene, raised } from './GameKit';
import { StarCoin } from './StarCoin';
import { useLanguage } from '@/src/context/LanguageContext';
import { getAppTheme, useAppTheme } from '@/src/theme/appTheme';
import type { TodayDashboardStyle } from '@/src/types';

export function ThemePicker({ value, onChange }: {
  value: TodayDashboardStyle;
  onChange: (value: TodayDashboardStyle) => void;
}) {
  const { t } = useLanguage();
  const theme = useAppTheme();
  return (
    <View style={{ gap: 14 }}>
      <Text style={[styles.title, { color: theme.text }]}>{t('settings.theme')}</Text>
      <Text style={{ color: theme.mutedText, fontSize: 15 }}>{t('settings.chooseVisualStyle')}</Text>
      {(['classic', 'premiumDark'] as const).map(mode => {
        const preview = getAppTheme(mode);
        const selected = value === mode;
        const label = t('settings.' + mode);
        return (
          <Pressable key={mode} accessibilityRole="radio" accessibilityLabel={label}
            aria-checked={selected} accessibilityState={{ checked: selected }} onPress={() => onChange(mode)}
            style={({ pressed }) => [styles.choice, {
              borderColor: selected ? (theme.isDark ? '#B492FF' : '#7447D4') : theme.cardBorder,
              backgroundColor: preview.card, opacity: pressed ? .85 : 1,
            }]}>
            <View style={styles.scene}>
              <GameScene world={preview.isDark ? 'keep' : 'lake'} />
              <Ionicons name={preview.isDark ? 'moon' : 'sunny'} size={24} color="#FFDF83" />
              <View style={styles.mockLine} />
              <View style={[styles.mockLine, { width: '23%', opacity: .55 }]} />
            </View>
            <View style={styles.bars}>
              {['#4886FE','#22BF93','#FFA83D'].map((color, index) => (
                <View key={color} style={[styles.track, { backgroundColor: preview.surfaceMuted }]}>
                  <View style={{ height: 7, borderRadius: 6, width: index === 0 ? '72%' : index === 1 ? '55%' : '85%', backgroundColor: color }} />
                </View>
              ))}
            </View>
            <View style={[styles.line, { paddingHorizontal: 16, paddingBottom: 14 }]}>
              <Text style={[styles.title, { color: preview.text }]}>{label}</Text>
              <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={26}
                color={selected ? (preview.isDark ? '#BD9CFF' : '#7340CF') : preview.mutedText} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

type GoalProps = {
  kind: 'calories' | 'water';
  value: string;
  onChange: (value: string) => void;
  error: string | null;
  onSave: () => void;
  busy?: boolean;
  unlockCost?: number;
};

export function GoalControl({ kind, value, onChange, error, onSave, busy, unlockCost }: GoalProps) {
  const { t } = useLanguage();
  const theme = useAppTheme();
  const water = kind === 'water';
  const locked = unlockCost !== undefined;
  const title = t(water ? 'settings.waterIntake' : 'settings.dailyCalories');
  const fill = water ? '#225FD0' : '#B9440B';
  const ink = theme.isDark ? (water ? '#98C9FF' : '#FFC17B') : fill;
  const tint = water ? (theme.isDark ? '#142E4C' : '#EDF5FF') : (theme.isDark ? '#41281B' : '#FFF2E3');
  const step = water ? 1 : 50;
  const min = water ? 1 : 500;
  const max = water ? 20 : 10000;
  const disabled = busy || (!locked && !!error);
  function adjust(direction: -1 | 1) {
    const current = Math.round(Number(value));
    const next = Math.min(max, Math.max(min, current + direction * step));
    const blocked = !Number.isFinite(next) || next === current;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={title + (direction > 0 ? ' +' : ' −') + step}
        disabled={blocked} onPress={() => onChange(String(next))}
        style={({ pressed }) => [styles.adjust, { backgroundColor: theme.card, opacity: blocked ? .35 : pressed ? .65 : 1 }]}>
        <Ionicons name={direction === 1 ? 'add' : 'remove'} size={23} color={ink} />
      </Pressable>
    );
  }
  return (
    <View style={[styles.goal, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
      <View style={styles.line}>
        <GameBadge icon={water ? 'water' : 'flame'} tone={water ? 'blue' : 'orange'} size={38} />
        <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
        {locked && <Ionicons name="lock-closed" size={19} color={ink} />}
      </View>
      {locked ? (
        <Text style={[styles.copy, { color: theme.mutedText }]}>{t('water.quest')}</Text>
      ) : (
        <>
          <View style={[styles.counter, { backgroundColor: tint }]}>
            {adjust(-1)}
            <View style={{ flex: 1 }}>
              <TextInput accessibilityLabel={title} keyboardType="number-pad" inputMode="numeric"
                selectTextOnFocus value={value} onChangeText={onChange}
                style={[styles.number, { color: theme.text }]} />
              <Text style={[styles.unit, { color: ink }]}>{water ? t('water.glasses') : 'kcal'}</Text>
            </View>
            {adjust(1)}
          </View>
          {!!error && <Text accessibilityLiveRegion="polite" style={{ color: theme.warning }}>{error}</Text>}
          {water && !error && <Text style={[styles.unit, { color: ink }]}>{Math.round(Number(value))} × 250 ml = {Math.round(Number(value)) * 250} ml</Text>}
        </>
      )}
      <Pressable accessibilityRole="button" disabled={disabled} onPress={onSave}
        style={({ pressed }) => [styles.action, { backgroundColor: fill, opacity: disabled ? .55 : pressed ? .78 : 1 }]}>
        {locked ? <StarCoin size={23} /> : <Ionicons name="checkmark" size={20} color="white" />}
        <Text style={styles.label}>
          {locked ? (busy ? t('settings.unlocking') : t('settings.unlockWithTokens', { count: unlockCost }))
            : t(busy ? 'common.saving' : water ? 'settings.saveWaterGoal' : 'settings.saveGoal')}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  choice: { borderWidth: 2, borderBottomWidth: 4, borderRadius: 22, overflow: 'hidden' },
  scene: { minHeight: 108, padding: 18, gap: 10, justifyContent: 'center', overflow: 'hidden' },
  mockLine: { width: '34%', height: 8, borderRadius: 5, backgroundColor: '#FFF' },
  bars: { flexDirection: 'row', padding: 16, gap: 12 },
  track: { flex: 1, borderRadius: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 20, fontWeight: '900', flexGrow: 1, flexShrink: 1 },
  goal: { borderWidth: 1, borderBottomWidth: 3, borderRadius: 22, padding: 16, gap: 14 },
  copy: { fontSize: 15, lineHeight: 21 },
  counter: { padding: 10, borderRadius: 17, flexDirection: 'row', alignItems: 'center' },
  adjust: { ...raised, borderBottomWidth: 2, borderRadius: 15, width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  number: { fontSize: 28, padding: 0, minHeight: 44, fontWeight: '900', textAlign: 'center', fontVariant: ['tabular-nums'] },
  unit: { textAlign: 'center', fontSize: 14, fontWeight: '700' },
  action: { ...raised, minHeight: 54, padding: 12, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  label: { color: 'white', fontSize: 16, fontWeight: '900', flexShrink: 1, textAlign: 'center' },
});
