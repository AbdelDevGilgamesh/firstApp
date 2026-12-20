import { appIcons } from '@/src/icons/appIcons';
import { FoodThumbnail, MacroBadgeGroup } from '@/src/components/FoodVisuals';
import { useLanguage } from '@/src/context/LanguageContext';
import { designTypography, softShadow } from '@/src/theme/designSystem';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/src/components/PressableScale';
import { FoodDefinition } from '@/src/foods';
import { useAppTheme } from '@/src/theme/appTheme';

type FoodSearchRowProps = {
  food: FoodDefinition;
  isFavorite: boolean;
  onPress: (food: FoodDefinition) => void;
  onToggleFavorite: (food: FoodDefinition) => void;
};

export function FoodSearchRow({ food, isFavorite, onPress, onToggleFavorite }: FoodSearchRowProps) {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const calorieColor = theme.success;

  return (
    <PressableScale
      accessibilityRole="button"
      onPress={() => onPress(food)}
      scaleTo={0.99}
      style={[
        styles.row,
        {
          backgroundColor: theme.card,
          borderBottomColor: theme.cardBorder,
        },
      ]}>
      <FoodThumbnail name={food.name} source={food.source} category={food.category} size={40} />

      <View style={styles.content}>
        <Text numberOfLines={2} style={[styles.name, { color: theme.text }]}>
          {food.name}
        </Text>
        <Text numberOfLines={1} style={[styles.meta, { color: theme.mutedText }]}>
          {food.category} · {food.baseQuantity}
          {food.unit}
        </Text>
        <MacroBadgeGroup food={food} />
      </View>

      <View style={styles.trailing}>
        <View style={styles.calorieBlock}>
          <Text style={[styles.calories, { color: calorieColor }]}>{food.baseCalories}</Text>
          <Text style={[styles.calorieLabel, { color: theme.mutedText }]}>cal</Text>
        </View>
        <View style={styles.actionRow}>
          <PressableScale
            accessibilityLabel={t(isFavorite ? 'food.unstar' : 'food.star')}
            accessibilityRole="button"
            hitSlop={8}
            onPress={(event) => {
              event.stopPropagation();
              onToggleFavorite(food);
            }}
            scaleTo={0.9}
            style={styles.starButton}>
            <Ionicons
              color={isFavorite ? theme.warning : theme.mutedText}
              name={isFavorite ? appIcons.saved : appIcons.saveFavorite}
              size={18}
            />
          </PressableScale>
          <View style={[styles.addButton, { backgroundColor: theme.actionFill }]}>
            <Ionicons color="#FFFFFF" name={appIcons.add} size={16} />
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    ...softShadow,
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    paddingHorizontal: 2,
    paddingVertical: 9,
  },
  content: {
    flex: 1,
    gap: 3,
    minWidth: 0,
  },
  name: { ...designTypography.bodyStrong, fontWeight: '700' },
  meta: designTypography.caption,
  trailing: { minWidth: 78, alignItems: 'flex-end', gap: 4 },
  calorieBlock: {
    alignItems: 'flex-end',
  },
  calories: designTypography.metric,
  calorieLabel: {
    marginTop: -2,
    fontSize: 10,
    fontWeight: '900',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  starButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
  },
});
