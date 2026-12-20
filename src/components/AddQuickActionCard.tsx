import { GameBadge } from '@/src/components/GameKit';
import { motion } from '@/src/theme/designSystem';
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

        styles.wrapper,
        {
          backgroundColor: theme.card,
          borderColor: activeColor + "50",
          borderBottomWidth: 3,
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

        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.artwork, { opacity: theme.isDark ? 0.32 : 0.21 }]}>
          <MaterialCommunityIcons name={artwork} color={activeColor} size={60} />
        </View>
        <GameBadge icon={icon} size={42} tone={
          artwork === 'basket-outline' ? 'blue' : artwork === 'food-outline' ? 'green' :
          artwork === 'pot-steam-outline' ? 'orange' : 'violet'
        } />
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
  artwork: {
    position: 'absolute',
    end: 7,
    top: 3,
    transform: [{ rotate: '10deg' }],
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
