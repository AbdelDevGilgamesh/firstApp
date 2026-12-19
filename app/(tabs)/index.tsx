import { router } from "expo-router";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ComponentProps, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Image,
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
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Rect, Stop } from "react-native-svg";

import { FoodActionSheet } from "@/src/components/FoodActionSheet";
import { FoodRow } from "@/src/components/FoodRow";
import { useCalories } from "@/src/context/CalorieContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTokens } from "@/src/context/TokenContext";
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

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const STREAK_BANNER_DISMISSED_DATE_KEY = "streakBanner.dismissedDate";
const insightLightbulb = require("../../assets/images/insight-lightbulb.png");
const insightProteinIcon = require("../../assets/images/insight-protein-icon.png");
const insightCarbsIcon = require("../../assets/images/insight-carbs-icon.png");
const insightFatIcon = require("../../assets/images/insight-fat-icon.png");
const waterSplashBg = require("../../assets/images/water-splash-bg.png");
const waterDrop = require("../../assets/images/water-drop.png");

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
  const { width } = useWindowDimensions();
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
  const { tokenBalance } = useTokens();
  const today = getDateKey();
  const entries = getEntriesForDate(today);
  const totalCalories = getTotalForDate(today);
  const remainingCalories = dailyGoal - totalCalories;
  const macros = useMemo(() => getMacroTotals(entries), [entries]);
  const macroInsight = useMemo(
    () => getDailyMacroInsight(macros, macroGoals),
    [macroGoals, macros],
  );
  const calorieRingSize = width < 370 ? 120 : 132;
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

  function openWaterPage() {
    pagerRef.current?.scrollTo({ animated: true, x: width, y: 0 });
    setPageIndex(1);
  }

  function handlePagerScrollEnd(
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) {
    setPageIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  }

  return (
    <SafeAreaView
      style={[
        darkStyles.safeArea,
        { backgroundColor: theme.today.background },
      ]}
      edges={["top"]}
    >
      <View style={darkStyles.header}>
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
          <TokenPill isDark={theme.isDark} tokenBalance={tokenBalance} />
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
          onMomentumScrollEnd={handlePagerScrollEnd}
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
              <View style={darkStyles.calorieHeader}>
                <View>
                  <View style={darkStyles.calorieNumberRow}>
                    <Text style={[darkStyles.bigCalories, { color: theme.today.textPrimary }]}>
                      {totalCalories}
                    </Text>
                    <Text
                      style={[darkStyles.goalSlash, { color: theme.today.textSecondary }]}
                    >
                      / {dailyGoal}
                    </Text>
                  </View>
                  <View style={darkStyles.remainingRow}>
                    <View
                      style={[
                        darkStyles.remainingIcon,
                        { backgroundColor: theme.today.cardGreenIconBg },
                      ]}
                    >
                      <Ionicons
                        color={remainingCalories < 0 ? theme.today.trendOrange : theme.today.accentGreen}
                        name={remainingCalories < 0 ? "alert-circle-outline" : "leaf-outline"}
                        size={15}
                      />
                    </View>
                    <Text
                      style={[
                        darkStyles.remainingText,
                        {
                          color:
                            remainingCalories < 0 ? theme.today.trendOrange : theme.today.accentGreen,
                        },
                      ]}
                    >
                      {remainingCalories >= 0
                        ? t("today.caloriesRemaining", { count: remainingCalories })
                        : t("today.caloriesOver", { count: Math.abs(remainingCalories) })}
                    </Text>
                  </View>
                </View>
                <View
                  style={[
                    darkStyles.trendBubble,
                    { backgroundColor: theme.today.cardBase },
                    nativeShadowColor(theme.shadow),
                  ]}
                >
                  <Ionicons color={theme.today.accentGreen} name="trending-up-outline" size={23} />
                </View>
              </View>

              <View style={darkStyles.ringAndMacros}>
                <CalorieRing
                  dailyGoal={dailyGoal}
                  isDark={theme.isDark}
                  isOverGoal={remainingCalories < 0}
                  size={calorieRingSize}
                  totalCalories={totalCalories}
                />
                <View style={darkStyles.macroPanel}>
                  <MacroProgressBar
                    color={theme.today.accentBlue}
                    gradientColors={["#2F6BFF", "#6FA8FF"]}
                    goal={macroGoals.protein}
                    icon="barbell-outline"
                    label="Protein"
                    trackColor={theme.today.blueTrack}
                    value={macros.protein}
                  />
                  <MacroProgressBar
                    color={theme.today.accentGreen}
                    gradientColors={["#1FBF75", "#7DDFC0"]}
                    goal={macroGoals.carbs}
                    icon="leaf-outline"
                    label="Carbs"
                    trackColor={theme.today.greenDecoration}
                    value={macros.carbs}
                  />
                  <MacroProgressBar
                    color={theme.today.accentOrange}
                    gradientColors={["#F2A531", "#F7D58B"]}
                    goal={macroGoals.fat}
                    icon="water-outline"
                    label="Fat"
                    trackColor={theme.today.macroFatBg}
                    value={macros.fat}
                  />
                </View>
              </View>

              <View style={[darkStyles.dashboardStatsDivider, { backgroundColor: theme.today.foodCardBorder }]} />
              <View style={darkStyles.dashboardStatsRow}>
                <DashboardStatItem
                  icon="restaurant-outline"
                  label={t("today.eaten")}
                  tone="primary"
                  unit="cal"
                  value={totalCalories}
                />
                <View style={[darkStyles.dashboardStatSeparator, { backgroundColor: theme.today.foodCardBorder }]} />
                <DashboardStatItem
                  icon={remainingCalories >= 0 ? "leaf-outline" : "alert-circle-outline"}
                  label={remainingCalories >= 0 ? t("today.remaining") : t("today.overGoal")}
                  tone={remainingCalories >= 0 ? "good" : "warning"}
                  unit="cal"
                  value={Math.abs(remainingCalories)}
                />
                <View style={[darkStyles.dashboardStatSeparator, { backgroundColor: theme.today.foodCardBorder }]} />
                <DashboardStatItem
                  icon="analytics-outline"
                  label={t("today.netCalories")}
                  tone="neutral"
                  unit="cal"
                  value={totalCalories}
                />
              </View>
            </Pressable>
          </View>

          <WaterPreview
            isUnlocked={waterIntakeUnlocked}
            onOpen={openWaterPage}
            stats={waterStats}
          />

          <View style={darkStyles.quickCard}>
            <Text style={[darkStyles.cardTitle, { color: theme.text }]}>
              {t("today.quickAdd")}
            </Text>
            <View style={darkStyles.quickGrid}>
              <QuickAction
                icon="scan-outline"
                label={t("today.scanFood")}
                subtitle={t("today.fastBarcode")}
                tone="blue"
                onPress={() =>
                  router.push({ pathname: "/add", params: { mode: "scan" } })
                }
              />
              <QuickAction
                icon="time-outline"
                label={t("today.recent")}
                subtitle={t("today.logAgain")}
                tone="green"
                onPress={() =>
                  router.push({ pathname: "/add", params: { mode: "find" } })
                }
              />
              <QuickAction
                icon="heart"
                label={t("today.favorites")}
                subtitle={t("today.savedMeals")}
                tone="rose"
                onPress={() =>
                  router.push({ pathname: "/add", params: { mode: "find" } })
                }
              />
              <QuickAction
                icon="restaurant-outline"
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
            <DarkEmptyState
              title={t("today.loadingFoods")}
              message={t("today.savedEntriesAppear")}
            />
          ) : entries.length === 0 ? (
            <DarkEmptyState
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
            Food deleted
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={handleUndoDelete}
            style={({ pressed }) => [darkStyles.undoSnackbarButton, pressed && darkStyles.quickPressed]}
          >
            <Text style={[darkStyles.undoSnackbarButtonText, { color: theme.primary }]}>Undo</Text>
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
          backgroundColor: theme.card,
          borderColor: streak.isActiveToday
            ? theme.success
            : streak.isAtRiskToday
              ? theme.warning
              : theme.cardBorder,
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
        <Text style={darkStyles.streakIconText}>🔥</Text>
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
            { backgroundColor: theme.chipBackground },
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
  const shimmer = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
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
  }, [shimmer]);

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

