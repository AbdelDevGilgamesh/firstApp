import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/src/components/PressableScale';
import { FoodDefinition } from '@/src/foods';
import { useAppTheme } from '@/src/theme/appTheme';

type FoodBrowseCardProps = {
  food: FoodDefinition;
  isFavorite: boolean;
  onPress: (food: FoodDefinition) => void;
  onToggleFavorite: (food: FoodDefinition) => void;
};

function getFoodIconName(category: string): React.ComponentProps<typeof Ionicons>['name'] {
  const normalized = category.toLowerCase();

  if (normalized.includes('meat') || normalized.includes('seafood')) {
    return 'restaurant-outline';
  }

  if (normalized.includes('grain') || normalized.includes('bakery')) {
    return 'leaf-outline';
  }

  if (normalized.includes('drink') || normalized.includes('dairy')) {
    return 'cafe-outline';
  }

  if (normalized.includes('meal')) {
    return 'fast-food-outline';
  }

  if (normalized.includes('fruit') || normalized.includes('vegetable')) {
    return 'nutrition-outline';
  }

  return 'sparkles-outline';
}

function MacroPill({
  color,
  label,
  value,
}: {
  color: string;
  label: string;
  value: number;
}) {
  return (
    <View style={[styles.macroPill, { backgroundColor: `${color}18` }]}>
      <Text style={[styles.macroPillText, { color }]}>
        {label} {value}g
      </Text>
    </View>
  );
}

export function FoodBrowseCard({
  food,
  isFavorite,
  onPress,
  onToggleFavorite,
}: FoodBrowseCardProps) {
  const theme = useAppTheme();
  const calorieColor = theme.today.caloriesGreen;
  const iconTint = theme.today.cardGreenIconBg;

  return (
    <PressableScale
      accessibilityRole="button"
      onPress={() => onPress(food)}
      scaleTo={0.985}
      style={[
        styles.card,
        {
          backgroundColor: theme.card,
          borderColor: theme.cardBorder,
          shadowColor: theme.shadow,
        },
      ]}>
      <View style={[styles.iconTile, { backgroundColor: iconTint }]}>
        <Ionicons color={theme.today.foodIconGreen} name={getFoodIconName(food.category)} size={25} />
      </View>

      <View style={styles.content}>
        <Text ellipsizeMode="tail" numberOfLines={1} style={[styles.name, { color: theme.text }]}>
          {food.name}
        </Text>
        <Text style={[styles.meta, { color: theme.mutedText }]}>
          {food.category} - per {food.baseQuantity}
          {food.unit}
        </Text>
        <View style={styles.macroRow}>
          <MacroPill color={theme.today.accentBlue} label="P" value={food.protein} />
          <MacroPill color={theme.today.accentOrange} label="C" value={food.carbs} />
          <MacroPill color={theme.today.accentGreenDark} label="F" value={food.fat} />
        </View>
      </View>

      <View style={styles.trailing}>
        <View style={styles.calorieBlock}>
          <Text style={[styles.calories, { color: calorieColor }]}>{food.baseCalories}</Text>
          <Text style={[styles.calorieLabel, { color: theme.mutedText }]}>cal</Text>
        </View>

        <View style={styles.actionRow}>
          <PressableScale
            accessibilityLabel={isFavorite ? 'Remove favorite' : 'Add favorite'}
            accessibilityRole="button"
            hitSlop={8}
            onPress={(event) => {
              event.stopPropagation();
              onToggleFavorite(food);
            }}
            scaleTo={0.9}
            style={[
              styles.favoriteButton,
              {
                backgroundColor: isFavorite ? theme.warningSoft : 'transparent',
                borderColor: isFavorite ? theme.warning : theme.cardBorder,
              },
            ]}>
            <Ionicons
              color={isFavorite ? theme.warning : theme.mutedText}
              name={isFavorite ? 'star' : 'star-outline'}
              size={20}
            />
          </PressableScale>

          <View
            style={[
              styles.addButton,
              {
                backgroundColor: theme.primary,
                shadowColor: theme.primary,
              },
            ]}>
            <Ionicons color="#FFFFFF" name="add" size={19} />
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 96,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 2,
  },
  iconTile: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
  },
  content: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  name: {
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 21,
  },
  meta: {
    flexShrink: 0,
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 17,
  },
  macroRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  macroPill: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  macroPillText: {
    fontSize: 12,
    fontWeight: '900',
  },
  trailing: {
    width: 94,
    alignItems: 'flex-end',
    gap: 10,
  },
  calorieBlock: {
    alignItems: 'flex-end',
  },
  calories: {
    fontSize: 27,
    fontWeight: '900',
    lineHeight: 29,
  },
  calorieLabel: {
    marginTop: -2,
    fontSize: 12,
    fontWeight: '900',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  favoriteButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 21,
  },
  addButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 2,
  },
});
