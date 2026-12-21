import { GameBadge } from '@/src/components/GameKit';
import { appIcons } from '@/src/icons/appIcons';
import { FoodThumbnail, MacroBadgeGroup } from '@/src/components/FoodVisuals';
import { useLanguage } from '@/src/context/LanguageContext';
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
  const blue = theme.isDark ? '#94C3FF' : '#2058BD';
  const tint = theme.isDark ? '#1A334B' : '#EEF5FF';

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
      <PressableScale accessibilityRole="button" onPress={() => onPress(food)} scaleTo={0.985}
        style={styles.summary}>
        <FoodThumbnail name={food.name} source={food.source} category={food.category} size={42} />
        <View style={styles.content}>
          <Text numberOfLines={2} style={[styles.name, { color: theme.text }]}>{food.name}</Text>
          <Text numberOfLines={1} style={[styles.meta, { color: theme.mutedText }]}>
            {food.baseQuantity} {food.unit}{food.category ? ' · ' + food.category : ''}
          </Text>
        </View>
        <View style={[styles.energy, { backgroundColor: tint }]}>
          <Text style={[styles.calories, { color: blue }]}>{food.baseCalories}</Text>
          <Text style={[styles.unit, { color: blue }]}>kcal</Text>
        </View>
      </PressableScale>
      <View style={styles.footer}>
        <View style={{ flex: 1 }}><MacroBadgeGroup food={food} /></View>
        <PressableScale accessibilityRole="button" accessibilityState={{ selected: isFavorite }}
          accessibilityLabel={t(isFavorite ? 'food.unstar' : 'food.star')}
          onPress={() => onToggleFavorite(food)} scaleTo={0.9} style={styles.control}>
          <View style={[styles.star, { backgroundColor: isFavorite ? theme.warningSoft : theme.chipBackground }]}>
            <Ionicons color={isFavorite ? theme.warning : theme.mutedText}
              name={isFavorite ? appIcons.saved : appIcons.saveFavorite} size={20} />
          </View>
        </PressableScale>
        <PressableScale accessibilityRole="button" accessibilityLabel={t('add.title') + ', ' + food.name}
          onPress={() => onPress(food)} style={styles.control}>
          <GameBadge icon={appIcons.add} tone="blue" size={36} />
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderBottomWidth: 3, borderRadius: 19, paddingHorizontal: 12, paddingBottom: 6 },
  summary: { flexDirection: 'row', alignItems: 'center', paddingTop: 11, paddingBottom: 4, gap: 10 },
  content: { flex: 1, gap: 3 },
  name: { fontSize: 16, fontWeight: '800' },
  meta: { fontSize: 13, fontWeight: '500' },
  energy: { minWidth: 56, paddingHorizontal: 7, paddingVertical: 5, borderRadius: 13, alignItems: 'center' },
  calories: { fontSize: 19, fontWeight: '900', fontVariant: ['tabular-nums'] },
  unit: { fontSize: 11, fontWeight: '700' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  control: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  star: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
});
