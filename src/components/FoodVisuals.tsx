import { Text, View } from 'react-native';
import { useAppTheme } from '@/src/theme/appTheme';
import { useLanguage } from '@/src/context/LanguageContext';
import type { FoodDefinition } from '@/src/foods';

export { FoodIcon as FoodThumbnail } from '@/src/icons/FoodIcon';

export function MacroBadgeGroup({ food }: { food: Pick<FoodDefinition, 'protein' | 'carbs' | 'fat'> }) {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const { today } = theme;
  const colors = [
    ['protein', 'P', today.cardBlueIconBg, theme.isDark ? today.accentBlue : '#2050B4'],
    ['carbs', 'C', theme.primarySoft, theme.primary],
    ['fat', 'F', today.cardOrangeIconBg, theme.isDark ? today.accentOrange : '#914410'],
  ] as const;

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
      {colors.map(([key, letter, backgroundColor, color]) => (
        <Text key={key} accessibilityLabel={t('today.' + key) + ' ' + food[key] + 'g'}
          style={{ color, backgroundColor, borderRadius: 8, paddingHorizontal: 4,
            paddingVertical: 2, fontWeight: '600', fontSize: 12 }}>
          {letter} {food[key]}g
        </Text>
      ))}
    </View>
  );
}
