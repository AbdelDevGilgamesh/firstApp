import { appIcons } from '@/src/icons/appIcons';
import { AppIllustration } from '@/src/components/AppIllustration';
import { motion, softShadow } from '@/src/theme/designSystem';
import { useReducedMotion } from 'react-native-reanimated';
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
  const reducedMotion = useReducedMotion();
  const entrance = useRef(new Animated.Value(0)).current;
  const activeColor = accentColor ?? theme.primary;

  useEffect(() => {
    if (reducedMotion) {
      entrance.setValue(1);
      return;
    }
    const animation = Animated.timing(entrance, {
      delay,
      duration: motion.enter,
      toValue: 1,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [delay, entrance, reducedMotion]);

  const translateY = entrance.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 0],
  });

  return (
    <Animated.View
      style={[
        softShadow,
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
        wrapperStyle={{ flex: 1 }}
        style={styles.card}>
        <View style={[styles.accentLine, { backgroundColor: activeColor }]} />
        <AppIllustration name="leaves" size={76} style={[styles.sprig, { tintColor: activeColor }]} />
        <View style={styles.cardTopRow}>
          <View style={[styles.iconCircle, { backgroundColor: `${activeColor}16` }]}>
            <Ionicons color={activeColor} name={icon} size={22} />
          </View>
          <View style={[styles.arrowCircle, { backgroundColor: theme.card, borderColor: `${activeColor}22` }]}>
            <Ionicons color={activeColor} name={appIcons.chevronForward} size={16} />
          </View>
        </View>
        <View style={styles.textGroup}>
          <Text style={[styles.title, { color: theme.text }]}>
            {title}
          </Text>
          <Text style={[styles.subtitle, { color: theme.mutedText }]}>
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
    flex: 1,
    gap: 8,
    padding: 12,
  },
  accentLine: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    height: 3,
  },
  sprig: {
    position: 'absolute',
    right: -8,
    top: -8,
    opacity: 0.09,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconCircle: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  arrowCircle: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 19,
  },
  textGroup: {
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 17,
  },
});
