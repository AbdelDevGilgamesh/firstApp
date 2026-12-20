import { useId } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appIcons } from '@/src/icons/appIcons';
import { useLanguage } from '@/src/context/LanguageContext';
import Svg, { Circle, Path, G, Defs, LinearGradient as SvgLinearGradient, Rect, Stop } from "react-native-svg";

export function NutritionHud({ totalCalories, dailyGoal, interactive = false }: {
  totalCalories: number; dailyGoal: number; interactive?: boolean;
}) {
  const { t } = useLanguage();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360 || fontScale > 1.15;
  const remainingCalories = dailyGoal - totalCalories;
  const fraction = goalFraction(totalCalories, dailyGoal);
  const percent = dailyGoal > 0 ? Math.round(100 * totalCalories / dailyGoal) : 0;
  const prefix = interactive ? "today" : "detail";
  const size = compact ? 80 : 94;
  const length = 2 * Math.PI * 42;
  return (
    <View style={styles.summit}>
      <SummitScene prefix={prefix} progress={fraction} />
      <View style={[styles.ring, { width: size, height: size }]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <SvgLinearGradient id={prefix + "-gold"} x1="0%" x2="90%" y1="10%" y2="95%">
              <Stop offset="0" stopColor="#FFF395" />
              <Stop offset="0.55" stopColor="#FFC347" />
              <Stop offset="1" stopColor="#FF812E" />
            </SvgLinearGradient>
          </Defs>
          <Circle cx={50} cy={50} r={48} fill="#062C35" />
          <Circle cx={50} cy={50} r={42} stroke="#275661" strokeWidth={9} fill="none" />
          {fraction > 0 && (
            <Circle testID="energy-arc" cx={50} cy={50} r={42} fill="none"
              stroke={`url(#${prefix}-gold)`} strokeWidth={9} strokeLinecap="round"
              strokeDasharray={[length, length]} strokeDashoffset={length * (1 - fraction)}
              transform="rotate(-90 50 50)" />
          )}
        </Svg>
        <View style={[StyleSheet.absoluteFill, styles.ring]}>
          <Ionicons name={appIcons.streakActive} size={compact ? 19 : 23} color="#FFD572" />
          <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.percent, { fontSize: compact ? 16 : 19 }]}>{percent}%</Text>
        </View>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.summitTitle}>
          <Text style={styles.summitLabel}>{t("scanMeal.calories")}</Text>
          {interactive && <Ionicons name={appIcons.chevronForward} size={14} color="#CFFAF3" />}
        </View>
        <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.score, compact && { fontSize: 26 }]}>
          {totalCalories}
        </Text>
        <Text style={styles.target}>/ {dailyGoal} kcal</Text>
      </View>
      <Text style={[styles.balance, remainingCalories < 0 && { color: "#FFD099" }]}>
        {remainingCalories >= 0
          ? t("today.caloriesRemaining", { count: remainingCalories })
          : t("today.caloriesOver", { count: Math.abs(remainingCalories) })}
      </Text>
    </View>
  );
}

