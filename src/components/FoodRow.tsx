import { FoodIcon } from '@/src/icons/FoodIcon';
import { useReducedMotion } from 'react-native-reanimated';
import { useLanguage } from '@/src/context/LanguageContext';
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useRef } from "react";
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { PressableScale } from "@/src/components/PressableScale";
import { useAppTheme } from "@/src/theme/appTheme";
import { FoodEntry } from "@/src/types";

type FoodRowProps = {
  deleteMode?: "swipe" | "actions" | "none";
  entry: FoodEntry;
  onDelete?: (entry: FoodEntry) => void;
  onEdit?: (entry: FoodEntry) => void;
  onOpenActions?: (entry: FoodEntry) => void;
  onSwipeEnd?: () => void;
  onSwipeStart?: () => void;
  variant?: "light" | "dark";
};

function formatMacro(value?: number) {
  return Math.round(Number(value ?? 0) * 10) / 10;
}

export function FoodRow({
  deleteMode = "swipe",
  entry,
  onDelete,
  onEdit,
  onOpenActions,
  onSwipeEnd,
  onSwipeStart,
  variant = "light",
}: FoodRowProps) {
  const theme = useAppTheme();
  const isDark = variant === "dark" || theme.isDark;
  const { t } = useLanguage();
  const reducedMotion = useReducedMotion();
  const accent = entry.source === "barcode" ? "#4585E7"
    : entry.source === "meal_photo" ? "#1AA982"
    : entry.source === "custom" ? "#9765DA" : "#E6A13C";
  // Compare energy from macros only. Keep the logged calorie total independent.
  const nutrients = [
    { label: "P", value: entry.protein, factor: 4, color: isDark ? "#97C8FF" : "#275FBE" },
    { label: "C", value: entry.carbs, factor: 4, color: isDark ? "#79E7B6" : "#087454" },
    { label: "F", value: entry.fat, factor: 9, color: isDark ? "#FFC483" : "#B85A12" },
  ];
  const segments = nutrients.filter(({ value }) => Number.isFinite(value) && (value ?? 0) > 0);
  const canSwipeDelete = deleteMode === "swipe" && Boolean(onDelete);
  const canShowActions = deleteMode === "actions" && Boolean(onOpenActions);
  const translateX = useRef(new Animated.Value(0)).current;
  const entrance = useRef(new Animated.Value(0)).current;
  const isOpen = useRef(false);
  const quantityLabel =
    entry.quantity ??
    (entry.quantityValue && entry.unit
      ? `${entry.quantityValue} ${entry.unit}`
      : undefined);
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) =>
        Math.abs(gestureState.dx) > 12 &&
        Math.abs(gestureState.dx) > Math.abs(gestureState.dy),
      onMoveShouldSetPanResponderCapture: (_, gestureState) =>
        Math.abs(gestureState.dx) > 12 &&
        Math.abs(gestureState.dx) > Math.abs(gestureState.dy),
      onPanResponderGrant: () => {
        onSwipeStart?.();
      },
      onPanResponderMove: (_, gestureState) => {
        const nextX = Math.max(
          Math.min(gestureState.dx + (isOpen.current ? -96 : 0), 0),
          -96,
        );
        translateX.setValue(nextX);
      },
      onPanResponderRelease: (_, gestureState) => {
        const shouldOpen =
          gestureState.dx < -38 || (isOpen.current && gestureState.dx < 28);

        isOpen.current = shouldOpen;
        Animated.spring(translateX, {
          toValue: shouldOpen ? -96 : 0,
          useNativeDriver: true,
        }).start(() => {
          onSwipeEnd?.();
        });
      },
      onPanResponderTerminate: () => {
        onSwipeEnd?.();
      },
    }),
  ).current;

  useEffect(() => {
    Animated.timing(entrance, {
      duration: reducedMotion ? 0 : 200,
      toValue: 1,
      useNativeDriver: true,
    }).start();
  }, [entrance, reducedMotion]);

  const entranceTranslateY = entrance.interpolate({
    inputRange: [0, 1],
    outputRange: [10, 0],
  });

  function closeSwipe() {
    isOpen.current = false;
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: true,
    }).start(() => {
      onSwipeEnd?.();
    });
  }

  function handleDelete() {
    closeSwipe();
    onDelete?.(entry);
  }

  return (
    <Animated.View
      style={[
        styles.swipeContainer,
        {
          backgroundColor: canSwipeDelete ? theme.danger : theme.today.foodCardBg,
          opacity: entrance,
          transform: [{ translateY: entranceTranslateY }],
        },
      ]}>
      {canSwipeDelete ? (
        <Pressable
          accessibilityRole="button"
          onPress={handleDelete}
          style={({ pressed }) => [
            styles.swipeDelete,
            pressed && styles.swipeDeletePressed,
          ]}
        >
          <Text style={styles.swipeDeleteText}>Delete</Text>
        </Pressable>
      ) : null}
      <Animated.View
        style={[
          styles.row,
          {
            backgroundColor: theme.today.foodCardBg,
            borderColor: theme.today.foodCardBorder,
            transform: [{ translateX }],
          },
        ]}
        {...(canSwipeDelete ? panResponder.panHandlers : {})}
      >
        <PressableScale
          accessibilityRole="button"
          disabled={!onEdit}
          delayLongPress={260}
          onLongPress={() => {
            if (canShowActions) {
              onOpenActions?.(entry);
            }
          }}
          onPress={() => onEdit?.(entry)}
          style={styles.rowPressable}
          wrapperStyle={styles.rowPressableWrapper}
        >
          <View style={styles.top}>
            <View style={[styles.slot, { borderColor: accent + "99", backgroundColor: accent + "12" }]}>
              <FoodIcon name={entry.name} source={entry.source} size={38} />
            </View>
            <View style={styles.nameGroup}>
              <Text numberOfLines={2} style={[styles.name, { color: theme.text }]}>{entry.name}</Text>
              <Text numberOfLines={1} style={[styles.quantity, { color: theme.mutedText }]}>
                {quantityLabel || t("food.serving")}
              </Text>
            </View>
            <View style={styles.energy}>
              <Text style={[styles.calories, { color: theme.primary }]}>{entry.calories}</Text>
              <Text style={[styles.unit, { color: theme.primary }]}>kcal</Text>
            </View>
            {canShowActions && <View style={styles.menuSpace} />}
          </View>
          {segments.length > 0 && (
            <View style={styles.macroBar} accessible={false} testID="food-macro-bar">
              {segments.map(({ label, value, factor, color }) => (
                <View key={label} style={{ flex: (value ?? 0) * factor, backgroundColor: color }} />
              ))}
            </View>
          )}
          <View style={styles.stats}>
            {nutrients.map(({ label, value, color }) => (
              <Text key={label} style={[styles.statText, { color: theme.text }]}>
                <Text style={{ color, fontWeight: "800" }}>{label} </Text>
                {value == null ? "—" : `${formatMacro(value)}g`}
              </Text>
            ))}
          </View>
        </PressableScale>
        {canShowActions && (
          <Pressable
            accessibilityLabel={t("food.options")}
            accessibilityRole="button"
            onPress={() => onOpenActions?.(entry)}
            style={({ pressed }) => [styles.menuButton, pressed && styles.rowPressed]}
          >
            <MaterialCommunityIcons name="dots-horizontal" size={21} color={theme.mutedText} />
          </Pressable>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  swipeContainer: {
    overflow: "hidden",
    borderRadius: 16,
    marginBottom: 2,
  },
  swipeDelete: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    width: 96,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#C2413A",
  },
  swipeDeletePressed: {
    backgroundColor: "#9F332E",
  },
  swipeDeleteText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  row: { borderRadius: 16, borderWidth: 1, borderBottomWidth: 3 },
  rowPressableWrapper: { width: "100%" },
  rowPressable: { paddingHorizontal: 12, paddingTop: 9, paddingBottom: 10, gap: 8 },
  top: { flexDirection: "row", gap: 8, alignItems: "center" },
  slot: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderBottomWidth: 2,
    alignItems: "center", justifyContent: "center" },
  nameGroup: { flex: 1, gap: 3, minWidth: 0 },
  name: { fontSize: 16, fontWeight: "800", lineHeight: 20 },
  quantity: { fontSize: 13, fontWeight: "500" },
  energy: { flexDirection: "row", alignItems: "baseline", gap: 3 },
  calories: { fontSize: 20, fontWeight: "800", fontVariant: ["tabular-nums"] },
  unit: { fontSize: 11, fontWeight: "600" },
  macroBar: { flexDirection: "row", height: 5, borderRadius: 3, overflow: "hidden", gap: 2 },
  stats: { flexDirection: "row", flexWrap: "wrap", rowGap: 4 },
  statText: { flexGrow: 1, flexBasis: "33%", textAlign: "center", fontSize: 12,
    fontWeight: "600", fontVariant: ["tabular-nums"] },
  menuSpace: { width: 28 },
  menuButton: { position: "absolute", end: 2, top: 9, width: 44, height: 44,
    alignItems: "center", justifyContent: "center" },
  rowPressed: { opacity: 0.72 },
});
