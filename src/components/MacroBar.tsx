import { StyleSheet, View } from "react-native";
import type { FoodEntry } from "@/src/types";

export function macroStats(entry: Pick<FoodEntry, "protein" | "carbs" | "fat">, isDark: boolean) {
  // Compare energy from macros only. Keep the logged calorie total independent.
  return [
    { label: "P", value: entry.protein, factor: 4, color: isDark ? "#97C8FF" : "#275FBE" },
    { label: "C", value: entry.carbs, factor: 4, color: isDark ? "#79E7B6" : "#087454" },
    { label: "F", value: entry.fat, factor: 9, color: isDark ? "#FFC483" : "#B85A12" },
  ];
}

export function MacroBar({ nutrients }: { nutrients: ReturnType<typeof macroStats> }) {
  const segments = nutrients.filter(({ value }) => Number.isFinite(value) && (value ?? 0) > 0);
  if (!segments.length) return null;

  return (
    <View style={styles.bar} accessible={false} testID="food-macro-bar">
      {segments.map(({ label, value, factor, color }) => (
        <View key={label} style={{ flex: (value ?? 0) * factor, backgroundColor: color }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", height: 5, borderRadius: 3, overflow: "hidden", gap: 2 },
});
