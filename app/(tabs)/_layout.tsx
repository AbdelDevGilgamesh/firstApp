import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';
import { Tabs } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing, interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

const tabs = [
  { name: 'index', title: 'tabs.today',
    top: '#36C997', base: '#07805C', ink: '#10674D', light: '#71E5BC' },
  { name: 'add', title: 'tabs.add',
    top: '#5EA7FF', base: '#235CE1', ink: '#214FC1', light: '#90C4FF' },
  { name: 'history', title: 'tabs.history',
    top: '#FFB444', base: '#D55814', ink: '#994310', light: '#FFBD76' },
  { name: 'settings', title: 'tabs.settings',
    top: '#B092FF', base: '#7240D4', ink: '#6336BC', light: '#C6ADFF' },
] as const;

type Tab = (typeof tabs)[number];

function QuestIcon({ tab, active = false }: { tab: Tab; active?: boolean }) {
  const size = active ? 25 : 29;
  const face = active ? '#FFFFFF' : tab.top;
  const edge = tab.ink;
  const shade = active ? '#DCEEFF' : tab.base;
  const accent = active ? tab.base : '#FFF2BE';

  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" accessible={false}>
      {tab.name === 'index' && <>
        <Rect x={21} y={5} width={5} height={10} rx={1} fill={shade} stroke={edge} strokeWidth={1.4} />
        <Path d="M5 14L16 5L27 14V26Q27 29 24 29H8Q5 29 5 26Z" fill={active ? shade : '#DAFAE9'} stroke={edge} strokeWidth={1.6} />
        <Path d="M3 14L14 4Q16 2 18 4L29 14Q31 16 29 18Q27 19 25 17L16 9L7 17Q5 19 3 18Q1 16 3 14Z" fill={face} stroke={edge} strokeWidth={1.6} />
        <Path d="M12 29V22A4 4 0 0 1 20 22V29Z" fill={edge} />
        <Circle cx={17.5} cy={24} r={1} fill="#FFDD73" />
      </>}
      {tab.name === 'add' && <>
        <Path d="M12 5Q12 3 14 3H18Q20 3 20 5V12H27Q29 12 29 14V19Q29 21 27 21H20V27Q20 30 18 30H14Q12 30 12 27V21H5Q3 21 3 19V14Q3 12 5 12H12Z" fill={shade} stroke={edge} strokeWidth={1.6} />
        <Path d="M13 5H19V13H28V18H19V27H13V18H4V13H13Z" fill={face} />
        <Path d="M14 10V6H17M6 14H10" fill="none" stroke="#FFF" strokeWidth={1.5} strokeLinecap="round" />
      </>}
      {tab.name === 'history' && <>
        <Rect x={3.5} y={6} width={25} height={23} rx={5} fill={active ? shade : '#FFF2D7'} stroke={edge} strokeWidth={1.6} />
        <Path d="M4 13V10Q4 6 9 6H23Q28 6 28 10V13Z" fill={face} />
        <Path d="M10 3V8M22 3V8" stroke={edge} strokeWidth={3} strokeLinecap="round" />
        <Path d="M16 14L18 18L23 18.5L19.5 22L20.5 26L16 24L11.5 26L12.5 22L9 18.5L14 18Z" fill={tab.base} />
      </>}
      {tab.name === 'settings' && <>
        <Path d="M13 2H19L20 6L23 7L26 6L30 12L27 15V18L30 21L26 27L22 25L20 26L19 30H13L12 26L9 25L6 27L2 21L5 18V15L2 12L6 6L9 7L12 6Z" stroke={edge} strokeLinejoin="round" strokeWidth={1.6} fill={face} />
        <Circle cx={16} cy={16} r={7.5} fill={shade} />
        <Circle cx={16} cy={16} r={5} fill={accent} stroke={edge} strokeWidth={1.5} />
        <Path d="M9 12Q11 8 16 8" stroke="white" strokeWidth={1.6} strokeLinecap="round" fill="none" />
      </>}
    </Svg>
  );
}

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
          <QuestIcon tab={tab} />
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
          <View style={{ zIndex: 1 }}><QuestIcon tab={tab} active /></View>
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
