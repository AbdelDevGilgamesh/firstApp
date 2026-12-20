import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { View } from 'react-native';
import { useAppTheme } from '@/src/theme/appTheme';
import { FoodArt } from './FoodArt';
import { resolveFood } from './resolveFood';
import catalog from './foods.json';
import { appIcons } from './appIcons';

type Glyph = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

function glyphFor(name: string, category?: string) {
  const glyph = catalog.foods[resolveFood(name, category)].glyph;
  return glyph as Glyph;
}

export function CategoryIcon({ category, color }: { category: string; color: string }) {
  return category === 'All'
    ? <Ionicons name={appIcons.all} size={16} color={color} />
    : <MaterialCommunityIcons name={glyphFor('', category)} color={color} size={18} />;
}

// The adjacent food label is the accessible name. Artwork is decorative.
export function FoodIcon({ name, category, size = 44 }: { name: string; category?: string; size?: number }) {
  const theme = useAppTheme();
  const key = resolveFood(name, category);
  const { ink, glyph } = catalog.foods[key];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      pointerEvents="none" style={{ width: size, height: size, borderRadius: size * 0.32,
        alignItems: 'center', justifyContent: 'center', backgroundColor: theme.isDark ? '#FFFFFFE8' : ink + '11' }}>
      <FoodArt food={key} size={size * 0.88}
        fallback={<MaterialCommunityIcons name={glyph as Glyph} color={ink} size={size * 0.64} />} />
    </View>
  );
}
