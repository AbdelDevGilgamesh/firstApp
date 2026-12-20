import { appIcons } from '@/src/icons/appIcons';
import { FoodThumbnail, MacroBadgeGroup } from '@/src/components/FoodVisuals';
import { useLanguage } from '@/src/context/LanguageContext';
import { designTypography, softShadow } from '@/src/theme/designSystem';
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
  const calorieColor = theme.today.caloriesGreen;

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
        },
      ]}>
      <FoodThumbnail name={food.name} source={food.source} category={food.category} size={48} />

      <View style={styles.content}>
        <Text ellipsizeMode="tail" numberOfLines={2} style={[styles.name, { color: theme.text }]}>
          {food.name}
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
              name={isFavorite ? appIcons.saved : appIcons.saveFavorite}
              size={20}
            />
          </PressableScale>

          <View
            style={[
              styles.addButton,
              {
                backgroundColor: theme.actionFill,
                shadowColor: theme.primary,
              },
            ]}>
            <Ionicons color="#FFFFFF" name={appIcons.add} size={19} />
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { ...softShadow, flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1, borderRadius: 20, padding: 12 },
  content: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  name: { ...designTypography.bodyStrong, fontWeight: '700' },
  meta: designTypography.caption,
  trailing: { minWidth: 92, alignItems: 'flex-end', gap: 4 },
  calorieBlock: {
    alignItems: 'flex-end',
  },
  calories: designTypography.metric,
  calorieLabel: {
    marginTop: -2,
    fontSize: 12,
    fontWeight: '900',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  favoriteButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 21,
  },
  addButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 2,
  },
});
