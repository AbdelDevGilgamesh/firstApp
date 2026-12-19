import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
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
  return (
    <PressableScale accessibilityRole="button" onPress={onPress} wrapperStyle={style}
      style={[styles.row, { borderColor: theme.cardBorder }]}>
      <Ionicons color={theme.primary} name={icon} size={23} />
      <View style={styles.copy}>
        <Text style={[designTypography.label, {color: theme.text}]}>{title}</Text>
        <Text style={[designTypography.caption, {color: theme.mutedText}]}>{subtitle}</Text>
      </View>
    </PressableScale>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 72,
    flex: 1, paddingVertical: 12, borderBottomWidth: 1 },
  copy: { flex: 1, gap: 2 },
});
