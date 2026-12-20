import { appIcons } from '@/src/icons/appIcons';
import { TokenPill } from "@/src/components/AppPrimitives";
import { AppIllustration } from '@/src/components/AppIllustration';
import { designTypography } from '@/src/theme/designSystem';
import { useReducedMotion } from 'react-native-reanimated';
import { EmptyState } from '@/src/components/EmptyState';
import { router } from "expo-router";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ComponentProps, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  LayoutAnimation,
  NativeScrollEvent,
  NativeSyntheticEvent,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  UIManager,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path, G, Defs, LinearGradient as SvgLinearGradient, Rect, Stop } from "react-native-svg";

import { FoodActionSheet } from "@/src/components/FoodActionSheet";
import { FoodRow } from "@/src/components/FoodRow";
import { useCalories } from "@/src/context/CalorieContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { getDateKey } from "@/src/date";
import { LoggingStreak } from "@/src/services/streakService";
import { loadWaterLog, saveWaterLog } from "@/src/storage";
import { useAppTheme } from "@/src/theme/appTheme";
import { headerPillColors } from "@/src/theme/designSystem";
import { FoodEntry, WaterLogEntry } from "@/src/types";
import {
  getDailyMacroInsight,
  type DailyMacroInsight,
  type MacroInsightKind,
} from "@/src/utils/dailyMacroInsight";


const STREAK_BANNER_DISMISSED_DATE_KEY = "streakBanner.dismissedDate";

if (Platform.OS === "android") {
  UIManager.setLayoutAnimationEnabledExperimental?.(true);
}

type MacroTotals = {
  protein: number;
  carbs: number;
  fat: number;
};

type WaterStats = {
  glasses: number;
  goalMl: number;
  progress: number;
  progressPercent: number;
  totalMl: number;
};

type QuickActionIconName = ComponentProps<typeof Ionicons>["name"];
type TodayMetricIconName = ComponentProps<typeof Ionicons>["name"];
type TodayAccentTone = "blue" | "green" | "orange" | "rose";

function nativeShadowColor(shadowColor: string) {
  return Platform.OS === "web" ? null : { shadowColor };
}

function platformShadow(
  boxShadow: string,
  nativeShadow: {
    elevation?: number;
    shadowColor?: string;
    shadowOffset: { width: number; height: number };
    shadowOpacity: number;
    shadowRadius: number;
  },
) {
  return Platform.OS === "web" ? ({ boxShadow } as any) : nativeShadow;
}

