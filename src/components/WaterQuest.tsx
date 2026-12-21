import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';
import { StarCoin } from './StarCoin';
import { raised } from './GameKit';

export const WATER_UNLOCK_COST = 20;

function SpringScene() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 204" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="springSky" x2="0" y2="1">
          <Stop stopColor="#102B72" /><Stop offset={0.62} stopColor="#309BEB" /><Stop offset="1" stopColor="#98F5FE" />
        </LinearGradient>
        <LinearGradient id="springWater" x2="0" y2="1">
          <Stop stopColor="#33F4FF" /><Stop offset="1" stopColor="#1447E4" />
        </LinearGradient>
      </Defs>
      <Rect width="360" height="204" fill="url(#springSky)" />
      {[100,76,57].map(r => <Circle key={r} cx="180" cy="100" r={r} fill="#B3FFFF" opacity=".12" />)}
      <Path fill="#468ADA" d="M0 69L61 118 101 79 157 143H210L273 67 310 107 360 58V165H0Z"/>
      <Path fill="#BEEFFF" d="M75 104L101 79 124 105 102 94 98 102 94 95Z M246 100L273 67 300 96 278 86 271 94 268 85Z"/>
      <Path fill="#2454A1" d="M0 80L78 128 117 119 165 153H216L291 112 318 124 360 93V165H0Z"/>
      <Rect y="150" width="360" height="54" fill="#28BDE6"/>
      <Path fill="#1285D4" d="M0 158L125 165 46 169 226 182 138 184 360 188V204H0Z M360 162L247 170 360 176Z"/>
      {[0,1].map(side => <G key={side} transform={side ? 'translate(360 0) scale(-1 1)' : undefined}>
        <Path fill="#102E70" d="M0 115L105 151 27 155 72 159H0Z"/>
        {[16,42,64,81].map((x,i) => <Path key={x} fill="#102E70"
          transform={`translate(${x} ${144+i*2}) scale(${1-i*.21})`}
          d="M0 -66L-12 -40H-7L-18 -22H-11L-23 0H23L11 -22H18L7 -40H12Z"/>)}
      </G>)}
      <Ellipse cx="180" cy="174" rx="60" ry="8" stroke="#99F8FF" strokeWidth="2" fill="none"/>
      <Ellipse cx="180" cy="174" rx="39" ry="5" fill="#1973BD"/>
      <G strokeLinejoin="round" strokeWidth="3">
        <Path fill="#E79041" stroke="#793C29" d="M163 34H197L194 56H166Z"/>
        <Path fill="#FFDC88" d="M165 36H193L168 40Z"/>
        <Path fill="#86E6FF" stroke="#E6FFFF" d="M163 53H197V74A45 45 0 1 1 163 74Z"/>
        <Path fill="url(#springWater)" stroke="#2B80D7" d="M141 106Q157 96 179 105T219 104A40 40 0 1 1 141 106Z"/>
        <Path stroke="#B2FFFF" fill="none" d="M141 106Q157 96 179 105T219 104"/>
        <Rect x="155" y="47" width="50" height="15" rx="6" fill="#FFC138" stroke="#AA551B"/>
        <Path stroke="#FFF6AF" strokeLinecap="round" d="M161 51H197"/>
        <Path fill="#FFF5BC" stroke="#E9951E" d="M180 59L194 73 180 87 166 73Z"/>
        <Path fill="#087AC9" d="M180 65L187 73 180 81 173 73Z"/>
        <Path stroke="white" strokeWidth="6" strokeLinecap="round" fill="none" d="M148 99Q152 90 160 86"/>
        <Path fill="#E2FFFF" d="M180 102Q154 134 180 136Q206 134 180 102"/>
      </G>
      {[[113,62,1],[239,96,.9],[216,32,.55],[80,39,.45],[285,44,.5],[110,137,.55],[262,129,.38],[146,19,.35]].map(([x,y,s]) =>
        <Path key={x} transform={`translate(${x} ${y}) scale(${s})`} fill="#FFF5A6" d="M0 -12L3 -3 11 0 3 3 0 12 -3 3 -11 0 -3 -3Z"/>)}
    </Svg>
  );
}

export function WaterQuest({ goal, onOpen }: { goal: number; onOpen: () => void }) {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const ink = theme.isDark ? '#A5DBFF' : '#1754AF';
  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.isDark ? '#244B76' : '#C4DCF5' }]}>
      <View style={{ aspectRatio: 360 / 204 }} accessible={false}>
        <SpringScene />
        <View style={styles.lock}>
          <Ionicons name="lock-closed" size={13} color="#FFDC7C" />
          <Text style={{ fontSize: 12, fontWeight: '800', color: 'white' }}>{t('water.locked')}</Text>
        </View>
      </View>
      <View style={styles.body}>
        <Text accessibilityRole="header" style={[styles.heading, { color: theme.text }]}>{t('today.waterIntake')}</Text>
        <Text style={[styles.copy, { color: theme.mutedText }]}>{t('water.quest')}</Text>
        <View style={[styles.row, { backgroundColor: theme.isDark ? '#152F50' : '#EEF7FF' }]}>
          <View style={styles.item}>
            <Ionicons name="water" size={20} color="#398BF1" />
            <Text style={[styles.stat, { color: ink }]}>{goal} × 250 ml</Text>
          </View>
          <View style={styles.item}>
            <StarCoin size={22} />
            <Text style={[styles.stat, { color: theme.text }]}>{t('today.tokens', { count: WATER_UNLOCK_COST })}</Text>
          </View>
        </View>
        <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [styles.action, pressed && { opacity: .8 }]}>
          <Text style={styles.label}>{t('water.openGoals')}</Text>
          <Ionicons name="arrow-forward" size={19} color="white" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderBottomWidth: 4, borderRadius: 25, overflow: 'hidden' },
  lock: { position: 'absolute', top: 12, start: 12, backgroundColor: '#092052CF', borderRadius: 18, paddingHorizontal: 11, paddingVertical: 7, gap: 5, flexDirection: 'row', alignItems: 'center' },
  body: { padding: 18, gap: 12 },
  heading: { fontSize: 26, fontWeight: '900', textAlign: 'center' },
  copy: { fontSize: 15, lineHeight: 21, textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', gap: 10, borderRadius: 16, padding: 13 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stat: { fontWeight: '800', fontSize: 14 },
  action: { ...raised, minHeight: 55, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, backgroundColor: '#2364DF', borderRadius: 16 },
  label: { color: 'white', fontSize: 16, fontWeight: '900', flexShrink: 1, textAlign: 'center' },
});
