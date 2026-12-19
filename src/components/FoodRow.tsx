import { FoodThumbnail } from './FoodVisuals';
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
  const rowTheme = {
        avatar: theme.today.cardGreenIconBg,
        avatarIcon: theme.today.foodIconGreen,
        border: theme.today.foodCardBorder,
        carbs: theme.primary,
        carbsChip: "transparent",
        calories: theme.primary,
        card: theme.today.foodCardBg,
        fat: theme.today.accentOrange,
        fatChip: "transparent",
        macro: theme.today.textSecondary,
        macroDivider: theme.textTertiary,
        menu: theme.today.menuDots,
        menuBackground: theme.today.menuBg,
        muted: theme.today.textSecondary,
        protein: theme.today.accentBlue,
        proteinChip: "transparent",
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
          backgroundColor: 'transparent',
          opacity: entrance,
          transform: [{ translateY: entranceTranslateY }],
        },
      ]}>
      {canSwipeDelete ? (
        <Animated.View style={[styles.swipeDelete, { opacity: translateX.interpolate({
          inputRange: [-10, 0], outputRange: [1, 0], extrapolate: 'clamp',
        }) }]}>
        <Pressable
          accessibilityRole="button"
          onPress={handleDelete}
          style={({ pressed }) => [
            { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
            pressed && styles.swipeDeletePressed,
          ]}
        >
          <Text style={styles.swipeDeleteText}>Delete</Text>
        </Pressable>
        </Animated.View>
      ) : null}
      <Animated.View
        style={[
          styles.row,
          {
            backgroundColor: theme.card,
            borderColor: rowTheme.border,
            shadowColor: theme.shadow,
            shadowOpacity: 0,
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
          <FoodThumbnail name={entry.name} category="" size={46} />
          <View style={styles.nameGroup}>
            <Text
              ellipsizeMode="tail"
              numberOfLines={2}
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
                color={rowTheme.muted}
                label="P"
                textColor={rowTheme.valueText}
                value={formatMacro(entry.protein)}
              />
              <MacroChip
                backgroundColor={rowTheme.carbsChip}
                color={rowTheme.muted}
                label="C"
                textColor={rowTheme.valueText}
                value={formatMacro(entry.carbs)}
              />
              <MacroChip
                backgroundColor={rowTheme.fatChip}
                color={rowTheme.muted}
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
    borderRadius: 15,
    marginBottom: 0,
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
    fontWeight: "600",
  },
  row: {
    minHeight: 78,
    borderWidth: 1,
    borderRadius: 15,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0,
    shadowRadius: 18,
    elevation: 0,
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
    minHeight: 80,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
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
    fontWeight: "600",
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
    paddingHorizontal: 0,
  },
  macroChipText: {
    color: "#374151",
    fontSize: 12,
    fontWeight: "600",
  },
  macroChipLabel: {
    fontWeight: "600",
  },
  trailing: {
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
    marginLeft: 2,
  },
  calorieGroup: {
    minWidth: 40,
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
    fontWeight: "600",
    lineHeight: 20,
  },
  menuTextDark: {
    color: "#94A3B8",
  },
  calories: {
    color: "#2E7D57",
    fontSize: 20,
    fontWeight: "600",
  },
  caloriesDark: {
    color: "#7DD3FC",
  },
  calorieLabel: {
    marginTop: -2,
    color: "#6B6F76",
    fontSize: 12,
    fontWeight: "600",
  },
  calorieLabelDark: {
    color: "#94A3B8",
  },
});
