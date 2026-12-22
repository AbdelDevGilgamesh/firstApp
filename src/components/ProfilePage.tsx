import { KitchenLink } from './KitchenLink';
import { useState } from 'react';
import { useTokens } from '@/src/context/TokenContext';
import { useToast } from '@/src/context/ToastContext';
import { StarCoin } from './StarCoin';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useAccount } from '@/src/context/AccountContext';
import { useCalories } from '@/src/context/CalorieContext';
import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';
import { GameScene } from './GameKit';

const milestones = [
  [1, 2, 'leaf', '#148360'],
  [3, 3, 'flame', '#D8591B'],
  [7, 5, 'star', '#2568C9'],
  [14, 10, 'flash', '#7142C1'],
  [30, 20, 'diamond', '#087993'],
  [100, 50, 'trophy', '#AE5D09'],
] as const;

function Medal({ item: [, , icon, color], earned }: { item: typeof milestones[number]; earned: boolean }) {
  const { isDark } = useAppTheme();
  const rim = earned ? '#FFCC59' : isDark ? '#536174' : '#C6CDD0';
  return (
    <View style={styles.medal}>
      <Svg width={60} height={64} viewBox="0 0 60 64" style={StyleSheet.absoluteFill}>
        <Path d="M30 3 56 13V29Q56 50 30 62Q4 50 4 29V13Z" fill={earned ? '#975119' : rim} />
        <Path d="M30 1 56 11V27Q56 48 30 59Q4 48 4 27V11Z" fill={rim} />
        <Path d="M30 6 51 14V27Q51 44 30 54Q9 44 9 27V14Z" fill={earned ? color : isDark ? '#2D3846' : '#E8ECEE'} />
        <Path d="M30 6 51 14V19L9 33V14Z" fill="#FFFFFF" opacity={0.14} />
      </Svg>
      <Ionicons name={icon} size={26} color={earned ? '#FFF9DA' : isDark ? '#8997AC' : '#879399'} />
      <View style={[styles.indicator, {backgroundColor: earned ? '#12684D' : '#536174'}]}>
        <Ionicons name={earned ? 'checkmark' : 'lock-closed'} size={12} color="white" />
      </View>
    </View>
  );
}