export default function HomeScreen() {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360 || fontScale > 1.15;
  const pagerRef = useRef<ScrollView>(null);
  const {
    addFood,
    dailyGoal,
    deleteFood,
    getEntriesForDate,
    getTotalForDate,
    isLoading,
    loggingStreak,
    macroGoals,
    waterGoalGlasses,
    waterIntakeUnlocked,
  } = useCalories();
  const today = getDateKey();
  const entries = getEntriesForDate(today);
  const totalCalories = getTotalForDate(today);
  const remainingCalories = dailyGoal - totalCalories;
  const macros = useMemo(() => getMacroTotals(entries), [entries]);
  const macroInsight = useMemo(
    () => getDailyMacroInsight(macros, macroGoals),
    [macroGoals, macros],
  );

  const [pageIndex, setPageIndex] = useState(0);
  const [actionEntry, setActionEntry] = useState<FoodEntry | null>(null);
  const [deletedEntry, setDeletedEntry] = useState<FoodEntry | null>(null);
  const [showUndoSnackbar, setShowUndoSnackbar] = useState(false);
  const [streakBannerVisible, setStreakBannerVisible] = useState(false);
  const [dismissedMacroInsightDate, setDismissedMacroInsightDate] = useState<string | null>(null);
  const [waterEntries, setWaterEntries] = useState<WaterLogEntry[]>([]);
  const undoTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const waterStats = useMemo(
    () => getWaterStats(waterEntries, waterGoalGlasses),
    [waterEntries, waterGoalGlasses],
  );
  const shouldShowMacroInsight =
    entries.length > 0 && dismissedMacroInsightDate !== today;

  useEffect(() => {
    let isMounted = true;

    AsyncStorage.getItem(STREAK_BANNER_DISMISSED_DATE_KEY)
      .then((dismissedDate) => {
        if (isMounted) {
          setStreakBannerVisible(dismissedDate !== today);
        }
      })
      .catch((error) => {
        console.warn("Failed to load streak banner dismissal state.", error);

        if (isMounted) {
          setStreakBannerVisible(true);
        }
      });

    loadWaterLog(today).then((log) => {
      if (isMounted) {
        setWaterEntries(log.entries);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [today]);

  async function dismissStreakBanner() {
    setStreakBannerVisible(false);

    try {
      await AsyncStorage.setItem(STREAK_BANNER_DISMISSED_DATE_KEY, today);
    } catch (error) {
      console.warn("Failed to save streak banner dismissal state.", error);
    }
  }

  useEffect(
    () => () => {
      if (undoTimeoutRef.current) {
        clearTimeout(undoTimeoutRef.current);
      }
    },
    [],
  );

  function handleEdit(entry: FoodEntry) {
    router.push({ pathname: "/add", params: { entryId: entry.id } });
  }

  function handleDelete(entry: FoodEntry) {
    deleteFood(entry.id);
  }

  function configureFoodLayoutAnimation() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
  }

  function entryToFoodInput(entry: FoodEntry) {
    return {
      name: entry.name,
      foodKey: entry.foodKey,
      source: entry.source,
      calories: entry.calories,
      quantity: entry.quantity,
      quantityValue: entry.quantityValue,
      unit: entry.unit,
      protein: entry.protein,
      carbs: entry.carbs,
      fat: entry.fat,
      baseQuantity: entry.baseQuantity,
      baseCalories: entry.baseCalories,
      baseProtein: entry.baseProtein,
      baseCarbs: entry.baseCarbs,
      baseFat: entry.baseFat,
      mealLabel: entry.mealLabel,
    };
  }

  async function handleActionDelete(entry: FoodEntry) {
    setActionEntry(null);
    configureFoodLayoutAnimation();
    await deleteFood(entry.id);
    setDeletedEntry(entry);
    setShowUndoSnackbar(true);

    if (undoTimeoutRef.current) {
      clearTimeout(undoTimeoutRef.current);
    }

    undoTimeoutRef.current = setTimeout(() => {
      setShowUndoSnackbar(false);
      setDeletedEntry(null);
    }, 4500);
  }

  async function handleUndoDelete() {
    if (!deletedEntry) {
      return;
    }

    if (undoTimeoutRef.current) {
      clearTimeout(undoTimeoutRef.current);
    }

    configureFoodLayoutAnimation();
    await addFood(entryToFoodInput(deletedEntry));
    setDeletedEntry(null);
    setShowUndoSnackbar(false);
  }

  async function handleDuplicate(entry: FoodEntry) {
    setActionEntry(null);
    configureFoodLayoutAnimation();
    await addFood(entryToFoodInput(entry));
  }

  async function persistWaterEntries(nextEntries: WaterLogEntry[]) {
    setWaterEntries(nextEntries);
    await saveWaterLog({ date: today, entries: nextEntries });
  }

  async function addWater(amountMl: number) {
    const now = new Date();
    const nextEntry: WaterLogEntry = {
      id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
      amountMl,
      createdAt: now.toISOString(),
    };

    await persistWaterEntries([nextEntry, ...waterEntries]);
  }

  async function undoLastWater() {
    if (waterEntries.length === 0) {
      return;
    }

    await persistWaterEntries(waterEntries.slice(1));
  }

  const reducePageMotion = useReducedMotion();

  function showPage(index: 0 | 1) {
    pagerRef.current?.scrollTo({ animated: !reducePageMotion, x: index * width, y: 0 });
    setPageIndex(index);
  }

  function handlePagerScroll(
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) {
    setPageIndex(event.nativeEvent.contentOffset.x >= width / 2 ? 1 : 0);
  }

  return (
    <SafeAreaView
      style={[
        darkStyles.safeArea,
        { backgroundColor: theme.today.background },
      ]}
      edges={["top"]}
    >
      <View style={[darkStyles.header, { flexWrap: "wrap" }]}>
        <Text style={[darkStyles.headerLabel, { color: theme.text }]}>
          {t("today.title")}
        </Text>
        <View style={darkStyles.headerRight}>
          {!isLoading && !streakBannerVisible ? (
            <CompactStreakPill
              onPress={() => setStreakBannerVisible(true)}
              streak={loggingStreak}
            />
          ) : null}
          <TokenPill />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(pageIndex === 0 ? "today.waterIntake" : "common.back")}
            onPress={() => showPage(pageIndex === 0 ? 1 : 0)}
            style={({ pressed }) => [
              darkStyles.waterShortcut,
              { backgroundColor: theme.today.blueTrack },
              pressed && darkStyles.quickPressed,
            ]}
          >
            <Ionicons
              name={pageIndex === 0 ? appIcons.hydration : appIcons.arrowBack}
              color={theme.today.accentBlue}
              size={22}
            />
          </Pressable>
        </View>
      </View>
      {isLoading ? (
        <View style={darkStyles.headerStatsRow}>
          <StreakBannerSkeleton />
        </View>
      ) : streakBannerVisible || shouldShowMacroInsight ? (
        <View style={darkStyles.headerStatsRow}>
          {streakBannerVisible ? (
            <LoggingStreakBanner onDismiss={dismissStreakBanner} streak={loggingStreak} />
          ) : null}
          {shouldShowMacroInsight ? (
            <TodayInsightCard
              insight={macroInsight}
              onDismiss={() => setDismissedMacroInsightDate(today)}
            />
          ) : null}
        </View>
      ) : null}

      <View style={darkStyles.pagerArea}>
        <ScrollView
          horizontal
          pagingEnabled
          ref={pagerRef}
          showsHorizontalScrollIndicator={false}
          onScroll={handlePagerScroll}
          scrollEventThrottle={64}
          onMomentumScrollEnd={handlePagerScroll}
          style={darkStyles.pager}
        >
          <ScrollView
            contentContainerStyle={[darkStyles.content, { width }]}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            style={darkStyles.pageScrollView}
          >
          <View
            style={[
              darkStyles.mainCard,
              {
                backgroundColor: theme.today.cardBase,
                borderColor: theme.today.foodCardBorder,
              },
              nativeShadowColor(theme.shadow),
            ]}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/daily-nutrition-detail", params: { date: today } })}
              style={({ pressed }) => [
                darkStyles.calorieDetailButton,
                pressed && darkStyles.quickPressed,
              ]}
            >
              <View style={darkStyles.summit}>
                <SummitScene progress={goalFraction(totalCalories, dailyGoal)} />
                <View style={darkStyles.summitTitle}>
                  <Ionicons name={appIcons.streakActive} size={17} color="#FFD572" />
                  <Text style={darkStyles.summitLabel}>{t("scanMeal.calories")}</Text>
                  <Ionicons name={appIcons.chevronForward} size={14} color="#CFFAF3" />
                </View>
                <Text adjustsFontSizeToFit numberOfLines={1} style={[darkStyles.score, compact && { fontSize: 32 }]}>
                  {totalCalories}<Text style={darkStyles.target}> / {dailyGoal}</Text>
                </Text>
                <Text style={[darkStyles.balance, remainingCalories < 0 && { color: "#FFD099" }]}>
                  {remainingCalories >= 0
                    ? t("today.caloriesRemaining", { count: remainingCalories })
                    : t("today.caloriesOver", { count: Math.abs(remainingCalories) })}
                </Text>
                <View style={darkStyles.meterRow}>
                  <View style={{ flex: 1 }}>
                    <ProgressMeter id="energy" value={totalCalories} goal={dailyGoal}
                      colors={["#FFAB38", "#FFE986"]} track="#082D36" height={13} />
                  </View>
                  <Text style={darkStyles.percent}>{dailyGoal > 0 ? Math.round(100 * totalCalories / dailyGoal) : 0}%</Text>
                </View>
              </View>
              <View style={darkStyles.macroPanel}>
                <MacroProgressBar
                  color={theme.today.accentBlue}
                  gradientColors={["#2F6BFF", "#6FA8FF"]}
                  goal={macroGoals.protein}
                  icon={appIcons.protein}
                  label={t("today.protein")}
                  trackColor={theme.today.blueTrack}
                  value={macros.protein}
                />
                <MacroProgressBar
                  color={theme.today.accentGreen}
                  gradientColors={["#1FBF75", "#7DDFC0"]}
                  goal={macroGoals.carbs}
                  icon={appIcons.leaf}
                  label={t("today.carbs")}
                  trackColor={theme.today.greenDecoration}
                  value={macros.carbs}
                />
                <MacroProgressBar
                  color={theme.today.accentOrange}
                  gradientColors={["#F2A531", "#F7D58B"]}
                  goal={macroGoals.fat}
                  icon={appIcons.water}
                  label={t("today.fat")}
                  trackColor={theme.today.macroFatBg}
                  value={macros.fat}
                />
              </View>
            </Pressable>
            <WaterPreview
              isUnlocked={waterIntakeUnlocked}
              onOpen={() => showPage(1)}
              stats={waterStats}
            />
          </View>

          <View style={darkStyles.quickCard}>
            <Text style={[darkStyles.cardTitle, { color: theme.text }]}>
              {t("today.quickAdd")}
            </Text>
            <View style={darkStyles.quickGrid}>
              <QuickAction
                icon={appIcons.scan}
                label={t("today.scanFood")}
                subtitle={t("today.fastBarcode")}
                tone="blue"
                onPress={() =>
                  router.push({ pathname: "/add", params: { mode: "scan" } })
                }
              />
              <QuickAction
                icon={appIcons.recent}
                label={t("today.recent")}
                subtitle={t("today.logAgain")}
                tone="green"
                onPress={() =>
                  router.push({ pathname: "/add", params: { mode: "find" } })
                }
              />
              <QuickAction
                icon={appIcons.favorites}
                label={t("today.favorites")}
                subtitle={t("today.savedMeals")}
                tone="rose"
                onPress={() =>
                  router.push({ pathname: "/add", params: { mode: "find" } })
                }
              />
              <QuickAction
                icon={appIcons.meal}
                label={t("today.prepareMeal")}
                subtitle={t("today.planAhead")}
                tone="orange"
                onPress={() =>
                  router.push({ pathname: "/add", params: { mode: "meal" } })
                }
              />
            </View>
          </View>

          <View style={darkStyles.foodsHeader}>
            <Text style={[darkStyles.cardTitle, { color: theme.text }]}>
              {t("today.foodsToday")}
            </Text>
            <Text
              style={[
                darkStyles.foodCount,
                { backgroundColor: theme.chipBackground, color: theme.primary },
              ]}
            >
              {entries.length}
            </Text>
          </View>

          {isLoading ? (
            <EmptyState
              title={t("today.loadingFoods")}
              message={t("today.savedEntriesAppear")}
            />
          ) : entries.length === 0 ? (
            <EmptyState
              actionLabel={t("add.title")}
              onAction={() => router.push("/add")}
              title={t("today.noFoodsYet")}
              message={t("today.addFirstFood")}
            />
          ) : (
            entries.map((entry) => (
              <FoodRow
                deleteMode="actions"
                key={entry.id}
                entry={entry}
                onEdit={handleEdit}
                onOpenActions={setActionEntry}
                variant={theme.isDark ? "dark" : "light"}
              />
            ))
          )}
          </ScrollView>

          <ScrollView
            contentContainerStyle={[darkStyles.content, { width }]}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            style={darkStyles.pageScrollView}
          >
            <WaterTracker
              entries={waterEntries}
              goal={waterGoalGlasses}
              isUnlocked={waterIntakeUnlocked}
              onAddWater={addWater}
              onUndoLastWater={undoLastWater}
              stats={waterStats}
            />
          </ScrollView>
        </ScrollView>

        <View
          style={darkStyles.pageDots}
        >
          <View
            style={[
              darkStyles.pageDot,
              {
                backgroundColor:
                  pageIndex === 0 ? theme.primary : theme.chipBackground,
              },
            ]}
          />
          <View
            style={[
              darkStyles.pageDot,
              {
                backgroundColor:
                  pageIndex === 1 ? theme.primary : theme.chipBackground,
              },
            ]}
          />
        </View>
      </View>

      <FoodActionSheet
        entry={actionEntry}
        onCancel={() => setActionEntry(null)}
        onDelete={handleActionDelete}
        onDuplicate={handleDuplicate}
        onEdit={(entry) => {
          setActionEntry(null);
          handleEdit(entry);
        }}
        visible={Boolean(actionEntry)}
      />

      {showUndoSnackbar ? (
        <View
          style={[
            darkStyles.undoSnackbar,
            { backgroundColor: theme.card, borderColor: theme.cardBorder },
          ]}
        >
          <Text style={[darkStyles.undoSnackbarText, { color: theme.text }]}>
            {t("toast.foodDeleted")}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={handleUndoDelete}
            style={({ pressed }) => [darkStyles.undoSnackbarButton, pressed && darkStyles.quickPressed]}
          >
            <Text style={[darkStyles.undoSnackbarButtonText, { color: theme.primary }]}>{t("water.undo")}</Text>
          </Pressable>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function LoggingStreakBanner({
  onDismiss,
  streak,
}: {
  onDismiss: () => void;
  streak: LoggingStreak;
}) {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const pulse = useRef(new Animated.Value(1)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const previousKey = useRef(`${streak.currentStreak}-${streak.isActiveToday}-${streak.lastLoggedDate ?? ""}`);
  const dayLabel = t(streak.currentStreak === 1 ? "today.day" : "today.days");
  const bestDayLabel = t(streak.longestStreak === 1 ? "today.day" : "today.days");
  const statusTitle =
    streak.currentStreak > 0
      ? t("today.streak", { count: streak.currentStreak, unit: dayLabel })
      : t("today.startStreak");
  const subtitle = t("today.best", { count: streak.longestStreak, unit: bestDayLabel });
  const badgeText = streak.isActiveToday ? t("today.active") : streak.currentStreak > 0 ? t("today.atRisk") : t("today.start");
  const badgeColor = streak.isActiveToday ? theme.success : streak.isAtRiskToday ? theme.warning : theme.mutedText;
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) =>
        Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderMove: (_event, gesture) => {
        translateX.setValue(gesture.dx);
        opacity.setValue(Math.max(0.35, 1 - Math.abs(gesture.dx) / 180));
      },
      onPanResponderRelease: (_event, gesture) => {
        const shouldDismiss = Math.abs(gesture.dx) > 90 || Math.abs(gesture.vx) > 0.8;

        if (shouldDismiss) {
          Animated.parallel([
            Animated.timing(translateX, {
              duration: 180,
              toValue: gesture.dx >= 0 ? 420 : -420,
              useNativeDriver: true,
            }),
            Animated.timing(opacity, {
              duration: 180,
              toValue: 0,
              useNativeDriver: true,
            }),
          ]).start(onDismiss);
          return;
        }

        Animated.parallel([
          Animated.spring(translateX, {
            friction: 7,
            tension: 120,
            toValue: 0,
            useNativeDriver: true,
          }),
          Animated.spring(opacity, {
            friction: 7,
            tension: 120,
            toValue: 1,
            useNativeDriver: true,
          }),
        ]).start();
      },
    }),
  ).current;

  useEffect(() => {
    const nextKey = `${streak.currentStreak}-${streak.isActiveToday}-${streak.lastLoggedDate ?? ""}`;

    if (previousKey.current === nextKey) {
      return;
    }

    previousKey.current = nextKey;
    Animated.sequence([
      Animated.spring(pulse, {
        friction: 5,
        tension: 160,
        toValue: 1.06,
        useNativeDriver: true,
      }),
      Animated.spring(pulse, {
        friction: 7,
        tension: 140,
        toValue: 1,
        useNativeDriver: true,
      }),
    ]).start();
  }, [pulse, streak.currentStreak, streak.isActiveToday, streak.lastLoggedDate]);

  function dismissWithAnimation() {
    Animated.parallel([
      Animated.timing(translateX, {
        duration: 180,
        toValue: 420,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        duration: 180,
        toValue: 0,
        useNativeDriver: true,
      }),
    ]).start(onDismiss);
  }

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        darkStyles.streakCard,
        {
          backgroundColor: "transparent",
          borderColor: theme.today.cardOrangeBorder,
          opacity,
          transform: [{ translateX }, { scale: pulse }],
        },
        nativeShadowColor(theme.shadow),
      ]}
    >
      <View
        style={[
          darkStyles.streakIcon,
          { backgroundColor: theme.isDark ? "#2D1B12" : "#FFF0DA" },
        ]}
      >
        <Ionicons name={appIcons.streakActive} color={headerPillColors.streakIcon} size={22} />
      </View>
      <View style={darkStyles.streakContent}>
        <Text style={[darkStyles.streakTitle, { color: theme.text }]}>
          {statusTitle}
        </Text>
        <Text style={[darkStyles.streakSubtitle, { color: theme.mutedText }]}>
          {subtitle}
        </Text>
      </View>
      <View style={darkStyles.streakActionRow}>
        <View
          style={[
            darkStyles.streakBadge,
            {
              backgroundColor: theme.isDark ? `${badgeColor}24` : `${badgeColor}18`,
              borderColor: `${badgeColor}55`,
            },
          ]}
        >
          <Text style={[darkStyles.streakBadgeText, { color: badgeColor }]}>
            {badgeText}
          </Text>
        </View>
        <Pressable
          accessibilityLabel="Dismiss streak banner"
          accessibilityRole="button"
          hitSlop={8}
          onPress={dismissWithAnimation}
          style={({ pressed }) => [
            darkStyles.streakDismissButton,
            pressed && darkStyles.quickPressed,
          ]}
        >
          <Text style={[darkStyles.streakDismissText, { color: theme.mutedText }]}>×</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

function StreakBannerSkeleton() {
  const theme = useAppTheme();
  const reducedMotion = useReducedMotion();
  const shimmer = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    if (reducedMotion) return;
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          duration: 850,
          toValue: 1,
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          duration: 850,
          toValue: 0.55,
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [shimmer, reducedMotion]);

  return (
    <Animated.View
      style={[
        darkStyles.streakSkeletonCard,
        {
          backgroundColor: theme.card,
          borderColor: theme.cardBorder,
          opacity: shimmer,
        },
        nativeShadowColor(theme.shadow),
      ]}
    >
      <View style={[darkStyles.streakSkeletonIcon, { backgroundColor: theme.chipBackground }]} />
      <View style={darkStyles.streakSkeletonTextGroup}>
        <View style={[darkStyles.streakSkeletonLine, { backgroundColor: theme.chipBackground, width: "62%" }]} />
        <View style={[darkStyles.streakSkeletonLineSmall, { backgroundColor: theme.chipBackground, width: "42%" }]} />
      </View>
      <View style={darkStyles.streakSkeletonActions}>
        <View style={[darkStyles.streakSkeletonPill, { backgroundColor: theme.chipBackground }]} />
        <View style={[darkStyles.streakSkeletonClose, { backgroundColor: theme.chipBackground }]} />
      </View>
    </Animated.View>
  );
}

function CompactStreakPill({
  onPress,
  streak,
}: {
  onPress: () => void;
  streak: LoggingStreak;
}) {
  const theme = useAppTheme();
  const shouldHide = streak.currentStreak === 0 && !streak.isAtRiskToday && !streak.isActiveToday;

  if (shouldHide) {
    return null;
  }

  return (
    <Pressable
      accessibilityLabel="Show streak details"
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        darkStyles.compactStreakPill,
        {
          backgroundColor: headerPillColors.streakBg,
          borderColor: headerPillColors.streakBorder,
        },
        pressed && darkStyles.quickPressed,
      ]}
    >
      <MaterialCommunityIcons color={headerPillColors.streakIcon} name="fire" size={18} />
      <Text style={[darkStyles.compactStreakText, { color: headerPillColors.streakText }]}>
        {streak.currentStreak}
      </Text>
    </Pressable>
  );
}

