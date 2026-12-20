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
export function FoodIcon({ name, category, source, size = 44 }: {
  name: string; category?: string; source?: string; size?: number;
}) {
  const theme = useAppTheme();
  const key = resolveFood(name, category);
  const { ink, glyph } = catalog.foods[key];
  const barcode = source === 'barcode';
  const scan = barcode || source === 'meal_photo';
  const badge = Math.round(size * 0.47);
  const scanColor = barcode ? '#2463C9' : '#087454';
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      pointerEvents="none" style={{ width: size, height: size, borderRadius: size * 0.32,
        alignItems: 'center', justifyContent: 'center', backgroundColor: theme.isDark ? '#FFFFFFE8' : ink + '11' }}>
      {scan && key === 'meal' ? (
        <MaterialCommunityIcons name={barcode ? 'barcode-scan' : 'camera-iris'} color={scanColor} size={size * 0.72} />
      ) : (
        <>
          <FoodArt food={key} size={size * (scan ? 0.78 : 0.88)}
            fallback={<MaterialCommunityIcons name={glyph as Glyph} color={ink} size={size * 0.64} />} />
          {scan && (
            <View style={{ position: 'absolute', bottom: -2, end: -2, width: badge + 3, height: badge,
              borderRadius: 6, borderWidth: 1.5, borderColor: theme.card, backgroundColor: scanColor,
              alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={barcode ? appIcons.barcode : appIcons.camera} size={badge - 3} color="#FFFFFF" />
            </View>
          )}
        </>
      )}
    </View>
  );
}
