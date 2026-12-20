import { motion, softShadow } from '@/src/theme/designSystem';
import { useReducedMotion } from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { PressableScale } from '@/src/components/PressableScale';
import { useAppTheme } from '@/src/theme/appTheme';

type AddQuickActionCardProps = {
  artwork: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  accentColor?: string;
  delay?: number;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  subtitle: string;
  title: string;
};

export function AddQuickActionCard({
  artwork,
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
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.artwork, { opacity: theme.isDark ? 0.32 : 0.21 }]}>
          <MaterialCommunityIcons name={artwork} color={activeColor} size={60} />
        </View>
        <View style={[styles.iconCircle, { backgroundColor: `${activeColor}16` }]}>
          <Ionicons color={activeColor} name={icon} size={22} />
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
  artwork: {
    position: 'absolute',
    end: 7,
    top: 3,
    transform: [{ rotate: '10deg' }],
  },
  iconCircle: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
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