// The ridge and flag stay anchored to the right as the card changes width.
function SummitScene({ progress }: { progress: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 360 160" preserveAspectRatio="none">
        <Defs>
          <SvgLinearGradient id="sky" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor="#124C64" />
            <Stop offset="0.55" stopColor="#56C6BA" />
            <Stop offset="1" stopColor="#FFE394" />
          </SvgLinearGradient>
          <SvgLinearGradient id="mist" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0" stopColor="#092E38" />
            <Stop offset="0.46" stopColor="#0B4149" stopOpacity={0.97} />
            <Stop offset="0.77" stopColor="#124950" stopOpacity={0} />
          </SvgLinearGradient>
        </Defs>
        <Rect width="360" height="160" fill="url(#sky)" />
        <Circle cx={292} cy={70} r={62} fill="#FFF5AE" opacity={0.08} />
        <Circle cx={292} cy={70} r={49} fill="#FFF5AE" opacity={0.16} />
        <Circle cx={292} cy={70} r={38} fill="#FFDD86" />
        <Path d="M165 58h55l8-6h14l5 6h26l-28 3h-73z M308 47h18l6-5h15l5 5h8v3h-62z" fill="#FFF9DA" opacity={0.55} />
        <Path d="M105 112L204 60L223 75 249 46 276 87 337 58 360 74V160H105Z" fill="#388C91" />
        <Path d="M243 53L249 46 260 63 250 57 248 61Z M322 65L337 58 350 67 338 64 333 68Z" fill="#C3F4DC" />
        <Path d="M175 126L244 83 257 79 291 38 319 77 331 80 360 110V160H175Z" fill="#146075" />
        <Path d="M291 38L282 74 265 100 310 80 297 102 360 119 320 76Z" fill="#0A4159" />
        <Path d="M259 77L291 38 319 77 302 66 297 68 289 56 282 73 279 65Z" fill="#FFF8D8" />
        <Path d="M291 38L319 77 302 66 297 68 289 56Z" fill="#AEDAD7" />
        <Path d="M290 40V12" stroke="#17394A" strokeWidth="2.5" />
        <Path d="M291 13Q299 10 306 14T322 14L314 20 320 26Q311 28 305 24T291 24Z" fill="#FF693D" />
        <Path d="M291 13Q299 10 306 14T322 14L315 18Q307 18 301 16L291 18Z" fill="#FFAB52" />
        <Circle cx={290} cy={12} r={2} fill="#FFDE7E" />
        <Path d="M0 130L158 78 216 95 251 112 306 100 360 76V160H0Z" fill="#147369" />
        <Path d="M0 140L190 96 253 117 297 108 360 91V160H0Z" fill="#083D42" />
        {[217,232,243,306,319,331,344,357].map((x,i) => (
          <G key={x} transform={`translate(${x} ${x < 260 ? 111 : 112 - (x-306)*0.37}) scale(${0.55 + (i%3)*0.25})`}>
            <Path d="M0 -34L-7 -20H-4L-10 -10H-6L-13 2H13L6 -10H10L4 -20H7Z" fill="#083D42" />
          </G>
        ))}
        <Rect width="360" height="160" fill="url(#mist)" />
        <Path d="M220 111L254 95 246 87 278 75 274 66 291 41"
          fill="none" stroke="#FFEDBC" strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" />
        {[[220,111], [254,95], [278,75], [291,41]].map(([x,y], i) => (
          <G key={x} transform={`translate(${x} ${y})`}>
            <Circle r={7} fill="#15394A" stroke={progress >= (i+1)/4 ? "#FFCF4C" : "#A0C8CB"} strokeWidth={1.5} />
            <Path d="M0 -5L1.5 -1.6 5 -1.5 2 1 3 4.5 0 2.5 -3 4.5 -2 1 -5 -1.5 -1.5 -1.6Z"
              fill={progress >= (i+1)/4 ? "#FFE175" : "#83A3AC"} />
          </G>
        ))}
        <Path d="M216 20l1.5 4.5L222 26l-4.5 1.5L216 32l-1.5-4.5L210 26l4.5-1.5Z M338 12l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" fill="#FFF4AF" />
      </Svg>
    </View>
  );
}

