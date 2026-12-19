import { Harvest } from './Harvest';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { useAppTheme } from '@/src/theme/appTheme';
import { useLanguage } from '@/src/context/LanguageContext';
import type { FoodDefinition } from '@/src/foods';

function categoryIcon(category: string) {
  if (/grain|cereal/i.test(category)) return 'barley';
  if (/bakery|bread/i.test(category)) return 'bread-slice-outline';
  if (/meat|poultry/i.test(category)) return 'food-drumstick-outline';
  if (/fish|seafood/i.test(category)) return 'fish';
  if (/fruit/i.test(category)) return 'food-apple-outline';
  if (/vegetable/i.test(category)) return 'carrot';
  if (/dairy|egg/i.test(category)) return 'egg-outline';
  if (/drink|beverage/i.test(category)) return 'cup-water';
  return 'silverware-fork-knife';
}

export function FoodThumbnail({ category, name = '', size = 48 }: { category: string; name?: string; size?: number }) {
  const theme = useAppTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: 16, alignItems: 'center',
      justifyContent: 'center', backgroundColor: theme.surfaceMuted }}>
      <Harvest name={name} size={size * 0.86} fallback={<MaterialCommunityIcons color={theme.mutedText} name={categoryIcon(category)} size={size / 2} />} />
    </View>
  );
}

export function MacroBadgeGroup({ food }: { food: Pick<FoodDefinition, 'protein' | 'carbs' | 'fat'> }) {
  const theme = useAppTheme();
  const { t } = useLanguage();

  const colors = [
    ['protein', 'P', theme.today.accentBlue + '12', theme.today.accentBlue],
    ['carbs', 'C', theme.today.accentOrange + '12', theme.today.accentOrange],
    ['fat', 'F', theme.primary + '12', theme.primary],
  ] as const;

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
      {colors.map(([key, letter, backgroundColor, color]) => (
        <Text key={key} accessibilityLabel={t('today.' + key) + ' ' + food[key] + 'g'}
          style={{ color, backgroundColor, borderRadius: 8, paddingHorizontal: 4,
            paddingVertical: 2, fontWeight: '400', fontSize: 11 }}>
          {letter} {food[key]}g
        </Text>
      ))}
    </View>
  );
}
