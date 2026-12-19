import { Ionicons } from '@expo/vector-icons';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { PressableScale } from '@/src/components/PressableScale';
import { useAppTheme } from '@/src/theme/appTheme';
import { designTypography } from '@/src/theme/designSystem';

type Props = {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  subtitle: string;
  title: string;
};

export function AddQuickActionCard({ icon, onPress, style, subtitle, title }: Props) {
  const theme = useAppTheme();
  const palette = icon === 'barcode-outline' ? ['#286DED', '#8CB7FF']
    : icon === 'camera-outline' ? ['#178655', '#76DBA7']
    : icon === 'restaurant-outline' ? ['#C5611F', '#FFAD70']
    : ['#8051CF', '#CAAAFF'];
  const ink = palette[theme.isDark ? 1 : 0];
  return (
    <PressableScale accessibilityRole="button" onPress={onPress} wrapperStyle={style}
      style={{ flex: 1, backgroundColor: theme.card, overflow: 'hidden', borderRadius: 15,
        borderColor: theme.cardBorder, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, gap: 1 }}>
      <View style={{ position: 'absolute', top: 0, start: 0, end: 0, height: 3, backgroundColor: ink }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <View style={{ padding: 7, borderRadius: 11, backgroundColor: ink + '16' }}>
          <Ionicons color={ink} name={icon} size={21} />
        </View>
        <Ionicons color={ink} name="chevron-forward" size={18} />
      </View>
      <Text style={[designTypography.bodyStrong, { color: theme.text }]}>{title}</Text>
      <Text style={[designTypography.caption, { color: theme.mutedText }]}>{subtitle}</Text>
    </PressableScale>
  );
}