function TokenPill({
  isDark = false,
  tokenBalance,
}: {
  isDark?: boolean;
  tokenBalance: number;
}) {
  const { t } = useLanguage();
  const theme = useAppTheme();
  const pulse = useRef(new Animated.Value(1)).current;
  const previousBalance = useRef(tokenBalance);

  useEffect(() => {
    if (previousBalance.current === tokenBalance) {
      return;
    }

    previousBalance.current = tokenBalance;
    Animated.sequence([
      Animated.spring(pulse, {
        friction: 5,
        tension: 180,
        toValue: 1.08,
        useNativeDriver: true,
      }),
      Animated.spring(pulse, {
        friction: 6,
        tension: 160,
        toValue: 1,
        useNativeDriver: true,
      }),
    ]).start();
  }, [pulse, tokenBalance]);

  return (
    <Pressable
      accessibilityLabel={`Buy tokens. Current balance ${tokenBalance} tokens.`}
      accessibilityRole="button"
      onPress={() => router.push({ pathname: "/settings", params: { panel: "tokens" } })}
      style={({ pressed }) => [pressed && styles.tokenPillPressed]}
    >
      <Animated.View
        style={[
          styles.tokenBar,
          {
            backgroundColor: headerPillColors.tokenBg,
            borderColor: headerPillColors.tokenBorder,
          },
          nativeShadowColor(theme.shadow),
          { transform: [{ scale: pulse }] },
        ]}
      >
        <View style={[styles.tokenCoin, { backgroundColor: headerPillColors.tokenCoinBg }]}>
          <MaterialCommunityIcons color={headerPillColors.tokenCoinIcon} name="circle-multiple" size={15} />
        </View>
        <Text style={[styles.tokenText, { color: headerPillColors.tokenText }]}>
          {t("today.tokens", { count: tokenBalance })}
        </Text>
        <View style={[styles.tokenButton, { backgroundColor: headerPillColors.addTokenBg }, nativeShadowColor(headerPillColors.addTokenBg)]}>
          <Ionicons color="#FFFFFF" name="add" size={20} />
        </View>
      </Animated.View>
    </Pressable>
  );
}