function goalFraction(value: number, goal: number) {
  return goal > 0 ? Math.max(0, Math.min(value / goal, 1)) : 0;
}

// Keep the fill independent of animation frames and SVG viewport sizing on Android.
function ProgressMeter({ id, value, goal, colors, track, height = 10 }: {
  id: string; value: number; goal: number; colors: readonly [string, string]; track: string; height?: number;
}) {
  const fraction = goalFraction(value, goal);
  return (
    <View testID={id} style={{ height, backgroundColor: track, borderRadius: height, overflow: "hidden" }}>
      <View testID={`${id}-fill`} style={{
        height, width: `${fraction * 100}%`, backgroundColor: colors[0],
        borderRadius: height, overflow: "hidden",
      }}>
        <View style={{ height: "50%", backgroundColor: colors[1] }} />
        <View style={{ position: "absolute", top: 1, left: 3, right: 3, height: 1, backgroundColor: "#FFFFFF80" }} />
      </View>
      {Array.from({ length: 9 }, (_, i) => (
        <View key={i} style={{ position: "absolute", top: 0, left: `${(i+1)*10}%`, width: 1.5, height, backgroundColor: track, opacity: 0.7 }} />
      ))}
    </View>
  );
}

function MacroProgressBar({
  color,
  gradientColors,
  goal,
  icon,
  label,
  trackColor,
  value,
}: {
  color: string;
  gradientColors: readonly [string, string];
  goal: number;
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  trackColor: string;
  value: number;
}) {
  const theme = useAppTheme();
  return (
    <View style={darkStyles.macroRow}>
      <View style={[darkStyles.macroIconBubble, { backgroundColor: trackColor }]}>
        <Ionicons color={color} name={icon} size={18} />
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        <View style={darkStyles.macroHeader}>
          <Text style={[darkStyles.macroLabel, { color: theme.text }]}>{label}</Text>
          <Text style={[darkStyles.macroValue, { color: theme.mutedText }]}>
            <Text style={{ color: theme.text, fontWeight: "800" }}>{round(value)}</Text> / {goal} g
          </Text>
        </View>
        <ProgressMeter id={`meter-${icon}`} colors={gradientColors} goal={goal} value={value}
          track={theme.isDark ? "#30423C" : "#E9EDF0"} />
      </View>
      <Text style={[darkStyles.macroPercent, { color: theme.text }]}>
        {goal > 0 ? Math.round(100 * value / goal) : 0}%
      </Text>
    </View>
  );
}