export function ProfilePage({ details }: { details: [string, string | number | undefined][] }) {
  const { name, linked, editName } = useAccount();
  const { loggingStreak: { currentStreak, longestStreak }, entries } = useCalories();
  const { t } = useLanguage();
  const theme = useAppTheme();
  const { width } = useWindowDimensions();
  const card = [styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }];
  const ink = { color: theme.text };
  const muted = { color: theme.mutedText };
  const { claimBadge, transactions, walletReady, retryWallet, isLoading, tokenBalance } = useTokens();
  const { showToast } = useToast();
  const [pending, setPending] = useState<number | null>(null);
  const claimed = new Set(transactions.filter(tx => tx.type === 'badge_reward').map(tx => parseInt(tx.reason, 10)));
  const best = Math.max(longestStreak, ...Array.from(claimed).filter(day => milestones.some(([d]) => d === day)));
  const next = milestones.find(([days]) => days > best)?.[0];

  async function collect(days: number) {
    if (pending !== null) return;
    setPending(days);
    const amount = await claimBadge(days);
    setPending(null);
    if (amount === null) {
      showToast({ title: t('profile.failed') });
    } else {
      showToast({ type: 'success', title: amount ? '+' + amount + ' ' + t('settings.tokens') : t('profile.claimed') });
    }
  }
  const stats = [
    [t('settings.dailyStreak'), currentStreak],
    [t('profile.best'), best],
    [t('history.logged'), new Set(entries.map(e => e.date || e.createdAt.slice(0, 10))).size],
  ] as const;
  return (
    <>
      <View style={card}>
        <View style={styles.banner}>
          <View style={[StyleSheet.absoluteFill, { right: width < 370 ? -48 : 0 }]}><GameScene world="keep" /></View>
          <Image source={require('../../assets/brand/mark.png')} accessible={false} style={styles.knight} />
          <View style={{flex: 1, gap: 5}}>
            <Text style={[styles.name, name.length > 10 && styles.longName]}>{name}</Text>
            {linked ? <Text style={styles.rename}>{t('pair.linked')}</Text> :
              <Pressable accessibilityRole="button" onPress={editName} hitSlop={6}
                style={({pressed}) => [styles.edit, {opacity: pressed ? 0.7 : 1}]}>
                <Ionicons name="pencil" size={14} color="#FFE294" />
                <Text style={styles.rename}>{t('auth.rename')}</Text>
              </Pressable>}
          </View>
        </View>
        <View style={styles.stats}>
          {stats.map(([title, value]) => (
            <View key={title} style={{flex: 1, alignItems: 'center'}}>
              <Text style={[styles.score, ink]}>{value}</Text>
              <Text style={[styles.caption, muted]}>{title}</Text>
            </View>
          ))}
        </View>
      </View>
      {transactions.some(tx=>tx.type==='badge_reward'&&tx.reason?.startsWith('Weekly quest · 7 days ·'))&&
        <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
          <Medal item={milestones[5]} earned/>
          <Text style={[ink,{fontSize:17,fontWeight:'800'}]}>{t('wp.badge')}</Text>
        </View>}
      <View style={[...card, styles.section]}>
        <View style={styles.row}>
          <Text accessibilityRole="header" style={[styles.title, ink]}>{t('profile.badges')}</Text>
          <View style={{flexDirection: 'row', alignItems: 'center', gap: 5}}>
            <StarCoin size={21} />
            <Text style={[styles.value, ink]}>{tokenBalance}</Text>
          </View>
        </View>
        <View style={styles.row}>
          <Text style={[styles.caption, muted]}>{t('profile.earned')}</Text>
          <Text style={[styles.value, {color: theme.isDark ? '#CAB3FF' : '#6840AE'}]}>
            {milestones.filter(([days]) => days <= best).length} / {milestones.length}
          </Text>
        </View>
        <View style={styles.grid}>
          {milestones.map(item => {
            const [days, reward] = item;
            const done = claimed.has(days);
            const earned = days <= best;
            const available = earned && !done;
            const label = days + ' ' + t(days === 1 ? 'today.day' : 'today.days');
            const status = t(done ? 'profile.claimed' : earned ? 'profile.claim' : 'profile.locked');
            return (
              <Pressable key={days} accessibilityRole={available ? 'button' : 'text'}
                accessibilityLabel={[label, status, reward, t('settings.tokens')].join(', ')}
                disabled={!available || pending !== null || !walletReady || isLoading}
                onPress={() => collect(days)}
                style={({pressed}) => [styles.slot, pressed && {opacity: 0.7}]}>
                <Medal item={item} earned={earned} />
                <Text style={[styles.caption, earned ? ink : muted]}>{label}</Text>
                <View style={[styles.prize, available && styles.claim]}>
                  {pending === days ? <ActivityIndicator size="small" color="#492A07" /> : done ?
                    <Text style={[styles.caption, {color: theme.primary}]}>{status}</Text> :
                    <>
                      {available && <Text style={[styles.caption, {color: '#492A07'}]}>{status}</Text>}
                      <View style={{flexDirection: 'row', alignItems: 'center', gap: 2}}>
                        <StarCoin size={16} />
                        <Text style={[styles.caption, available ? {color: '#492A07'} : muted]}>{reward}</Text>
                      </View>
                    </>}
                </View>
              </Pressable>
            );
          })}
        </View>
        {!walletReady && !isLoading && (
          <Pressable accessibilityRole="button" onPress={retryWallet} style={{padding: 10}}>
            <Text style={[styles.caption, ink]}>{t('settings.tokens')} · {t('common.retry')}</Text>
          </Pressable>
        )}
        {next && <View style={{gap: 8}}>
          <View style={styles.row}>
            <Text style={[styles.value, ink]}>{t('profile.next')}</Text>
            <Text style={[styles.caption, muted]}>{currentStreak} / {next} {t(next === 1 ? 'today.day' : 'today.days')}</Text>
          </View>
          <View style={[styles.track, {backgroundColor: theme.chipBackground}]}>
            <View style={[styles.fill, {width: `${100 * currentStreak / next}%`}]} />
          </View>
        </View>}
      </View>
      <KitchenLink freeze />
      <View style={[...card, styles.section]}>
        <Text accessibilityRole="header" style={[styles.title, ink]}>{t('profile.details')}</Text>
        {details.map(([label, value]) => value == null ? null : (
          <View key={label} style={styles.row}>
            <Text style={[styles.label, muted]}>{label}</Text>
            <Text style={[styles.value, ink]}>{value}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: {borderWidth: 1, borderBottomWidth: 3, borderRadius: 24, overflow: 'hidden'},
  banner: {flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 110, padding: 14},
  knight: {width: 78, height: 78, resizeMode: 'contain'},
  name: {fontSize: 23, fontWeight: '900', color: 'white', textShadowColor: '#261345', textShadowRadius: 4},
  longName: {backgroundColor: '#291750E6', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, fontSize: 20, alignSelf: 'flex-start'},
  edit: {flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6,
    paddingHorizontal: 12, minHeight: 34, backgroundColor: '#291750', borderRadius: 18},
  rename: {color: '#FFE294', fontSize: 14, fontWeight: '700', flexShrink: 1},
  stats: {flexDirection: 'row', paddingVertical: 14, paddingHorizontal: 6},
  score: {fontSize: 22, fontWeight: '900'},
  caption: {textAlign: 'center', fontSize: 13, fontWeight: '700', flexShrink: 1},
  section: {padding: 17, gap: 15},
  row: {flexDirection: 'row', gap: 10, justifyContent: 'space-between', alignItems: 'center'},
  title: {fontSize: 19, fontWeight: '900', flexShrink: 1},
  grid: {flexDirection: 'row', flexWrap: 'wrap', rowGap: 14},
  prize: {minHeight: 32, paddingHorizontal: 4, paddingVertical: 3, borderRadius: 12, flexDirection: 'row',
    flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', maxWidth: '100%', gap: 3},
  claim: {backgroundColor: '#FFDA71', borderBottomWidth: 3, borderBottomColor: '#CF861D'},
  slot: {width: '33.33%', alignItems: 'center', gap: 5},
  medal: {width: 60, height: 64, alignItems: 'center', justifyContent: 'center', paddingBottom: 6},
  indicator: {position: 'absolute', bottom: 3, right: 0, width: 19, height: 19,
    borderRadius: 10, alignItems: 'center', justifyContent: 'center'},
  track: {height: 8, borderRadius: 4, overflow: 'hidden'},
  fill: {height: 8, backgroundColor: '#9162E9', borderRadius: 4},
  label: {fontSize: 15, flexShrink: 1},
  value: {fontSize: 15, fontWeight: '700', textAlign: 'right', flexShrink: 1},
});
