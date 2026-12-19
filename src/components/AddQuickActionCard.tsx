import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { PressableScale } from '@/src/components/PressableScale';
import { useAppTheme } from '@/src/theme/appTheme';

type AddQuickActionCardProps = {
  accentColor?: string;
  delay?: number;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  subtitle: string;
  title: string;
};

export function AddQuickActionCard({
  accentColor,
  delay = 0,
  icon,
  onPress,
  style,
  subtitle,
  title,
}: AddQuickActionCardProps) {
  const theme = useAppTheme();
  const entrance = useRef(new Animated.Value(0)).current;
  const activeColor = accentColor ?? theme.primary;

  useEffect(() => {
    Animated.timing(entrance, {
      delay,
      duration: 260,
      toValue: 1,
      useNativeDriver: true,
    }).start();
  }, [delay, entrance]);

  const translateY = entrance.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 0],
  });

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          backgroundColor: theme.card,
          borderColor: theme.cardBorder,
          borderRadius: theme.radii.large,
          opacity: entrance,
          transform: [{ translateY }],
        },
        style,
      ]}>
      <PressableScale
        accessibilityRole="button"
        onPress={onPress}
        style={styles.card}>
        <View style={[styles.accentLine, { backgroundColor: activeColor }]} />
        <View style={[styles.decorCircle, { backgroundColor: `${activeColor}10` }]} />
        <View style={[styles.decorDot, { backgroundColor: `${activeColor}18` }]} />
        <View style={styles.cardTopRow}>
          <View style={[styles.iconCircle, { backgroundColor: `${activeColor}16` }]}>
            <Ionicons color={activeColor} name={icon} size={26} />
          </View>
          <View style={[styles.arrowCircle, { backgroundColor: theme.card, borderColor: `${activeColor}22` }]}>
            <Ionicons color={activeColor} name="chevron-forward" size={20} />
          </View>
        </View>
        <View style={styles.textGroup}>
          <Text numberOfLines={2} style={[styles.title, { color: theme.text }]}>
            {title}
          </Text>
          <Text numberOfLines={1} style={[styles.subtitle, { color: theme.mutedText }]}>
            {subtitle}
          </Text>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
    borderWidth: 1,
  },
  card: {
    minHeight: 124,
    gap: 16,
    padding: 16,
    paddingTop: 18,
  },
  accentLine: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    height: 4,
  },
  decorCircle: {
    position: 'absolute',
    right: -22,
    bottom: -22,
    width: 92,
    height: 92,
    borderRadius: 46,
  },
  decorDot: {
    position: 'absolute',
    right: 30,
    top: 48,
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconCircle: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  arrowCircle: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 19,
  },
  textGroup: {
    gap: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 22,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 17,
  },
});