function getTodayAccentPalette(theme: ReturnType<typeof useAppTheme>, tone: TodayAccentTone) {
  const colors = theme.today;
  const palettes = {
    blue: {
      border: colors.cardBlueBorder,
      card: colors.cardBlueBg,
      icon: colors.accentBlue,
      iconBg: colors.cardBlueIconBg,
      shadow: colors.accentBlue,
      soft: colors.blueTrack,
    },
    green: {
      border: colors.cardGreenBorder,
      card: colors.cardGreenBg,
      icon: colors.accentGreen,
      iconBg: colors.cardGreenIconBg,
      shadow: colors.accentGreen,
      soft: colors.greenDecoration,
    },
    orange: {
      border: colors.cardOrangeBorder,
      card: colors.cardOrangeBg,
      icon: colors.accentOrange,
      iconBg: colors.cardOrangeIconBg,
      shadow: colors.accentOrange,
      soft: colors.macroFatBg,
    },
    rose: {
      border: colors.cardCoralBorder,
      card: colors.cardCoralBg,
      icon: colors.accentCoral,
      iconBg: colors.cardCoralIconBg,
      shadow: colors.accentCoral,
      soft: colors.cardCoralIconBg,
    },
  };

  return palettes[tone];
}

function getMacroInsightTone(kind: MacroInsightKind): TodayAccentTone {
  if (kind === "protein") {
    return "blue";
  }

  if (kind === "fat") {
    return "orange";
  }

  return "green";
}

function TodayInsightCard({
  insight,
  onDismiss,
}: {
  insight: DailyMacroInsight;
  onDismiss: () => void;
}) {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const palette = getTodayAccentPalette(theme, getMacroInsightTone(insight.kind));
  const reducedMotion = useReducedMotion();
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(8)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const isDismissingRef = useRef(false);
  const onDismissRef = useRef(onDismiss);
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gestureState) =>
        gestureState.dx < -8 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy),
      onPanResponderMove: (_event, gestureState) => {
        const nextX = Math.min(0, gestureState.dx);
        translateX.setValue(nextX);
        opacity.setValue(Math.max(0.35, 1 + nextX / 180));
      },
      onPanResponderRelease: (_event, gestureState) => {
        if (gestureState.dx < -90 || gestureState.vx < -0.8) {
          isDismissingRef.current = true;
          Animated.parallel([
            Animated.timing(translateX, {
              duration: 180,
              toValue: -420,
              useNativeDriver: true,
            }),
            Animated.timing(opacity, {
              duration: 180,
              toValue: 0,
              useNativeDriver: true,
            }),
          ]).start(() => onDismissRef.current());
          return;
        }

        Animated.parallel([
          Animated.spring(translateX, {
            damping: 18,
            stiffness: 180,
            toValue: 0,
            useNativeDriver: true,
          }),
          Animated.spring(opacity, {
            damping: 18,
            stiffness: 180,
            toValue: 1,
            useNativeDriver: true,
          }),
        ]).start();
      },
      onPanResponderTerminate: () => {
        if (isDismissingRef.current) {
          return;
        }

        Animated.parallel([
          Animated.spring(translateX, {
            damping: 18,
            stiffness: 180,
            toValue: 0,
            useNativeDriver: true,
          }),
          Animated.spring(opacity, {
            damping: 18,
            stiffness: 180,
            toValue: 1,
            useNativeDriver: true,
          }),
        ]).start();
      },
    }),
  ).current;

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    isDismissingRef.current = false;
    translateX.setValue(0);
    if (reducedMotion) {
      translateY.setValue(0);
      opacity.setValue(1);
      return;
    }
    translateY.setValue(8);
    opacity.setValue(0);

    Animated.parallel([
      Animated.timing(opacity, {
        duration: 220,
        toValue: 1,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        damping: 18,
        stiffness: 160,
        toValue: 0,
        useNativeDriver: true,
      }),
    ]).start();
  }, [insight.kind, opacity, translateX, translateY, reducedMotion]);

  function dismissWithAnimation() {
    isDismissingRef.current = true;
    Animated.parallel([
      Animated.timing(translateX, {
        duration: 180,
        toValue: 420,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        duration: 180,
        toValue: 0,
        useNativeDriver: true,
      }),
    ]).start(() => onDismissRef.current());
  }

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        darkStyles.streakCard,
        {
          backgroundColor: "transparent",
          borderColor: palette.border,
          opacity,
          transform: [{ translateX }, { translateY }],
        },
        nativeShadowColor(palette.shadow),
      ]}
    >
      <View
        style={[
          darkStyles.streakIcon,
          { backgroundColor: palette.iconBg },
        ]}
      >
        <AppIllustration name={insight.kind} size={40}
          style={darkStyles.topInsightIconImage}
        />
      </View>
      <View style={darkStyles.streakContent}>
        <Text
          ellipsizeMode="tail"
          numberOfLines={2}
          style={[darkStyles.streakTitle, { color: theme.text }]}
        >
          {t(insight.messageKey)}
        </Text>
      </View>
      <View style={darkStyles.streakActionRow}>
        <Pressable
          accessibilityLabel="Dismiss macro insight"
          accessibilityRole="button"
          hitSlop={8}
          onPress={dismissWithAnimation}
          style={({ pressed }) => [
            darkStyles.streakDismissButton,
            pressed && darkStyles.quickPressed,
          ]}
        >
          <Text style={[darkStyles.streakDismissText, { color: theme.mutedText }]}>
            ×
          </Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