// The ridge and flag stay anchored to the right as the card changes width.
function SummitScene({ progress, prefix }: { progress: number; prefix: string }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 360 160" preserveAspectRatio="none">
        <Defs>
          <SvgLinearGradient id={prefix + "-sky"} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor="#124C64" />
            <Stop offset="0.55" stopColor="#56C6BA" />
            <Stop offset="1" stopColor="#FFE394" />
          </SvgLinearGradient>
          <SvgLinearGradient id={prefix + "-mist"} x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0" stopColor="#092E38" />
            <Stop offset="0.52" stopColor="#0B4149" stopOpacity={0.97} />
            <Stop offset="0.77" stopColor="#124950" stopOpacity={0} />
          </SvgLinearGradient>
        </Defs>
        <Rect width="360" height="160" fill={`url(#${prefix}-sky)`} />
        <Circle cx={292} cy={70} r={62} fill="#FFF5AE" opacity={0.08} />
        <Circle cx={292} cy={70} r={49} fill="#FFF5AE" opacity={0.16} />
        <Circle cx={292} cy={70} r={38} fill="#FFDD86" />
        <Path d="M165 58h55l8-6h14l5 6h26l-28 3h-73z M308 47h18l6-5h15l5 5h8v3h-62z" fill="#FFF9DA" opacity={0.55} />
        <Path d="M105 112L204 60L223 75 249 46 276 87 337 58 360 74V160H105Z" fill="#388C91" />
        <Path d="M243 53L249 46 260 63 250 57 248 61Z M322 65L337 58 350 67 338 64 333 68Z" fill="#C3F4DC" />
        <Path d="M175 126L244 83 257 79 291 38 319 77 331 80 360 110V160H175Z" fill="#146075" />
        <Path d="M291 38L282 74 265 100 310 80 297 102 360 119 320 76Z" fill="#0A4159" />
        <Path d="M259 77L291 38 319 77 302 66 297 68 289 56 282 73 279 65Z" fill="#FFF8D8" />
        <Path d="M291 38L319 77 302 66 297 68 289 56Z" fill="#AEDAD7" />
        <Path d="M290 40V12" stroke="#17394A" strokeWidth="2.5" />
        <Path d="M291 13Q299 10 306 14T322 14L314 20 320 26Q311 28 305 24T291 24Z" fill="#FF693D" />
        <Path d="M291 13Q299 10 306 14T322 14L315 18Q307 18 301 16L291 18Z" fill="#FFAB52" />
        <Circle cx={290} cy={12} r={2} fill="#FFDE7E" />
        <Path d="M0 130L158 78 216 95 251 112 306 100 360 76V160H0Z" fill="#147369" />
        <Path d="M0 140L190 96 253 117 297 108 360 91V160H0Z" fill="#083D42" />
        {[217,232,243,306,319,331,344,357].map((x,i) => (
          <G key={x} transform={`translate(${x} ${x < 260 ? 111 : 112 - (x-306)*0.37}) scale(${0.55 + (i%3)*0.25})`}>
            <Path d="M0 -34L-7 -20H-4L-10 -10H-6L-13 2H13L6 -10H10L4 -20H7Z" fill="#083D42" />
          </G>
        ))}
        <Rect width="360" height="160" fill={`url(#${prefix}-mist)`} />
        <Path d="M220 111L254 95 246 87 278 75 274 66 291 41"
          fill="none" stroke="#FFEDBC" strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" />
        {[[220,111], [254,95], [278,75], [291,41]].map(([x,y], i) => (
          <G key={x} transform={`translate(${x} ${y})`}>
            <Circle r={7} fill="#15394A" stroke={progress >= (i+1)/4 ? "#FFCF4C" : "#A0C8CB"} strokeWidth={1.5} />
            <Path d="M0 -5L1.5 -1.6 5 -1.5 2 1 3 4.5 0 2.5 -3 4.5 -2 1 -5 -1.5 -1.5 -1.6Z"
              fill={progress >= (i+1)/4 ? "#FFE175" : "#83A3AC"} />
          </G>
        ))}
        <Path d="M216 20l1.5 4.5L222 26l-4.5 1.5L216 32l-1.5-4.5L210 26l4.5-1.5Z M338 12l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" fill="#FFF4AF" />
      </Svg>
    </View>
  );
}

function goalFraction(value: number, goal: number) {
  return goal > 0 ? Math.max(0, Math.min(value / goal, 1)) : 0;
}

// Keep the fill independent of animation frames and SVG viewport sizing on Android.
export function ProgressMeter({ id, value, goal, colors, track, height = 10, segments = 10 }: {
  id: string; value: number; goal: number; colors: readonly [string, string]; track: string; height?: number; segments?: number;
}) {
  const fraction = goalFraction(value, goal);
  const gradient = "meter" + useId().replace(/[^a-z0-9]/gi, "");
  const divisions = Math.min(24, Math.max(1, Math.round(segments)));
  return (
    <View testID={id} style={{ height, backgroundColor: track, borderRadius: height, overflow: "hidden" }}>
      <View testID={`${id}-fill`} style={{
        height, width: `${fraction * 100}%`, backgroundColor: colors[0],
        borderRadius: height, overflow: "hidden",
      }}>
        <Svg width="100%" height={height}>
          <Defs>
            <SvgLinearGradient id={gradient} x1="0%" x2="100%" y1="0%" y2="0%">
              <Stop offset="0" stopColor={colors[0]} />
              <Stop offset="1" stopColor={colors[1]} />
            </SvgLinearGradient>
          </Defs>
          <Rect width="100%" height={height} fill={`url(#${gradient})`} />
          <Rect width="100%" height={2} y={1} fill="white" opacity={0.22} />
        </Svg>
      </View>
      {Array.from({ length: divisions - 1 }, (_, i) => (
        <View key={i} style={{ position: "absolute", top: 0, left: `${(i+1)*100/divisions}%`, width: 1, height, backgroundColor: track, opacity: 0.48 }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  summit: {
    flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 8,
    padding: 14, paddingEnd: "33%", backgroundColor: "#0A3A43",
  },
  ring: { justifyContent: "center", alignItems: "center" },
  summitTitle: { flexDirection: "row", alignItems: "center", gap: 3 },
  summitLabel: { fontSize: 13, color: "#ECFFFA", fontWeight: "700", flexShrink: 1 },
  score: { fontSize: 32, color: "white", fontWeight: "900", letterSpacing: -1 },
  target: { fontSize: 13, color: "#C0DEDF", fontWeight: "600" },
  balance: { width: "100%", color: "#ACF7D9", fontSize: 13, fontWeight: "700" },
  percent: { maxWidth: "70%", color: "#FFF0BB", fontWeight: "900" },
});
