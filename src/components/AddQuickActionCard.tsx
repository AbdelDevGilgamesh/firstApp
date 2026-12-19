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
  const scan = icon === 'barcode-outline' || icon === 'camera-outline';
  return (
    <PressableScale accessibilityRole="button" accessibilityHint={subtitle} onPress={onPress} wrapperStyle={style}
      style={{ alignItems: 'center', gap: 8, paddingVertical: 4 }}>
      <View style={{ width: 52, height: 52, borderRadius: 18, justifyContent: 'center', alignItems: 'center',
        backgroundColor: scan ? theme.actionFill : theme.surfaceMuted }}>
        <Ionicons color={scan ? '#FFF' : theme.text} name={icon} size={26} />
      </View>
      <Text style={[designTypography.caption, { color: theme.text, textAlign: 'center' }]}>{title}</Text>
    </PressableScale>
  );
}
