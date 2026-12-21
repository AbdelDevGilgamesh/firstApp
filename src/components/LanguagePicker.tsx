import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { useLanguage } from '@/src/context/LanguageContext';
import { APP_LANGUAGES } from '@/src/i18n';
import { useAppTheme } from '@/src/theme/appTheme';
import { PressableScale } from './PressableScale';

function QuestGlobe() {
  return (
    <Svg width={112} height={108} viewBox="0 0 112 108" accessible={false}>
      <Circle cx="56" cy="54" r="52" fill="#4287EA" opacity=".24" />
      <Circle cx="56" cy="54" r="44" fill="#69CEFF" opacity=".23" />
      <Circle cx="56" cy="54" r="36" fill="#2247B6" stroke="#BEEFFF" strokeWidth="2" />
      <Circle cx="56" cy="50" r="32" fill="#328EF0" />
      <Path fill="#62D8FF" d="M25 49A31 31 0 0 1 85 41Q60 30 25 49Z" />
      <Path fill="#43CBA1" d="M24 45L37 38 45 45 40 54 48 59 53 66 45 78 39 69 39 61 30 56Z M53 40L67 26 77 30 86 45 74 52 68 67 58 71 54 57 47 54Z" />
      <Path fill="#B2F479" d="M24 45L37 36 45 43 40 50 31 52Z M53 40L66 24 77 30 82 38 65 38 58 44Z M47 52L57 45 73 49 64 61 58 64 54 55Z" />
      <Path d="M29 40Q35 28 48 25" stroke="white" strokeWidth="4" strokeLinecap="round" fill="none" />
      <Path d="M20 51Q-6 79 43 68T104 35Q105 29 88 32" stroke="#FFCE59" strokeWidth="3" fill="none" />
      <Circle cx="81" cy="54" r="4" fill="#FFF5AE" />
      {[[14,30,1],[96,78,.9],[80,10,.6],[23,86,.55]].map(([x,y,size]) => (
        <G key={x} transform={`translate(${x} ${y}) scale(${size})`}>
          <Path fill="#FFE99D" d="M0 -9Q1 0 8 0Q1 1 0 9Q-1 1 -8 0Q-1 0 0 -9" />
        </G>
      ))}
    </Svg>
  );
}

export function LanguagePicker() {
  const { language, setLanguage, t } = useLanguage();
  const theme = useAppTheme();
  const arabic = language === 'ar';
  const accent = theme.isDark ? '#8AC7FF' : '#245DC2';
  const alignment = { textAlign: arabic ? 'right' : 'left' } as const;

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.banner}>
        <View style={styles.intro} accessibilityLiveRegion="polite">
          <Text style={[styles.greeting, alignment]}>{t('settings.greeting')}</Text>
          <Text style={[styles.prompt, alignment]}>{t('settings.chooseLanguage')}</Text>
        </View>
        <QuestGlobe />
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('settings.chooseLanguage')} style={{ gap: 8 }}>
        {APP_LANGUAGES.map(({ label, code }) => {
          const selected = language === code;
          return (
            <PressableScale key={code} accessibilityRole="radio" accessibilityLabel={label}
              aria-checked={selected} accessibilityState={{ checked: selected }}
              onPress={() => { if (!selected) void setLanguage(code); }}
              style={[styles.row, {
                backgroundColor: selected ? (theme.isDark ? '#152F52' : '#EAF4FF') : theme.card,
                borderColor: selected ? accent : theme.cardBorder,
              }]}>
              <View style={[styles.badge, {
                backgroundColor: selected ? '#316FE2' : (theme.isDark ? '#223747' : '#EAF2FE'),
                borderBottomColor: selected ? '#1648AE' : (theme.isDark ? '#182537' : '#CFDFF6'),
              }]}>
                <Text maxFontSizeMultiplier={1.4} style={[styles.code, { color: selected ? 'white' : accent }]}>{code.toUpperCase()}</Text>
              </View>
              <Text style={[styles.name, alignment, { color: selected ? accent : theme.text }]}>{label}</Text>
              <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={23}
                color={selected ? accent : (theme.isDark ? '#74899C' : '#9BACBC')} />
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { paddingStart: 18, paddingEnd: 8, backgroundColor: '#103777', flexDirection: 'row', alignItems: 'center', borderRadius: 22, overflow: 'hidden' },
  intro: { flex: 1, paddingVertical: 14, gap: 4 },
  greeting: { fontSize: 26, fontWeight: '900', color: '#FFFFFF' },
  prompt: { fontSize: 14, lineHeight: 19, fontWeight: '600', color: '#CFE6FF' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 58, borderRadius: 17, borderWidth: 1, borderBottomWidth: 3, paddingHorizontal: 14, paddingVertical: 8 },
  badge: { width: 38, height: 36, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderBottomWidth: 3 },
  code: { fontWeight: '900', fontSize: 13 },
  name: { flex: 1, fontWeight: '800', fontSize: 17 },
});
