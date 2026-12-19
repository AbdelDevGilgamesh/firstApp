import { FoodThumbnail, MacroBadgeGroup } from '@/src/components/FoodVisuals';
import { useLanguage } from '@/src/context/LanguageContext';
import { designTypography } from '@/src/theme/designSystem';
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

export function FoodBrowseCard({
  food,
  isFavorite,
  onPress,
  onToggleFavorite,
}: FoodBrowseCardProps) {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const calorieColor = theme.text;

  return (
    <PressableScale
      accessibilityRole="button"
      onPress={() => onPress(food)}
      scaleTo={0.985}
      style={[
        styles.card,
        {
          backgroundColor: 'transparent',
          borderColor: theme.cardBorder,
        },
      ]}>
      <FoodThumbnail category={food.category} name={food.name} size={46} />

      <View style={styles.content}>
        <Text ellipsizeMode="tail" numberOfLines={2} style={[styles.name, { color: theme.text }]}>
          {food.name.charAt(0).toLocaleUpperCase() + food.name.slice(1)}
        </Text>
        <Text style={[styles.meta, { color: theme.mutedText }]}>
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
            hitSlop={5}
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
                backgroundColor: theme.primarySoft,
                shadowColor: theme.primary,
              },
            ]}>
            <Ionicons color={theme.primary} name="add" size={19} />
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 8,
    borderBottomWidth: 1, paddingVertical: 12 },
  content: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  name: { ...designTypography.bodyStrong, fontWeight: '600' },
  meta: designTypography.caption,
  trailing: { alignItems: 'center', flexDirection: 'row', gap: 4 },
  calorieBlock: {
    alignItems: 'flex-end',
  },
  calories: { ...designTypography.bodyStrong, fontSize: 18 },
  calorieLabel: {
    marginTop: -2,
    fontSize: 12,
    fontWeight: '400',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  favoriteButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
    borderRadius: 11,
  },
  addButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0,
    shadowRadius: 10,
    elevation: 0,
  },
});
