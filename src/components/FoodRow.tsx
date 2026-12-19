import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ComponentProps, useEffect, useRef } from "react";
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

function getFoodAvatar(name: string) {
  const normalizedName = name.toLowerCase();

  if (
    normalizedName.includes("water") ||
    normalizedName.includes("milk") ||
    normalizedName.includes("juice")
  ) {
    return "🥛";
  }

  if (
    normalizedName.includes("rice") ||
    normalizedName.includes("pasta") ||
    normalizedName.includes("oat")
  ) {
    return "🍚";
  }

  if (
    normalizedName.includes("chicken") ||
    normalizedName.includes("beef") ||
    normalizedName.includes("tuna")
  ) {
    return "🍗";
  }

  if (
    normalizedName.includes("apple") ||
    normalizedName.includes("banana") ||
    normalizedName.includes("fruit")
  ) {
    return "🍎";
  }

  if (normalizedName.includes("egg")) {
    return "🥚";
  }

  if (
    normalizedName.includes("salad") ||
    normalizedName.includes("vegetable")
  ) {
    return "🥗";
  }

  return "🍽️";
}

function formatMacro(value?: number) {
  return Math.round(Number(value ?? 0) * 10) / 10;
}

type FoodIconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

function getFoodIcon(name: string): FoodIconName {
  const normalizedName = name.toLowerCase();

  if (
    normalizedName.includes("water") ||
    normalizedName.includes("milk") ||
    normalizedName.includes("juice")
  ) {
    return "cup-water";
  }

  if (
    normalizedName.includes("rice") ||
    normalizedName.includes("pasta") ||
    normalizedName.includes("oat")
  ) {
    return "rice";
  }

  if (
    normalizedName.includes("chicken") ||
    normalizedName.includes("beef") ||
    normalizedName.includes("tuna")
  ) {
    return "food-drumstick-outline";
  }

  if (
    normalizedName.includes("apple") ||
    normalizedName.includes("banana") ||
    normalizedName.includes("fruit")
  ) {
    return "food-apple-outline";
  }

  if (normalizedName.includes("egg")) {
    return "egg-outline";
  }

  if (
    normalizedName.includes("salad") ||
    normalizedName.includes("vegetable")
  ) {
    return "leaf";
  }

  return "silverware-fork-knife";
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
  const rowTheme = isDark
    ? {
        avatar: theme.today.cardGreenIconBg,
        avatarIcon: theme.today.foodIconGreen,
        border: theme.today.foodCardBorder,
        carbs: theme.today.accentBlue,
        carbsChip: theme.today.macroCarbsBg,
        calories: theme.today.caloriesGreen,
        card: theme.today.foodCardBg,
        fat: theme.today.accentOrange,
        fatChip: theme.today.macroFatBg,
        macro: theme.today.textSecondary,
        macroDivider: theme.textTertiary,
        menu: theme.today.menuDots,
        menuBackground: theme.today.menuBg,
        muted: theme.today.textSecondary,
        protein: theme.today.caloriesGreen,
        proteinChip: theme.today.macroProteinBg,
        shadowOpacity: 0.02,
        text: theme.today.textPrimary,
        valueText: theme.today.textPrimary,
      }
    : {
        avatar: theme.today.cardGreenIconBg,
        avatarIcon: theme.today.foodIconGreen,
        border: theme.today.foodCardBorder,
        carbs: theme.today.accentBlue,
        carbsChip: theme.today.macroCarbsBg,
        calories: theme.today.caloriesGreen,
        card: theme.today.foodCardBg,
        fat: theme.today.accentOrange,
        fatChip: theme.today.macroFatBg,
        macro: theme.today.textSecondary,
        macroDivider: theme.textTertiary,
        menu: theme.today.menuDots,
        menuBackground: theme.today.menuBg,
        muted: theme.today.textSecondary,
        protein: theme.today.caloriesGreen,
        proteinChip: theme.today.macroProteinBg,
        shadowOpacity: 0.055,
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
      duration: 220,
      toValue: 1,
      useNativeDriver: true,
    }).start();
  }, [entrance]);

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
          backgroundColor: theme.danger,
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
          <View style={[styles.avatar, { backgroundColor: rowTheme.avatar }]}>
            <MaterialCommunityIcons
              color={rowTheme.avatarIcon}
              name={getFoodIcon(entry.name)}
              size={32}
            />
          </View>
          <View style={styles.nameGroup}>
            <Text
              ellipsizeMode="tail"
              numberOfLines={1}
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
                Logged serving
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
          <View style={styles.trailing}>
            <View style={styles.calorieGroup}>
              <Text style={[styles.calories, { color: rowTheme.calories }]}>
                {entry.calories}
              </Text>
              <Text
                style={[styles.calorieLabel, { color: rowTheme.muted }]}
              >
                cal
              </Text>
            </View>
            {canShowActions ? (
              <Pressable
                accessibilityLabel="Food actions"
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
    borderRadius: 24,
    marginBottom: 12,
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
  row: {
    minHeight: 92,
    borderWidth: 1,
    borderRadius: 0,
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
    minHeight: 92,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 14,
    paddingRight: 12,
    paddingVertical: 12,
  },
  rowPressed: {
    opacity: 0.82,
  },
  avatar: {
    width: 58,
    height: 58,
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
    gap: 5,
    minWidth: 0,
  },
  macroChip: {
    minHeight: 22,
    maxWidth: 58,
    justifyContent: "center",
    borderRadius: 999,
    paddingHorizontal: 7,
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
    minWidth: 96,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
    marginLeft: 2,
  },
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
    fontSize: 26,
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
