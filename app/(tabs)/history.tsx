import { appIcons } from '@/src/icons/appIcons';
import { GameScene, GameTitle } from '@/src/components/GameKit';
import { designTypography, softShadow } from '@/src/theme/designSystem';
import { useLanguage } from '@/src/context/LanguageContext';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/src/components/EmptyState';
import { FoodRow } from '@/src/components/FoodRow';
import { Screen } from '@/src/components/Screen';
import { getDateKey } from '@/src/date';
import { useCalories } from '@/src/context/CalorieContext';
import { FoodEntry } from '@/src/types';
import { useAppTheme } from '@/src/theme/appTheme';

type GoalStatus = 'Under goal' | 'Goal reached' | 'Over goal';

type WeeklyDay = {
  date: string;
  label: string;
  totalCalories: number;
  status: GoalStatus;
};

type WeeklyStats = {
  averageCalories: number;
  days: WeeklyDay[];
  highestDay: WeeklyDay | null;
  trackedDaysCount: number;
  totalCalories: number;
};

function getStartOfWeek(date = new Date()) {
  const start = new Date(date);
  const day = start.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;

  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() + mondayOffset);

  return start;
}

function getGoalStatus(totalCalories: number, dailyGoal: number): GoalStatus {
  if (totalCalories > dailyGoal) {
    return 'Over goal';
  }

  if (totalCalories === dailyGoal) {
    return 'Goal reached';
  }

  return 'Under goal';
}