function WaterPreview({
  isUnlocked,
  onOpen,
  stats,
}: {
  isUnlocked: boolean;
  onOpen: () => void;
  stats: WaterStats;
}) {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const palette = getTodayAccentPalette(theme, "blue");
  const glassGoal = Math.max(1, Math.round(stats.goalMl / 250));
  const count = t("water.count", { count: round(stats.glasses), goal: glassGoal });
  const amount = `${Math.round(stats.totalMl)} / ${stats.goalMl} ml`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isUnlocked
        ? `${t("today.waterIntake")}, ${amount}, ${count}`
        : `${t("today.waterIntake")}, ${t("today.unlock")}`}
      onPress={isUnlocked ? onOpen : () => router.push({ pathname: "/settings", params: { panel: "goals" } })}
      style={({ pressed }) => [
        darkStyles.waterPreviewCard,
        { backgroundColor: palette.card, borderColor: theme.today.waterBorder },
        pressed && darkStyles.quickPressed,
      ]}
    >
      <AppIllustration
        name="splash"
        size={128}
        style={{ position: "absolute", end: -9, bottom: -19, opacity: theme.isDark ? 0.33 : 0.62 }}
      />
      <View style={darkStyles.waterPreviewMainRow}>
        <AppIllustration name="water" size={32} />
        <View style={{ flex: 1, gap: 3 }}>
          <View style={darkStyles.waterPreviewLabels}>
            <Text style={[darkStyles.waterPreviewTitle, { color: theme.text }]}>
              {t("today.waterIntake")}
            </Text>
            <Text style={[darkStyles.waterPreviewAmount, { color: palette.icon }]}>
              {isUnlocked ? amount : t("today.unlock")}
            </Text>
          </View>
          <Text style={[darkStyles.waterPreviewCaption, { color: theme.mutedText }]}>
            {isUnlocked ? count : t("today.unlockHydration")}
          </Text>
        </View>
        <Ionicons color={palette.icon} name={appIcons.chevronForward} size={18} />
      </View>
      {isUnlocked && (
        <ProgressMeter id="water" value={stats.totalMl} goal={stats.goalMl} track={palette.soft}
          colors={["#2583EA", "#69CBFF"]} height={7} />
      )}
    </Pressable>
  );
}

