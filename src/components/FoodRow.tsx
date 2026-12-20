import Svg, { Path } from 'react-native-svg';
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
  const isDark = variant === "dark";
  const { t } = useLanguage();
  const reducedMotion = useReducedMotion();
  const accent = entry.source === "barcode" ? "#4585E7"
    : entry.source === "meal_photo" ? "#1AA982"
    : entry.source === "custom" ? "#9765DA" : "#E6A13C";
  const nutrients = [
    { label: "P", value: entry.protein, color: isDark ? "#97C8FF" : "#275FBE", bg: theme.today.cardBlueIconBg },
    { label: "C", value: entry.carbs, color: isDark ? "#79E7B6" : "#126A4A", bg: theme.primarySoft },
    { label: "F", value: entry.fat, color: isDark ? "#FFC483" : "#A14F12", bg: theme.today.cardOrangeIconBg },
  ];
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
            <View style={styles.emblem} pointerEvents="none">
              <Svg width={56} height={60} viewBox="0 0 56 60" style={StyleSheet.absoluteFill}>
                <Path d="M28 1L55 13V44L28 59 1 44V13Z" fill={accent} />
                <Path d="M28 4L52 15V40L28 54 4 40V15Z" fill={theme.card} />
                <Path d="M28 4L52 15V40L28 54 4 40V15Z" fill={accent} opacity={0.14} />
                <Path d="M1 13L28 1L55 13L28 7Z" fill="white" opacity={0.45} />
                <Path d="M1 44L28 55L55 44L28 59Z" fill="#291B19" opacity={0.2} />
              </Svg>
              <FoodIcon name={entry.name} source={entry.source} size={36} />
            </View>
            <View style={styles.nameGroup}>
              <Text numberOfLines={2} style={[styles.name, { color: theme.text }]}>{entry.name}</Text>
              <Text numberOfLines={1} style={[styles.quantity, { color: theme.mutedText }]}>
                {quantityLabel || t("food.serving")}
              </Text>
            </View>
            <View style={[styles.energy, {
              backgroundColor: theme.token.background, borderColor: theme.token.border,
            }]}>
              <View style={styles.energyValue}>
                <MaterialCommunityIcons name="fire" size={16} color={isDark ? "#FFB048" : "#CE6011"} />
                <Text style={[styles.calories, { color: theme.token.text }]}>{entry.calories}</Text>
              </View>
              <Text style={[styles.unit, { color: theme.token.text }]}>kcal</Text>
            </View>
            {canShowActions && <View style={styles.menuSpace} />}
          </View>
          <View style={styles.stats}>
            {nutrients.map(({ label, value, color, bg }) => (
              <View key={label} style={[styles.stat, { backgroundColor: bg, borderColor: color + "26" }]}>
                <Text style={[styles.statText, { color: theme.text }]}>
                  <Text style={{ color, fontWeight: "900" }}>{label} </Text>
                  {formatMacro(value)}g
                </Text>
              </View>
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
            <View style={[styles.menuFace, { backgroundColor: theme.chipBackground, borderColor: theme.cardBorder }]}>
              <MaterialCommunityIcons name="dots-horizontal" size={20} color={theme.text} />
            </View>
          </Pressable>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  swipeContainer: {
    overflow: "hidden",
    borderRadius: 20,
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
  row: { borderWidth: 1, borderBottomWidth: 3 },
  rowPressableWrapper: { width: "100%" },
  rowPressable: { paddingHorizontal: 12, paddingTop: 9, paddingBottom: 10, gap: 8 },
  top: { flexDirection: "row", gap: 8, alignItems: "center" },
  emblem: { width: 56, height: 60, alignItems: "center", justifyContent: "center", paddingBottom: 4 },
  nameGroup: { flex: 1, gap: 3, minWidth: 0 },
  name: { fontSize: 16, fontWeight: "800", lineHeight: 20 },
  quantity: { fontSize: 13, fontWeight: "500" },
  energy: { alignItems: "center", borderRadius: 13, paddingHorizontal: 6, paddingVertical: 4,
    borderWidth: 1, borderBottomWidth: 2, minWidth: 60 },
  energyValue: { flexDirection: "row", alignItems: "center", gap: 2 },
  calories: { fontSize: 17, fontWeight: "900", fontVariant: ["tabular-nums"] },
  unit: { fontSize: 10, fontWeight: "700" },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  stat: { flexGrow: 1, flexBasis: "30%", alignItems: "center", justifyContent: "center",
    borderRadius: 9, borderWidth: 1, minHeight: 26, paddingVertical: 3 },
  statText: { fontSize: 12, fontWeight: "700", fontVariant: ["tabular-nums"] },
  menuSpace: { width: 34 },
  menuButton: { position: "absolute", end: 6, top: 17, width: 44, height: 44,
    alignItems: "center", justifyContent: "center" },
  menuFace: { width: 32, height: 32, borderRadius: 11, borderBottomWidth: 2,
    alignItems: "center", justifyContent: "center" },
  rowPressed: { opacity: 0.72 },
});