export default function HistoryScreen() {
  const theme = useAppTheme();
  const { t, language } = useLanguage();
  const dateLabel = useMemo(() => new Intl.DateTimeFormat(language, {
    weekday: 'short', month: 'short', day: 'numeric',
  }), [language]);
  const { dailyGoal, daySummaries, deleteFood, entries, isLoading } = useCalories();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const activeDate = selectedDate ?? daySummaries[0]?.date ?? null;

  const selectedDay = useMemo(
    () => daySummaries.find((summary) => summary.date === activeDate),
    [activeDate, daySummaries],
  );

  const weeklyStats = useMemo(() => {
    const totalsByDate = entries.reduce<Record<string, number>>((accumulator, entry) => {
      accumulator[entry.date] = (accumulator[entry.date] ?? 0) + entry.calories;
      return accumulator;
    }, {});
    const startOfWeek = getStartOfWeek();
    const days: WeeklyDay[] = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(startOfWeek);
      date.setDate(startOfWeek.getDate() + index);

      const dateKey = getDateKey(date);
      const totalCalories = totalsByDate[dateKey] ?? 0;

      return {
        date: dateKey,
        label: new Intl.DateTimeFormat(language, { weekday: 'short' }).format(date),
        totalCalories,
        status: getGoalStatus(totalCalories, dailyGoal),
      };
    });
    const trackedDays = days.filter((day) => day.totalCalories > 0);
    const totalCalories = days.reduce((total, day) => total + day.totalCalories, 0);
    const highestDay = trackedDays.reduce<WeeklyDay | null>(
      (highest, day) => (!highest || day.totalCalories > highest.totalCalories ? day : highest),
      null,
    );

    return {
      averageCalories: trackedDays.length > 0 ? Math.round(totalCalories / trackedDays.length) : 0,
      days,
      highestDay,
      trackedDaysCount: trackedDays.length,
      totalCalories,
    };
  }, [dailyGoal, entries, language]);

  function handleEdit(entry: FoodEntry) {
    router.push({ pathname: '/add', params: { entryId: entry.id } });
  }

  function handleDelete(entry: FoodEntry) {
    deleteFood(entry.id);
  }

  return (
    <Screen>
      <GameTitle tone="orange" icon={appIcons.historyActive}>{t('tabs.history')}</GameTitle>
      {isLoading ? (
        <View accessibilityLabel={t('common.loading')} accessible style={[styles.week, { backgroundColor: theme.card }]}>
          {[80, 160, 100].map(width => (
            <View key={width} style={{ width, height: 16, backgroundColor: theme.surfaceMuted, borderRadius: 8 }} />
          ))}
        </View>
      ) : (
        <>
          <WeeklyStatsSection stats={weeklyStats} />
          {!daySummaries.length ? (
            <EmptyState tone="orange" title={t('history.empty')} message={t('history.hint')}
              actionLabel={t('add.title')} onAction={() => router.push('/add')} />
          ) : (
            <>
              <Text style={[designTypography.sectionTitle, { color: theme.text }]}>{t('history.logged')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dates}>
                {daySummaries.map(summary => {
                  const selected = summary.date === activeDate;
                  const color = theme.text;
                  return (
                    <Pressable key={summary.date} accessibilityRole="button" accessibilityState={{ selected }}
                      onPress={() => setSelectedDate(summary.date)}
                      style={({ pressed }) => [styles.day, {
                        backgroundColor: selected ? theme.warningSoft : theme.card,
                        borderColor: selected ? theme.warning : theme.cardBorder,
                        opacity: pressed ? 0.8 : 1,
                      }]}>
                      <Text style={[designTypography.label, { color }]}>{dateLabel.format(new Date(summary.date + 'T12:00:00'))}</Text>
                      <Text style={[designTypography.caption, { color }]}>
                        {summary.totalCalories} kcal · {summary.entries.length}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              {selectedDay && (
                <View style={styles.entries}>
                  <View style={styles.split}>
                    <Text style={[designTypography.cardTitle, { color: theme.text }]}>
                      {dateLabel.format(new Date(selectedDay.date + 'T12:00:00'))}
                    </Text>
                    <Text style={[designTypography.cardTitle, { color: theme.isDark ? "#FFB45F" : "#A63E08" }]}>{selectedDay.totalCalories} kcal</Text>
                  </View>
                  {selectedDay.entries.map(entry => (
                    <FoodRow key={entry.id} entry={entry} onDelete={handleDelete}
                      onEdit={handleEdit} variant={theme.isDark ? 'dark' : 'light'} />
                  ))}
                </View>
              )}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const statusLabels = {
  'Goal reached': 'history.met',
  'Over goal': 'history.over',
  'Under goal': 'history.under',
} as const;

function WeeklyStatsSection({ stats }: { stats: WeeklyStats }) {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const peak = Math.max(1, ...stats.days.map(day => day.totalCalories));
  const [selected, setSelected] = useState<string>();
  const active = stats.days.find(day => day.date === selected);
  const caption = [designTypography.caption, { color: theme.mutedText }];

  return (
    <View style={[styles.week, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
      <View style={styles.landscape}>
        <GameScene world="ruins" />
        <View style={{ width: '66%', gap: 2 }}>
          <Text style={[designTypography.label, { color: '#FFE09C' }]}>{t('history.week')}</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={[designTypography.screenTitle, { color: 'white' }]}>{stats.averageCalories} kcal</Text>
          <Text style={[designTypography.caption, { color: '#FFE7DA' }]}>{t('history.average')}</Text>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.plot}>
        {stats.days.map(day => {
          const focused = day.date === (selected ?? getDateKey());
          return (
            <Pressable key={day.date} accessibilityRole="button" accessibilityState={{ selected: focused }}
              accessibilityLabel={day.label + ', ' + day.totalCalories + ' kcal'}
              onPress={() => setSelected(day.date)}
              style={({ pressed }) => [styles.column, { opacity: pressed ? 0.7 : 1 }]}>
              <View style={[styles.track, { backgroundColor: focused ? (theme.isDark ? "#593219" : "#FFE1B8") : (theme.isDark ? "#332922" : "#F8F1EA") }]}>
                <View style={{ backgroundColor: focused ? "#D55814" : theme.today.accentOrange, borderTopWidth: day.totalCalories > 0 ? 2 : 0, borderTopColor: "#FFCA70", borderRadius: 6,
                  opacity: focused ? 1 : 0.68, height: `${(day.totalCalories / peak) * 100}%` }} />
              </View>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[designTypography.caption, { color: focused ? (theme.isDark ? "#FFB45F" : "#A63E08") : theme.mutedText }]}>
                {day.label}
              </Text>
              <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.amount, { color: theme.text }]}>{day.totalCalories}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {active && (
        <Text accessibilityLiveRegion="polite" style={[designTypography.label, { color: theme.isDark ? "#FFB45F" : "#A63E08" }]}>
          {active.label} · {active.totalCalories} kcal{active.totalCalories > 0 ? ' · ' + t(statusLabels[active.status]) : ''}
        </Text>
      )}
      <View style={[styles.split, styles.summary, { borderColor: theme.cardBorder }]}>
        {[
          [t('history.total'), stats.totalCalories + ' kcal'],
          [t('history.logged'), stats.trackedDaysCount + ' / 7'],
          [t('history.highest'), stats.highestDay ? stats.highestDay.label + ' · ' + stats.highestDay.totalCalories : '—'],
        ].map(([label, value]) => (
          <View key={label}>
            <Text style={caption}>{label}</Text>
            <Text style={[designTypography.label, { color: theme.text }]}>{value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  week: { ...softShadow, borderRadius: 24, borderWidth: 1, gap: 16, padding: 16 },
  landscape: { margin: -16, marginBottom: 0, padding: 16, minHeight: 110, overflow: 'hidden', borderTopLeftRadius: 23, borderTopRightRadius: 23 },
  plot: { flexDirection: 'row', flexGrow: 1 },
  column: { minWidth: 35, flexGrow: 1, flexBasis: 35, alignItems: 'center', gap: 4 },
  track: { height: 76, width: 21, justifyContent: 'flex-end', borderRadius: 8 },
  amount: { fontWeight: '600', fontSize: 12, maxWidth: '100%', fontVariant: ['tabular-nums'] },
  summary: { borderTopWidth: 1, paddingTop: 12 },
  dates: { gap: 8 },
  day: { gap: 4, padding: 12, borderRadius: 16, borderWidth: 1 },
  entries: { gap: 12 },
  split: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
});