function WaterTracker({
  entries,
  goal,
  isUnlocked,
  onAddWater,
  onUndoLastWater,
  stats,
}: {
  entries: WaterLogEntry[];
  goal: number;
  isUnlocked: boolean;
  onAddWater: (amountMl: number) => void;
  onUndoLastWater: () => void;
  stats: WaterStats;
}) {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const [unit, setUnit] = useState<"ml" | "fl oz" | "glasses">("ml");
  const hydrationTip = getHydrationTip(stats.progress);

  if (!isUnlocked) {
    return (
      <View
        style={[
          darkStyles.waterCard,
          { backgroundColor: theme.card, borderColor: theme.cardBorder },
        ]}
      >
        <View style={darkStyles.cardHeaderRow}>
          <Text style={[darkStyles.cardTitle, { color: theme.text }]}>
            {t("today.waterIntake")}
          </Text>
          <Text style={[darkStyles.waterText, { color: theme.warning }]}>
            {t("today.locked")}
          </Text>
        </View>
        <Text style={[darkStyles.emptyMessage, { color: theme.mutedText }]}>
          {t("today.unlockWaterDescription")}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({ pathname: "/settings", params: { panel: "goals" } })
          }
          style={({ pressed }) => [
            darkStyles.unlockButton,
            { backgroundColor: theme.actionFill },
            pressed && darkStyles.quickPressed,
          ]}
        >
          <Text style={darkStyles.unlockButtonText}>{t("today.unlock")}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={[
        darkStyles.waterCard,
        { backgroundColor: theme.card, borderColor: theme.cardBorder },
      ]}
    >
      <View style={darkStyles.cardHeaderRow}>
        <Text style={[darkStyles.cardTitle, { color: theme.text }]}>
          {t("today.waterIntake")}
        </Text>
        <Text style={[darkStyles.waterText, { color: theme.mutedText }]}>
          {t("today.goalGlasses", { count: goal })}
        </Text>
      </View>
      <View style={darkStyles.hydrationSummary}>
        <AppIllustration name="splash" size={112} style={{ position: 'absolute', right: -12, bottom: -12, opacity: theme.isDark ? 0.24 : 0.42 }} />
        <Text style={[darkStyles.waterAmount, { color: theme.text }]}>
          {unit === "glasses" ? `${round(stats.glasses)} ${t("water.glasses")}` : formatWaterAmount(stats.totalMl, unit)}
        </Text>
        <Text style={[darkStyles.waterText, { color: theme.mutedText }]}>
          {t("water.count", { count: round(stats.glasses), goal })} · {stats.progressPercent}%
        </Text>
      </View>
      <View
        style={[
          darkStyles.hydrationTrack,
          { backgroundColor: theme.chipBackground },
        ]}
      >
        <View
          style={[
            darkStyles.hydrationFill,
            {
              backgroundColor: theme.today.accentBlue,
              width: `${stats.progressPercent}%` as const,
            },
          ]}
        />
      </View>
      <View style={darkStyles.unitRow}>
        {(["ml", "fl oz", "glasses"] as const).map((nextUnit) => {
          const isSelected = unit === nextUnit;

          return (
            <Pressable
              accessibilityRole="button"
              key={nextUnit}
              onPress={() => setUnit(nextUnit)}
              style={({ pressed }) => [
                darkStyles.unitButton,
                {
                  backgroundColor: isSelected
                    ? theme.actionFill
                    : theme.chipBackground,
                },
                pressed && darkStyles.quickPressed,
              ]}
            >
              <Text
                style={[
                  darkStyles.unitButtonText,
                  { color: isSelected ? "#FFFFFF" : theme.text },
                ]}
              >
                {nextUnit === "glasses" ? t("water.glasses") : nextUnit}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={darkStyles.quickWaterRow}>
        <WaterQuickButton label="250 ml" onPress={() => onAddWater(250)} />
        <WaterQuickButton label="500 ml" onPress={() => onAddWater(500)} />
        <WaterQuickButton label={t("water.glass")} onPress={() => onAddWater(250)} />
      </View>
      <View style={darkStyles.cardHeaderRow}>
        <Text style={[darkStyles.waterTip, { color: theme.mutedText }]}>
          {t(hydrationTip)}
        </Text>
        <Pressable
          accessibilityRole="button"
          disabled={entries.length === 0}
          onPress={onUndoLastWater}
          style={({ pressed }) => [
            darkStyles.undoButton,
            { backgroundColor: theme.chipBackground },
            entries.length === 0 && { opacity: 0.5 },
            pressed && entries.length > 0 ? darkStyles.quickPressed : null,
          ]}
        >
          <Text style={[darkStyles.undoButtonText, { color: theme.primary }]}>
            {t("water.undo")}
          </Text>
        </Pressable>
      </View>
      {entries.length > 0 ? (
        <View style={darkStyles.waterLogList}>
          {entries.slice(0, 8).map((entry) => (
            <View key={entry.id} style={darkStyles.waterLogRow}>
              <Text
                style={[darkStyles.waterLogTime, { color: theme.mutedText }]}
              >
                {formatWaterTime(entry.createdAt)}
              </Text>
              <Text style={[darkStyles.waterLogAmount, { color: theme.text }]}>
                {entry.amountMl} ml
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={[darkStyles.emptyMessage, { color: theme.mutedText }]}>
          {t("water.empty")}
        </Text>
      )}
    </View>
  );
}

function WaterQuickButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const theme = useAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        darkStyles.waterQuickButton,
        { backgroundColor: theme.chipBackground },
        pressed && darkStyles.quickPressed,
      ]}
    >
      <Text style={[darkStyles.waterQuickButtonText, { color: theme.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function formatWaterAmount(totalMl: number, unit: "ml" | "fl oz" | "glasses") {
  if (unit === "fl oz") {
    return `${round(totalMl / 29.5735)} fl oz`;
  }

  if (unit === "glasses") {
    return `${round(totalMl / 250)} glasses`;
  }

  return `${Math.round(totalMl)} ml`;
}

function formatWaterTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function getHydrationTip(progress: number) {
  if (progress >= 1) {
    return "water.reached";
  }

  if (progress >= 0.75) {
    return "water.close";
  }

  if (progress >= 0.4) {
    return "today.youAreOnTrackToday";
  }

  return "water.start";
}

const shortcutColors = {
  blue: ["#367CEC", "#1A4CA9"],
  green: ["#11966B", "#056044"],
  rose: ["#EC5274", "#B82850"],
  orange: ["#EE8225", "#B94B17"],
} as const;

function QuickAction({ icon, label, onPress, subtitle, tone }: {
  icon: QuickActionIconName;
  label: string;
  onPress: () => void;
  subtitle: string;
  tone: TodayAccentTone;
}) {
  const theme = useAppTheme();
  const { fontScale, width } = useWindowDimensions();
  const [face, edge] = shortcutColors[tone];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={subtitle}
      onPress={onPress}
      style={[darkStyles.quickButton, (fontScale > 1.2 || width < 310) && { flexBasis: "49%" }]}
    >
      {({ pressed }) => (
        <>
          <View style={[darkStyles.quickIconWell, {
            backgroundColor: face, borderBottomColor: edge,
            transform: [{ translateY: pressed ? 3 : 0 }, { scale: pressed ? 0.94 : 1 }],
          }]}>
            <View style={darkStyles.keyShine} />
            <Ionicons color="white" name={icon} size={25} />
            <Svg width={12} height={12} style={{ position: "absolute", right: 2, top: 1 }}>
              <Path d="M6 0Q6 6 12 6Q6 6 6 12Q6 6 0 6Q6 6 6 0" fill="#FFF6CE" />
            </Svg>
          </View>
          <Text style={[darkStyles.quickButtonText, { color: theme.text }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

function getMacroTotals(entries: FoodEntry[]): MacroTotals {
  return entries.reduce(
    (totals, entry) => ({
      protein: totals.protein + Number(entry.protein ?? 0),
      carbs: totals.carbs + Number(entry.carbs ?? 0),
      fat: totals.fat + Number(entry.fat ?? 0),
    }),
    { protein: 0, carbs: 0, fat: 0 },
  );
}

function getWaterStats(
  entries: WaterLogEntry[],
  goalGlasses: number,
): WaterStats {
  const totalMl = entries.reduce((total, entry) => total + entry.amountMl, 0);
  const goalMl = Math.max(goalGlasses, 1) * 250;
  const progress = goalMl > 0 ? Math.min(totalMl / goalMl, 1) : 0;

  return {
    glasses: totalMl / 250,
    goalMl,
    progress,
    progressPercent: Math.round(progress * 100),
    totalMl,
  };
}

function getNutritionTip(
  totalCalories: number,
  dailyGoal: number,
  macros: MacroTotals,
) {
  if (dailyGoal > 0 && totalCalories > dailyGoal) {
    return "You are over your calorie goal.";
  }

  if (macros.protein >= 120) {
    return "Great protein day!";
  }

  if (macros.protein < 120 * 0.35) {
    return "Add more protein today.";
  }

  if (macros.fat < 70 * 0.2) {
    return "Low fat intake today.";
  }

  if (macros.carbs < 250 * 0.25) {
    return "Add more carbs if you need energy.";
  }

  return "Your nutrition balance looks steady today.";
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

const cardShadow = {
  ...platformShadow("0px 8px 16px rgba(2, 6, 23, 0.10)", {
    shadowColor: "#020617",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 2,
  }),
};

const darkStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#0A1020",
  },
  content: {
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 36,
  },
  pagerArea: {
    flex: 1,
    minHeight: 0,
    position: "relative",
  },
  pager: {
    flex: 1,
  },
  pageScrollView: {
    flex: 1,
  },
  header: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 6,
  },
  waterShortcut: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
  },
  headerStatsRow: {
    gap: 0,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  pageDots: {
    paddingVertical: 6,
    flexDirection: "row",
    justifyContent: "center",
    gap: 7,
    pointerEvents: "none",
  },
  pageDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  undoSnackbar: {
    position: "absolute",
    right: 18,
    bottom: 124,
    left: 18,
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    ...platformShadow("0px 10px 18px rgba(2, 6, 23, 0.18)", {
      shadowColor: "#020617",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.18,
      shadowRadius: 18,
      elevation: 6,
    }),
  },
  undoSnackbarText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "900",
  },
  undoSnackbarButton: {
    minHeight: 38,
    justifyContent: "center",
    borderRadius: 10,
    paddingHorizontal: 10,
  },
  undoSnackbarButtonText: {
    fontSize: 14,
    fontWeight: "900",
  },
  headerLabel: { ...designTypography.screenTitle, flexShrink: 1 },
  mainCard: { ...cardShadow, borderRadius: 22, overflow: "hidden", borderWidth: 1 },
  calorieDetailButton: { borderRadius: 22 },
  summit: { padding: 17, gap: 5, backgroundColor: "#0A3A43" },
  summitTitle: { flexDirection: "row", alignItems: "center", gap: 5 },
  summitLabel: { fontSize: 14, color: "#ECFFFA", fontWeight: "700" },
  score: { fontSize: 38, color: "white", fontWeight: "900", maxWidth: "72%", letterSpacing: -1 },
  target: { fontSize: 18, color: "#C0DEDF", fontWeight: "600", letterSpacing: 0 },
  balance: { color: "#ACF7D9", fontSize: 13, fontWeight: "700", maxWidth: "66%" },
  meterRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 },
  percent: { color: "#FFE597", fontSize: 14, fontWeight: "900" },
  macroPanel: { padding: 16, gap: 14 },
  macroRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  macroHeader: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 4 },
  macroLabel: { fontSize: 14, fontWeight: "700" },
  macroPercent: { minWidth: 36, textAlign: "right", fontSize: 13, fontWeight: "800" },
  macroValue: { fontSize: 13, fontWeight: "500", fontVariant: ["tabular-nums"] },
  macroIconBubble: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 12 },
  streakCard: {
    minHeight: 43,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 3,
    paddingVertical: 3,
  },
  streakIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  streakIconText: {
    fontSize: 17,
  },
  topInsightIconImage: {
    width: 31,
    height: 31,
  },
  streakContent: {
    flex: 1,
    gap: 2,
  },
  streakActionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
  },
  streakTitle: {
    fontSize: 14,
    fontWeight: "900",
  },
  streakSubtitle: {
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 14,
  },
  streakBadge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  streakBadgeText: {
    fontSize: 10,
    fontWeight: "900",
  },
  streakDismissButton: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
  },
  streakDismissText: {
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 22,
  },
  streakSkeletonCard: {
    ...cardShadow,
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  streakSkeletonIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
  },
  streakSkeletonTextGroup: {
    flex: 1,
    gap: 7,
  },
  streakSkeletonLine: {
    height: 12,
    borderRadius: 999,
  },
  streakSkeletonLineSmall: {
    height: 9,
    borderRadius: 999,
  },
  streakSkeletonActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  streakSkeletonPill: {
    width: 58,
    height: 25,
    borderRadius: 999,
  },
  streakSkeletonClose: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  compactStreakPill: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
  },
  compactStreakText: {
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 16,
  },
  waterCard: {
    gap: 16,
    borderWidth: 1,
    borderRadius: 24,
    backgroundColor: "#101827",
    padding: 16,
  },
  waterPreviewCard: {
    overflow: "hidden",
    gap: 8,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  waterPreviewMainRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  waterPreviewLabels: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    flexWrap: "wrap",
    columnGap: 6,
  },
  waterPreviewTitle: { fontSize: 14, lineHeight: 19, fontWeight: "600" },
  waterPreviewAmount: { fontSize: 16, lineHeight: 20, fontWeight: "600" },
  waterPreviewCaption: { fontSize: 12, lineHeight: 16 },

  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  cardTitle: designTypography.sectionTitle,
  waterText: {
    color: "#94A3B8",
    fontSize: 13,
    fontWeight: "800",
  },
  hydrationSummary: {
    gap: 3,
  },
  waterAmount: {
    color: "#F8FAFC",
    fontSize: 34,
    fontWeight: "900",
  },
  hydrationTrack: {
    height: 10,
    overflow: "hidden",
    borderRadius: 10,
    backgroundColor: "#243047",
  },
  hydrationFill: {
    height: "100%",
    borderRadius: 10,
  },
  unitRow: {
    flexDirection: "row",
    gap: 8,
  },
  unitButton: {
    minHeight: 44,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    paddingHorizontal: 8,
  },
  unitButtonText: {
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  quickWaterRow: {
    flexDirection: "row",
    gap: 8,
  },
  waterQuickButton: {
    minHeight: 48,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    paddingHorizontal: 8,
  },
  waterQuickButtonText: {
    fontSize: 13,
    fontWeight: "900",
  },
  waterTip: {
    flex: 1,
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 18,
  },
  undoButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    paddingHorizontal: 12,
  },
  undoButtonText: {
    fontSize: 13,
    fontWeight: "900",
  },
  waterLogList: {
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "#243047",
    paddingTop: 10,
  },
  waterLogRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  waterLogTime: {
    fontSize: 13,
    fontWeight: "700",
  },
  waterLogAmount: {
    fontSize: 13,
    fontWeight: "900",
  },
  waterDots: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  waterDot: {
    width: 24,
    height: 24,
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 12,
    backgroundColor: "#172033",
  },
  waterDotFilled: {
    borderColor: "#38BDF8",
    backgroundColor: "#38BDF8",
  },
  quickCard: {
    gap: 10,
    paddingTop: 0,
  },
  quickGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  quickButton: { flexBasis: "25%", alignItems: "center", gap: 7 },
  quickIconWell: {
    width: 51, height: 49, borderRadius: 17, borderBottomWidth: 4,
    alignItems: "center", justifyContent: "center", overflow: "hidden",
  },
  keyShine: {
    position: "absolute", top: 2, left: 4, right: 4, height: 19,
    backgroundColor: "#FFFFFF30", borderRadius: 13, borderTopWidth: 1, borderColor: "#FFFFFF80",
  },
  quickPressed: {
    opacity: 0.78,
  },
  unlockButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    paddingHorizontal: 14,
  },
  unlockButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
  quickButtonText: { textAlign: "center", fontSize: 12, lineHeight: 16, fontWeight: "700" },
  foodsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  foodCount: {
    minWidth: 46,
    borderRadius: 999,
    backgroundColor: "#1E293B",
    color: "#38BDF8",
    overflow: "hidden",
    paddingHorizontal: 14,
    paddingVertical: 8,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "900",
  },
  emptyState: {
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  emptyTitle: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "900",
  },
  emptyMessage: {
    color: "#94A3B8",
    fontSize: 14,
    lineHeight: 20,
  },
});