function CalorieRing({
  dailyGoal,
  isDark,
  isOverGoal,
  size = 152,
  totalCalories,
}: {
  dailyGoal: number;
  isDark: boolean;
  isOverGoal: boolean;
  size?: number;
  totalCalories: number;
}) {
  const theme = useAppTheme();
  const animatedProgress = useRef(new Animated.Value(0)).current;
  const strokeWidth = size >= 130 ? 15 : 13;
  const centerCaloriesFontSize = size >= 130 ? 34 : 30;
  const centerLabelFontSize = size >= 130 ? 12 : 11;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = dailyGoal > 0 ? Math.min(totalCalories / dailyGoal, 1) : 0;
  const visibleProgress = totalCalories > 0 ? Math.max(progress, 0.025) : 0;
  const trackColor = isDark ? "#21304A" : "#E5F0FF";
  const progressStroke = "#2F6BFF";
  const staticStrokeDashoffset = circumference * (1 - visibleProgress);
  const strokeDashoffset = animatedProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });

  useEffect(() => {
    Animated.timing(animatedProgress, {
      duration: 650,
      toValue: visibleProgress,
      useNativeDriver: false,
    }).start();
  }, [animatedProgress, visibleProgress]);

  return (
    <View
      style={[
        styles.ringWrap,
        {
          height: size,
          width: size,
        },
        nativeShadowColor(theme.today.accentBlue),
      ]}
    >
      <Svg height={size} width={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          fill="none"
          r={radius}
          stroke={trackColor}
          strokeLinecap="round"
          strokeWidth={strokeWidth}
        />
        {Platform.OS === "web" ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            fill="none"
            r={radius}
            stroke={progressStroke}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={staticStrokeDashoffset}
            strokeLinecap="round"
            strokeWidth={strokeWidth}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : (
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            fill="none"
            r={radius}
            stroke={progressStroke}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            strokeWidth={strokeWidth}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </Svg>
      <View style={styles.ringCenter}>
        <Ionicons
          color={progressStroke}
          name="flame-outline"
          size={size >= 130 ? 20 : 18}
        />
        <Text
          style={[
            styles.ringCalories,
            isDark && darkStyles.ringCalories,
            { fontSize: centerCaloriesFontSize },
          ]}
        >
          {totalCalories}
        </Text>
        <Text
          style={[
            styles.ringLabel,
            isDark && darkStyles.ringLabel,
            { fontSize: centerLabelFontSize },
          ]}
        >
          calories
        </Text>
      </View>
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
  const progress = goal > 0 ? Math.min(value / goal, 1) : 0;
  const progressPercent = progress * 100;
  const gradientId = `macro-${label.toLowerCase()}-gradient`;

  return (
    <View style={darkStyles.macroRow}>
      <View style={[darkStyles.macroIconBubble, { backgroundColor: trackColor, borderColor: color }]}>
        <Ionicons color={color} name={icon} size={15} />
      </View>
      <View style={darkStyles.macroContent}>
        <View style={darkStyles.macroHeader}>
          <Text
            numberOfLines={1}
            style={[darkStyles.macroLabel, { color: theme.today.textPrimary }]}
          >
            {label}
          </Text>
          <Text
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            numberOfLines={1}
            style={[darkStyles.macroValue, { color: theme.today.textSecondary }]}
          >
            {round(value)} / {goal}g
          </Text>
        </View>
        <View
          style={[
            darkStyles.macroTrack,
            { backgroundColor: theme.isDark ? trackColor : "#E9EDF3" },
          ]}
        >
          <View
            style={[
              darkStyles.macroFillClip,
              {
                minWidth: value > 0 ? 8 : 0,
                width: `${progressPercent}%`,
              },
            ]}
          >
            <Svg height="100%" width="100%">
              <Defs>
                <SvgLinearGradient id={gradientId} x1="0" x2="1" y1="0" y2="0">
                  <Stop offset="0" stopColor={gradientColors[0]} />
                  <Stop offset="1" stopColor={gradientColors[1]} />
                </SvgLinearGradient>
              </Defs>
              <Rect
                fill={`url(#${gradientId})`}
                height="100%"
                rx="4"
                ry="4"
                width="100%"
                x="0"
                y="0"
              />
            </Svg>
          </View>
        </View>
        <Text style={[darkStyles.macroPercent, { color }]}>
          {Math.round(progressPercent)}%
        </Text>
      </View>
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

function DashboardStatItem({
  icon,
  label,
  tone = "neutral",
  unit,
  value,
}: {
  icon: TodayMetricIconName;
  label: string;
  tone?: "neutral" | "good" | "primary" | "warning";
  unit: string;
  value: number;
}) {
  const theme = useAppTheme();
  const toneName: TodayAccentTone =
    tone === "primary" ? "blue" : tone === "good" ? "green" : tone === "warning" ? "orange" : "orange";
  const palette = getTodayAccentPalette(theme, toneName);
  const cardPalette =
    tone === "neutral"
      ? {
          ...palette,
          border: theme.today.todayNetCardBorder,
          card: theme.today.todayNetCardBg,
          icon: theme.today.trendOrange,
          iconBg: theme.today.cardWarmIconBg,
        }
      : tone === "good"
        ? { ...palette, border: theme.today.cardGreenStrongBorder }
        : palette;
  const toneColor =
    tone === "primary"
      ? cardPalette.icon
      : tone === "good"
        ? theme.today.caloriesGreen
        : tone === "warning"
          ? cardPalette.icon
          : theme.today.textPrimary;
  const iconColor = tone === "neutral" ? "#FC690F" : toneColor;

  return (
    <View
      style={[
        darkStyles.dashboardStatItem,
      ]}
    >
      <View style={[darkStyles.dashboardStatIconBubble, { backgroundColor: cardPalette.iconBg }]}>
        <Ionicons color={iconColor} name={icon} size={19} />
      </View>
      <View style={darkStyles.dashboardStatTextGroup}>
        <Text numberOfLines={2} style={[darkStyles.dashboardStatLabel, { color: theme.today.todayStatLabel }]}>
          {label}
        </Text>
        <View style={darkStyles.dashboardStatValueRow}>
          <Text
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            numberOfLines={1}
            style={[darkStyles.dashboardStatValue, { color: toneColor }]}
          >
            {Math.round(value)}
          </Text>
          <Text style={[darkStyles.dashboardStatUnit, { color: theme.today.todayStatUnit }]}>
            {unit}
          </Text>
        </View>
      </View>
    </View>
  );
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

function getMacroInsightIcon(kind: MacroInsightKind) {
  if (kind === "protein") {
    return insightProteinIcon;
  }

  if (kind === "carbs") {
    return insightCarbsIcon;
  }

  if (kind === "fat") {
    return insightFatIcon;
  }

  return insightLightbulb;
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
  const iconSource = getMacroInsightIcon(insight.kind);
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
  }, [insight.kind, opacity, translateX, translateY]);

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
          backgroundColor: palette.card,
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
        <Image
          accessibilityIgnoresInvertColors
          resizeMode="contain"
          source={iconSource}
          style={darkStyles.topInsightIconImage}
        />
      </View>
      <View style={darkStyles.streakContent}>
        <Text
          ellipsizeMode="tail"
          numberOfLines={1}
          style={[darkStyles.streakTitle, { color: theme.text }]}
        >
          {t(insight.messageKey)}
        </Text>
        <Text
          ellipsizeMode="tail"
          numberOfLines={1}
          style={[darkStyles.streakSubtitle, { color: theme.mutedText }]}
        >
          {t("today.insight")}
        </Text>
      </View>
      <View style={darkStyles.streakActionRow}>
        <View
          style={[
            darkStyles.streakBadge,
            {
              backgroundColor: theme.isDark ? `${palette.icon}24` : `${palette.icon}14`,
              borderColor: `${palette.icon}55`,
            },
          ]}
        >
          <Text style={[darkStyles.streakBadgeText, { color: palette.icon }]}>
            {t(insight.badgeKey)}
          </Text>
        </View>
        <Pressable
          accessibilityLabel="Dismiss macro insight"
          accessibilityRole="button"
          hitSlop={8}
          onPress={dismissWithAnimation}
          style={({ pressed }) => [
            darkStyles.streakDismissButton,
            { backgroundColor: theme.chipBackground },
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
  const visibleGlassCount = Math.min(8, glassGoal);
  const filledGlassCount = Math.min(visibleGlassCount, Math.round(stats.glasses));

  if (!isUnlocked) {
    return (
      <View
        style={[
          darkStyles.waterPreviewCard,
          darkStyles.waterPreviewLockedCard,
          { backgroundColor: palette.card, borderColor: theme.today.waterBorder },
          nativeShadowColor(palette.shadow),
        ]}
      >
        <View style={darkStyles.waterSplashLayer}>
          <Image
            accessibilityIgnoresInvertColors
            resizeMode="contain"
            source={waterSplashBg}
            style={[
              darkStyles.waterSplashImage,
              { opacity: theme.isDark ? 0.26 : 0.44 },
            ]}
          />
        </View>
        <View style={[darkStyles.waterPreviewIconBubble, { backgroundColor: palette.iconBg }]}>
          <Image
            accessibilityIgnoresInvertColors
            resizeMode="contain"
            source={waterDrop}
            style={darkStyles.waterDropImage}
          />
        </View>
        <View style={darkStyles.waterPreviewTextGroup}>
          <Text style={[darkStyles.cardTitle, { color: theme.today.textPrimary }]}>
            {t("today.waterIntake")}
          </Text>
          <Text numberOfLines={2} style={[darkStyles.waterText, { color: theme.today.textSecondary }]}>
            {t("today.unlockHydration")}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({ pathname: "/settings", params: { panel: "goals" } })
          }
          style={({ pressed }) => [
            darkStyles.previewActionButton,
            { backgroundColor: theme.primary },
            pressed && darkStyles.quickPressed,
          ]}
        >
          <Text style={darkStyles.previewActionText}>{t("today.unlock")}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => [
        darkStyles.waterPreviewCard,
        { backgroundColor: palette.card, borderColor: theme.today.waterBorder },
        nativeShadowColor(palette.shadow),
        pressed && darkStyles.quickPressed,
      ]}
    >
      <View style={darkStyles.waterSplashLayer}>
        <Image
          accessibilityIgnoresInvertColors
          resizeMode="contain"
          source={waterSplashBg}
          style={[
            darkStyles.waterSplashImage,
            { opacity: theme.isDark ? 0.3 : 0.5 },
          ]}
        />
      </View>
      <View style={darkStyles.waterPreviewMainRow}>
        <View style={[darkStyles.waterPreviewIconBubble, { backgroundColor: palette.iconBg }]}>
          <Image
            accessibilityIgnoresInvertColors
            resizeMode="contain"
            source={waterDrop}
            style={darkStyles.waterDropImage}
          />
        </View>
        <View style={darkStyles.waterPreviewTextGroup}>
          <Text style={[darkStyles.cardTitle, { color: theme.today.textPrimary }]}>
            {t("today.waterIntake")}
          </Text>
          <Text
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            numberOfLines={1}
            style={[darkStyles.waterPreviewAmount, { color: theme.today.textPrimary }]}
          >
            <Text style={{ color: palette.icon }}>{Math.round(stats.totalMl)}</Text>
            {` / ${stats.goalMl} ml`}
          </Text>
          <Text style={[darkStyles.waterText, { color: theme.today.textSecondary }]}>
            {round(stats.glasses)} of {glassGoal} glasses
          </Text>
        </View>
      <View style={darkStyles.previewChevronGroup}>
        <Text style={[darkStyles.swipeHint, { color: theme.today.textSecondary }]}>
          {t("today.swipeLeftToView")}
        </Text>
        <Ionicons color={palette.icon} name="chevron-forward" size={25} />
        <Text style={[darkStyles.previewChevron, { color: theme.primary }]}>
          ›
        </Text>
      </View>
      </View>
      <View style={darkStyles.waterPreviewProgressArea}>
        <View style={[darkStyles.waterPreviewProgressTrack, { backgroundColor: palette.soft }]}>
          <View
            style={[
              darkStyles.waterPreviewProgressFill,
              { backgroundColor: palette.icon, width: `${Math.min(100, Math.max(0, stats.progressPercent))}%` },
            ]}
          />
        </View>
        <View style={darkStyles.waterPreviewDots}>
          {Array.from({ length: visibleGlassCount }).map((_, index) => (
            <View
              key={`water-preview-dot-${index}`}
              style={[
                darkStyles.waterPreviewDot,
                {
                  backgroundColor:
                    index < filledGlassCount ? palette.icon : palette.soft,
                  borderColor:
                    index < filledGlassCount ? palette.icon : palette.border,
                },
              ]}
            />
          ))}
        </View>
      </View>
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
            { backgroundColor: theme.primary },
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
        <Text style={[darkStyles.waterAmount, { color: theme.text }]}>
          {formatWaterAmount(stats.totalMl, unit)}
        </Text>
        <Text style={[darkStyles.waterText, { color: theme.mutedText }]}>
          {round(stats.glasses)} of {goal} glasses - {stats.progressPercent}%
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
              backgroundColor: theme.primary,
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
                    ? theme.primary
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
                {nextUnit}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={darkStyles.quickWaterRow}>
        <WaterQuickButton label="250 ml" onPress={() => onAddWater(250)} />
        <WaterQuickButton label="500 ml" onPress={() => onAddWater(500)} />
        <WaterQuickButton label="1 glass" onPress={() => onAddWater(250)} />
      </View>
      <View style={darkStyles.cardHeaderRow}>
        <Text style={[darkStyles.waterTip, { color: theme.mutedText }]}>
          {hydrationTip}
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
            Undo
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
          No water logged yet today.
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
    return "Great hydration today.";
  }

  if (progress >= 0.75) {
    return "Almost there.";
  }

  if (progress >= 0.4) {
    return "You're on track.";
  }

  return "You're a bit behind. Drink a glass now.";
}

function QuickAction({
  icon,
  label,
  onPress,
  subtitle,
  tone,
}: {
  icon: QuickActionIconName;
  label: string;
  onPress: () => void;
  subtitle: string;
  tone: TodayAccentTone;
}) {
  const theme = useAppTheme();
  const palette = getTodayAccentPalette(theme, tone);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        darkStyles.quickButton,
        {
          backgroundColor: palette.card,
          borderColor: palette.border,
        },
        nativeShadowColor(palette.shadow),
        pressed && darkStyles.quickPressed,
      ]}
    >
      <View style={[darkStyles.quickIconWell, { backgroundColor: palette.iconBg }]}>
        <Ionicons color={palette.icon} name={icon} size={21} />
      </View>
      <View style={darkStyles.quickTextGroup}>
        <Text adjustsFontSizeToFit minimumFontScale={0.88} numberOfLines={1} style={[darkStyles.quickButtonText, { color: theme.today.textPrimary }]}>
          {label}
        </Text>
        <Text numberOfLines={1} style={[darkStyles.quickButtonSubtitle, { color: theme.today.textSecondary }]}>
          {subtitle}
        </Text>
      </View>
      <Ionicons color={palette.icon} name="chevron-forward" size={18} />
    </Pressable>
  );
}

function DarkEmptyState({
  message,
  title,
}: {
  message: string;
  title: string;
}) {
  const theme = useAppTheme();

  return (
    <View
      style={[
        darkStyles.emptyState,
      ]}
    >
      <Text style={[darkStyles.emptyTitle, { color: theme.text }]}>
        {title}
      </Text>
      <Text style={[darkStyles.emptyMessage, { color: theme.mutedText }]}>
        {message}
      </Text>
    </View>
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
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 6,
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
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
  },
  headerStatsRow: {
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  pageDots: {
    position: "absolute",
    right: 0,
    bottom: 8,
    left: 0,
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
  headerLabel: {
    color: "#E2E8F0",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 0,
  },
  tokenBar: {
    borderColor: "#26344A",
    backgroundColor: "#111A29",
  },
  tokenText: {
    color: "#E5E7EB",
  },
  mainCard: {
    ...cardShadow,
    borderWidth: 1,
    borderColor: "#1F2A44",
    borderRadius: 26,
    backgroundColor: "#101827",
    overflow: "hidden",
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    position: "relative",
  },
  calorieDetailButton: {
    gap: 13,
    borderRadius: 22,
  },
  calorieHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    zIndex: 1,
  },
  calorieNumberRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
  },
  bigCalories: {
    color: "#F8FAFC",
    fontSize: 44,
    fontWeight: "900",
    lineHeight: 48,
  },
  goalSlash: {
    marginBottom: 6,
    color: "#94A3B8",
    fontSize: 21,
    fontWeight: "900",
  },
  remainingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
  },
  remainingIcon: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  remainingText: {
    color: "#86EFAC",
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 20,
  },
  overText: {
    color: "#FDBA74",
  },
  trendBubble: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    ...platformShadow("0px 8px 14px rgba(2, 6, 23, 0.10)", {
      shadowColor: "#020617",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.1,
      shadowRadius: 14,
      elevation: 3,
    }),
  },
  ringAndMacros: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    zIndex: 1,
  },
  ringCalories: {
    color: "#F8FAFC",
    fontSize: 34,
  },
  ringLabel: {
    color: "#94A3B8",
  },
  macroPanel: {
    flex: 1,
    minWidth: 154,
    gap: 7,
  },
  macroRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 42,
  },
  macroHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    width: "100%",
  },
  macroLabel: {
    flex: 1,
    flexShrink: 0,
    minWidth: 52,
    color: "#E2E8F0",
    fontSize: 13,
    fontWeight: "800",
  },
  macroValue: {
    flexShrink: 0,
    minWidth: 76,
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "right",
  },
  macroIconBubble: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 15,
  },
  macroContent: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  macroTrack: {
    alignSelf: "stretch",
    height: 8,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "#243047",
    width: "100%",
  },
  macroFillClip: {
    height: "100%",
    borderRadius: 999,
    overflow: "hidden",
  },
  macroPercent: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 13,
  },
  dashboardStatsDivider: {
    height: 1,
    opacity: 0.9,
    marginTop: 2,
  },
  dashboardStatsRow: {
    minHeight: 92,
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-between",
    gap: 0,
    paddingTop: 2,
  },
  dashboardStatItem: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  dashboardStatSeparator: {
    width: 1,
    alignSelf: "center",
    height: 62,
    opacity: 0.9,
  },
  dashboardStatIconBubble: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  dashboardStatTextGroup: {
    alignItems: "center",
    gap: 2,
    minWidth: 0,
  },
  dashboardStatLabel: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 14,
    minHeight: 28,
    textAlign: "center",
  },
  dashboardStatValueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 3,
    minWidth: 0,
  },
  dashboardStatValue: {
    color: "#F8FAFC",
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 28,
    textAlign: "center",
  },
  dashboardStatUnit: {
    fontSize: 11,
    fontWeight: "900",
  },
  summaryGood: {
    color: "#86EFAC",
  },
  summaryWarning: {
    color: "#FDBA74",
  },
  streakCard: {
    ...cardShadow,
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 9,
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
    gap: 14,
    borderWidth: 1,
    borderColor: "#1F2A44",
    borderRadius: 16,
    backgroundColor: "#101827",
    padding: 16,
  },
  waterPreviewCard: {
    minHeight: 140,
    gap: 8,
    borderWidth: 1,
    borderColor: "#1F2A44",
    borderRadius: 24,
    backgroundColor: "#101827",
    overflow: "hidden",
    paddingHorizontal: 16,
    paddingVertical: 14,
    ...platformShadow("0px 8px 16px rgba(2, 6, 23, 0.09)", {
      shadowColor: "#020617",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.09,
      shadowRadius: 16,
      elevation: 2,
    }),
  },
  waterPreviewLockedCard: {
    minHeight: 86,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  waterPreviewMainRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    zIndex: 1,
  },
  waterPreviewIconBubble: {
    width: 54,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(47, 107, 255, 0.18)",
    borderRadius: 27,
    ...platformShadow("0px 5px 9px rgba(47, 107, 255, 0.12)", {
      shadowColor: "#2F6BFF",
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: 0.12,
      shadowRadius: 9,
      elevation: 2,
    }),
    zIndex: 1,
  },
  waterDropImage: {
    width: 34,
    height: 34,
  },
  waterSplashLayer: {
    position: "absolute",
    right: -34,
    bottom: -14,
    width: 226,
    height: 136,
    pointerEvents: "none",
  },
  waterSplashImage: {
    width: "100%",
    height: "100%",
  },
  waterPreviewTextGroup: {
    flex: 1,
    minWidth: 0,
    gap: 3,
    zIndex: 1,
  },
  waterPreviewAmount: {
    fontSize: 29,
    fontWeight: "900",
    lineHeight: 34,
  },
  previewActionButton: {
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    paddingHorizontal: 14,
  },
  previewActionText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  previewChevronGroup: {
    width: 76,
    alignItems: "flex-end",
    gap: 1,
    paddingTop: 4,
    zIndex: 1,
  },
  swipeHint: {
    textAlign: "right",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 15,
  },
  previewChevron: {
    display: "none",
  },
  waterPreviewProgressArea: {
    gap: 8,
    paddingLeft: 60,
    paddingRight: 92,
    zIndex: 1,
  },
  waterPreviewProgressTrack: {
    height: 9,
    overflow: "hidden",
    borderRadius: 999,
  },
  waterPreviewProgressFill: {
    height: "100%",
    borderRadius: 999,
  },
  waterPreviewDots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  waterPreviewDot: {
    width: 14,
    height: 14,
    borderWidth: 1,
    borderRadius: 999,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  cardTitle: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "900",
  },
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
    minHeight: 34,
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
    minHeight: 42,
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
    minHeight: 34,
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
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 10,
    rowGap: 9,
  },
  quickButton: {
    minHeight: 70,
    flexGrow: 1,
    flexBasis: "47%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 17,
    backgroundColor: "#1E293B",
    paddingHorizontal: 10,
    ...platformShadow("0px 6px 13px rgba(2, 6, 23, 0.07)", {
      shadowColor: "#020617",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.07,
      shadowRadius: 13,
      elevation: 2,
    }),
  },
  quickIconWell: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
  },
  quickTextGroup: {
    flex: 1,
    minWidth: 0,
    gap: 3,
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
  quickButtonText: {
    color: "#E2E8F0",
    fontSize: 15,
    fontWeight: "900",
  },
  quickButtonSubtitle: {
    fontSize: 12,
    fontWeight: "700",
  },
  foodsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: -2,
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

const styles = StyleSheet.create({
  tokenBar: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 7,
    borderWidth: 1,
    borderColor: "#DADDD4",
    borderRadius: 999,
    backgroundColor: "#F7FAFF",
    paddingLeft: 10,
    paddingRight: 0,
    ...platformShadow("0px 4px 8px rgba(2, 6, 23, 0.08)", {
      shadowColor: "#020617",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 2,
    }),
  },
  tokenPillPressed: {
    opacity: 0.85,
  },
  tokenText: {
    color: "#1E1F24",
    fontSize: 13,
    fontWeight: "900",
  },
  tokenCoin: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
  },
  tokenButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    marginRight: -1,
    borderRadius: 18,
    backgroundColor: "#2563eb",
    ...platformShadow("0px 4px 7px rgba(37, 99, 235, 0.22)", {
      shadowColor: "#2563eb",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.22,
      shadowRadius: 7,
      elevation: 3,
    }),
  },
  tokenButtonPressed: {
    opacity: 0.82,
  },
  hero: {
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    padding: 20,
    ...platformShadow("0px 6px 16px rgba(30, 31, 36, 0.06)", {
      shadowColor: "#1E1F24",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.06,
      shadowRadius: 16,
      elevation: 2,
    }),
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  eyebrow: {
    color: "#2E7D57",
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  title: {
    marginTop: 8,
    color: "#1E1F24",
    fontSize: 36,
    fontWeight: "900",
  },
  subtitle: {
    marginTop: 6,
    color: "#6B6F76",
    fontSize: 15,
  },
  ringSection: {
    marginTop: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
  },
  ringWrap: {
    alignItems: "center",
    justifyContent: "center",
    ...platformShadow("0px 12px 22px rgba(47, 107, 255, 0.20)", {
      shadowColor: "#2F6BFF",
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.2,
      shadowRadius: 22,
      elevation: 3,
    }),
  },
  ringCenter: {
    position: "absolute",
    alignItems: "center",
    gap: 1,
    justifyContent: "center",
  },
  ringCalories: {
    color: "#151922",
    fontSize: 34,
    fontWeight: "900",
    letterSpacing: 0,
    lineHeight: 39,
  },
  ringLabel: {
    color: "#626A73",
    fontSize: 13,
    fontWeight: "700",
  },
  goalDetails: {
    flex: 1,
    gap: 4,
  },
  goalLabel: {
    color: "#6B6F76",
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  goalValue: {
    color: "#1E1F24",
    fontSize: 22,
    fontWeight: "900",
  },
  overGoalText: {
    color: "#B95C3A",
    fontSize: 14,
    fontWeight: "900",
  },
  status: {
    marginTop: 10,
    color: "#2E7D57",
    fontSize: 15,
    fontWeight: "800",
  },
  statusOver: {
    color: "#B95C3A",
  },
  stats: {
    flexDirection: "row",
    gap: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    color: "#1E1F24",
    fontSize: 20,
    fontWeight: "900",
  },
  count: {
    minWidth: 32,
    borderRadius: 16,
    backgroundColor: "#E6F1EA",
    color: "#2E7D57",
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 5,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "800",
  },
});
