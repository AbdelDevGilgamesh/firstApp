import { FoodIcon } from '@/src/icons/FoodIcon';
import { useReducedMotion } from 'react-native-reanimated';
import { useLanguage } from '@/src/context/LanguageContext';
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useRef } from "react";
import {
  Animated,
  PanResponder,
  useWindowDimensions,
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
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < 370 || fontScale > 1.15;
  const { t } = useLanguage();
  const reducedMotion = useReducedMotion();
  const rowTheme = {
        border: theme.today.foodCardBorder,
        carbs: theme.primary,
        carbsChip: theme.primarySoft,
        calories: theme.today.caloriesGreen,
        card: theme.today.foodCardBg,
        fat: theme.today.accentOrange,
        fatChip: theme.today.macroFatBg,
        macro: theme.today.textSecondary,
        macroDivider: theme.textTertiary,
        menu: theme.today.menuDots,
        menuBackground: theme.today.menuBg,
        muted: theme.today.textSecondary,
        protein: theme.today.accentBlue,
        proteinChip: theme.today.cardBlueIconBg,
        shadowOpacity: isDark ? 0.02 : 0.04,
        text: theme.today.textPrimary,
        valueText: theme.today.textPrimary,
      };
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
          backgroundColor: canSwipeDelete ? theme.danger : rowTheme.card,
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
            backgroundColor: rowTheme.card,
            borderColor: rowTheme.border,
            shadowColor: theme.shadow,
            shadowOpacity: rowTheme.shadowOpacity,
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
          <View style={[styles.foodSlot, {
            backgroundColor: isDark ? "#2D403C" : "#FFF6DC",
            borderColor: isDark ? "#95774D" : "#F0D6A2",
          }]}>
            <FoodIcon name={entry.name} source={entry.source} size={39} />
            <MaterialCommunityIcons name="star-four-points" size={15} color={isDark ? "#FFD973" : "#DE9225"}
              style={{ position: "absolute", top: -5, left: -4 }} />
          </View>
          <View style={styles.nameGroup}>
            <Text
              ellipsizeMode="tail"
              numberOfLines={narrow ? 2 : 1}
              style={[styles.name, { color: rowTheme.text }]}
            >
              {entry.name}
            </Text>
            {quantityLabel ? (
              <Text
                numberOfLines={1}
                style={[styles.quantity, { color: rowTheme.muted }]}
              >
                {quantityLabel}
              </Text>
            ) : (
              <Text style={[styles.quantity, { color: rowTheme.muted }]}>
                {t('food.serving')}
              </Text>
            )}
            <View style={styles.macroChips}>
              <MacroChip
                backgroundColor={rowTheme.proteinChip}
                color={rowTheme.protein}
                label="P"
                textColor={rowTheme.valueText}
                value={formatMacro(entry.protein)}
              />
              <MacroChip
                backgroundColor={rowTheme.carbsChip}
                color={rowTheme.carbs}
                label="C"
                textColor={rowTheme.valueText}
                value={formatMacro(entry.carbs)}
              />
              <MacroChip
                backgroundColor={rowTheme.fatChip}
                color={rowTheme.fat}
                label="F"
                textColor={rowTheme.valueText}
                value={formatMacro(entry.fat)}
              />
            </View>
          </View>
          <View style={[styles.trailing, narrow && canShowActions && styles.trailingCompact]}>
            <View style={styles.calorieGroup}>
              <Text style={[styles.calories, { color: rowTheme.calories }]}>
                {entry.calories}
              </Text>
              <View style={styles.energyUnit}>
                <MaterialCommunityIcons name="fire" size={14} color={theme.today.accentOrange} />
                <Text style={[styles.calorieLabel, { color: rowTheme.muted }]}>cal</Text>
              </View>
            </View>
            {canShowActions ? (
              <Pressable
                accessibilityLabel={t('food.options')}
                accessibilityRole="button"
                hitSlop={10}
                onPress={(event) => {
                  event.stopPropagation();
                  onOpenActions?.(entry);
                }}
                style={({ pressed }) => [
                  styles.menuButton,
                  { backgroundColor: rowTheme.menuBackground },
                  pressed && styles.rowPressed,
                ]}
              >
                <MaterialCommunityIcons
                  color={rowTheme.menu}
                  name="dots-horizontal"
                  size={21}
                />
              </Pressable>
            ) : null}
          </View>
        </PressableScale>
      </Animated.View>
    </Animated.View>
  );
}

function MacroChip({
  backgroundColor,
  color,
  label,
  textColor,
  value,
}: {
  backgroundColor: string;
  color: string;
  label: string;
  textColor: string;
  value: number;
}) {
  return (
    <View style={[styles.macroChip, { backgroundColor }]}>
      <Text numberOfLines={1} style={[styles.macroChipText, { color: textColor }]}>
        <Text style={[styles.macroChipLabel, { color }]}>{label}</Text>
        {` ${value}g`}
      </Text>
    </View>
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
  foodSlot: {
    width: 47, height: 47, alignItems: "center", justifyContent: "center",
    borderRadius: 15, borderWidth: 1, borderBottomWidth: 3,
  },
  row: {
    minHeight: 84,
    borderWidth: 1,
    borderRadius: 0,
    borderBottomWidth: 3,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0,
    shadowRadius: 18,
    elevation: 2,
  },
  rowDark: {
    borderColor: "#253047",
    backgroundColor: "#101827",
    shadowOpacity: 0,
    elevation: 0,
  },
  rowPressableWrapper: {
    width: "100%",
  },
  rowPressable: {
    minHeight: 84,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 12,
    paddingRight: 12,
    paddingVertical: 12,
  },
  rowPressed: {
    opacity: 0.82,
  },
  avatar: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: "#F1F3EF",
  },
  avatarDark: {
    backgroundColor: "#1E293B",
  },
  avatarText: {
    fontSize: 22,
  },
  nameGroup: {
    flex: 1,
    gap: 5,
    minWidth: 0,
    marginRight: 2,
  },
  name: {
    color: "#1E1F24",
    fontSize: 16,
    fontWeight: "800",
  },
  nameDark: {
    color: "#F8FAFC",
  },
  quantity: {
    color: "#6B6F76",
    fontSize: 13,
    fontWeight: "700",
  },
  quantityDark: {
    color: "#94A3B8",
  },
  macroChips: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexWrap: "wrap",
    minWidth: 0,
  },
  macroChip: {
    minHeight: 22,

    justifyContent: "center",
    borderRadius: 999,
    paddingHorizontal: 4,
  },
  macroChipText: {
    color: "#374151",
    fontSize: 12,
    fontWeight: "800",
  },
  macroChipLabel: {
    fontWeight: "900",
  },
  trailing: {
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
    marginLeft: 2,
  },
  trailingCompact: { flexDirection: "column", alignItems: "flex-end", gap: 2 },
  energyUnit: { flexDirection: "row", alignItems: "center", gap: 2 },
  calorieGroup: {
    minWidth: 50,
    alignItems: "flex-end",
  },
  menuButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: "rgba(104, 110, 103, 0.11)",
  },
  menuText: {
    color: "#6B6F76",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 20,
  },
  menuTextDark: {
    color: "#94A3B8",
  },
  calories: {
    color: "#2E7D57",
    fontSize: 22,
    fontWeight: "800",
  },
  caloriesDark: {
    color: "#7DD3FC",
  },
  calorieLabel: {
    marginTop: -2,
    color: "#6B6F76",
    fontSize: 12,
    fontWeight: "800",
  },
  calorieLabelDark: {
    color: "#94A3B8",
  },
});
