import { appIcons } from '@/src/icons/appIcons';
import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing, interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

const tabs = [
  { name: 'index', title: 'tabs.today', icon: appIcons.today, active: appIcons.todayActive,
    top: '#36C997', base: '#07805C', ink: '#10674D', light: '#71E5BC' },
  { name: 'add', title: 'tabs.add', icon: appIcons.addFood, active: appIcons.addFoodActive,
    top: '#5EA7FF', base: '#235CE1', ink: '#214FC1', light: '#90C4FF' },
  { name: 'history', title: 'tabs.history', icon: appIcons.history, active: appIcons.historyActive,
    top: '#FFB444', base: '#D55814', ink: '#994310', light: '#FFBD76' },
  { name: 'settings', title: 'tabs.settings', icon: appIcons.settings, active: appIcons.settingsActive,
    top: '#B092FF', base: '#7240D4', ink: '#6336BC', light: '#C6ADFF' },
] as const;

type Tab = (typeof tabs)[number];

// Keep both glyphs on one mounted label so the outgoing tab also animates.
function TabFace({ tab, focused, label }: { tab: Tab; focused: boolean; label: string }) {
  const theme = useAppTheme();
  const progress = useSharedValue(focused ? 1 : 0);
  const ink = theme.isDark ? tab.light : tab.ink;
  const muted = theme.mutedText;
  const id = `tab-${tab.name}`;

  useEffect(() => {
    progress.value = withTiming(focused ? 1 : 0, {
      duration: focused ? 320 : 220,
      easing: Easing.out(Easing.cubic),
    });
  }, [focused, progress]);

  const badge = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: (1 - progress.value) * 3 },
      { scale: interpolate(progress.value, [0, 0.78, 1], [0.68, 1.07, 1]) },
    ],
  }));
  const outline = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const caption = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [muted, ink]),
  }));

  return (
    <View style={styles.face} pointerEvents="none">
      <View style={styles.well}>
        <Animated.View style={outline}>
          <Ionicons name={tab.icon} size={23} color={muted} />
        </Animated.View>
        <Animated.View style={[styles.badge, badge]}>
          <Svg width={68} height={36} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={id} x1="0%" y1="0%" x2="25%" y2="100%">
                <Stop offset="0%" stopColor={tab.top} />
                <Stop offset="100%" stopColor={tab.base} />
              </LinearGradient>
            </Defs>
            <Rect x={7} y={0} width={54} height={36} rx={18} fill={tab.top} opacity={0.2} />
            <Rect x={10} y={4} width={48} height={30} rx={15} fill={tab.ink} />
            <Rect x={10} y={2} width={48} height={30} rx={15} fill={`url(#${id})`} />
            <Path d="M18 7 Q21 4 27 4 H41" fill="none" stroke="white" strokeOpacity={0.54} strokeWidth={1.5} strokeLinecap="round" />
            <Path d="M60 1 Q61 5 65 6 Q61 7 60 11 Q59 7 55 6 Q59 5 60 1 M6 23 L7.5 26 L10 27 L7.5 28 L6 31 L5 28 L2 27 L5 26 Z" fill={ink} />
          </Svg>
          <Ionicons name={tab.active} size={21} color="#FFFFFF" />
        </Animated.View>
      </View>
      <Animated.Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, caption]}>
        {label}
      </Animated.Text>
    </View>
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const theme = useAppTheme();
  const { t } = useLanguage();
  const bottomInset = insets.bottom > 0 ? insets.bottom : 6;

  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarHideOnKeyboard: true,
      tabBarLabelPosition: 'below-icon',
      tabBarIcon: () => null,
      tabBarIconStyle: { display: 'none' },
      tabBarItemStyle: { minHeight: 48, paddingVertical: 0 },
      tabBarStyle: {
        backgroundColor: theme.tabBarBackground,
        borderTopColor: theme.tabBarBorder,
        borderTopWidth: 1,
        height: 62 + bottomInset,
        paddingBottom: bottomInset,
        shadowOpacity: 0,
        elevation: 0,
      },
    }}>
      {tabs.map((tab) => {
        const label = t(tab.title);
        return (
          <Tabs.Screen key={tab.name} name={tab.name} options={{
            title: label,
            tabBarAccessibilityLabel: label,
            tabBarLabel: ({ focused }) => <TabFace tab={tab} focused={focused} label={label} />,
          }} />
        );
      })}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  face: { alignItems: 'center', maxWidth: '100%', gap: 2 },
  well: { width: 68, height: 36, alignItems: 'center', justifyContent: 'center' },
  badge: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingBottom: 2 },
  label: { fontSize: 11, fontWeight: '800', lineHeight: 15 },
});
