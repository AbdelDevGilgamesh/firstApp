import { useIsFocused } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAccount } from '@/src/context/AccountContext';
import { useLanguage } from '@/src/context/LanguageContext';
import { useTokens } from '@/src/context/TokenContext';
import { catalog, matchProduct, type Item } from '@/src/services/tokenCatalog';
import {
  checkout, forgetOrder, hasStore, manage, openShop, playProducts, privacy, receiptStatus,
  refreshPreview, sandbox, storeLedger, terms, testStore, type Order, type Shop,
} from '@/src/services/tokenStore';
import { useAppTheme } from '@/src/theme/appTheme';
import { StarCoin } from './StarCoin';

export function TokenShop() {
  const theme = useAppTheme();
  const { t, language } = useLanguage();
  const { linked, device } = useAccount();
  const { walletReady, syncReward } = useTokens();
  const focused = useIsFocused();
  const [monthly, setMonthly] = useState(false);
  const [shop, setShop] = useState<Shop>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');
  const [pending, setPending] = useState<Order>();
  const [delayed, setDelayed] = useState(false);
  const visible = useRef(false);
  const locked = useRef(false);
  const ready = hasStore && walletReady && !linked;
  const accent = theme.isDark ? '#CEB8FF' : '#6634A8';

  const load = useCallback(async (restore = false) => {
    if (!ready || locked.current || !visible.current) return;
    locked.current = true;
    setBusy('loading');
    try {
      const updated = await openShop(restore);
      setShop(updated);
      if (updated.pending) setPending(current => current ?? updated.pending);
      if (restore) setMessage(updated.active ? 'restored' : 'none');
      else setMessage(current => current === 'failed' ? '' : current);
    } catch {
      setShop(undefined);
      setMessage('failed');
    } finally {
      locked.current = false;
      setBusy('');
    }
  }, [ready]);

  useEffect(() => {
    visible.current = focused;
    if (!focused) return;
    void load();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void load();
    });
    return () => { visible.current = false; listener.remove(); };
  }, [focused, load]);

  const customer = shop?.customer;
  useEffect(() => {
    if (!testStore || !focused || !ready || !customer) return;
    let current = true;
    const timer = setInterval(async () => {
      if (locked.current || AppState.currentState !== 'active') return;
      try {
        const info = await refreshPreview(customer);
        if (!current || locked.current) return;
        setShop(old => old?.customer === customer ? { ...old, ...info } : old);
      } catch { /* Keep the last preview until the next refresh. */ }
    }, 30000);
    return () => { current = false; clearInterval(timer); };
  }, [customer, ready, focused]);

  useEffect(() => {
    if (testStore || !focused || !hasStore || !walletReady) return;
    let mounted = true;
    let checking = false;
    async function poll() {
      if (checking || AppState.currentState !== 'active') return;
      checking = true;
      try {
        const { latest, customer } = await storeLedger();
        if (mounted && latest) await syncReward(latest);
        if (!mounted || !pending?.receipt || pending.customer !== customer) return;
        const status = await receiptStatus(pending);
        if (!mounted || !status) return;
        const synced = await syncReward(status.tx);
        if (!mounted || !synced) return;
        await forgetOrder(pending);
        if (!mounted) return;
        setPending(undefined);
        setMessage(status.refunded ? 'refund' : 'paid');
        if (pending.item.monthly) void load();
      } catch { /* Reconcile again on the next check or wallet refresh. */ }
      finally { checking = false; }
    }
    void poll();
    const timer = setInterval(poll, pending && !delayed ? 3000 : 45000);
    const resume = AppState.addEventListener('change', state => { if (state === 'active') void poll(); });
    return () => { mounted = false; clearInterval(timer); resume.remove(); };
  }, [focused, walletReady, pending, delayed, syncReward, load]);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setDelayed(true), 60000);
    return () => clearTimeout(timer);
  }, [pending]);

  async function buy(item: Item) {
    if (!shop || locked.current || pending || !ready) return;
    locked.current = true;
    setBusy(item.id);
    setMessage('');
    try {
      const result = await checkout(shop, item, () => visible.current && AppState.currentState === 'active');
      if (typeof result === 'string') setMessage(result);
      else if ('testBalance' in result) {
        setShop({ ...shop, ...result });
        setMessage('testSuccess');
      } else {
        setDelayed(false);
        setPending(result);
      }
    } catch { setMessage(testStore ? 'testFailed' : 'failed'); }
    finally { locked.current = false; setBusy(''); }
  }

  const choices = catalog.filter(i => i.monthly === monthly);
  const existing = monthly && !!shop?.active;
  const unavailable = !ready || (!testStore && (!privacy || !terms)) || !shop?.products.length;
  const notice = linked ? 'owner' : pending ? 'pending' : message || (busy === 'loading' ? 'loading' : busy ? '' :
    existing ? 'active' : unavailable ? 'offline' : device && !testStore ? 'device' : '');
  function action(label: string, fn: () => void) {
    return <Pressable accessibilityRole="button" disabled={!!busy} onPress={fn} style={s.link}>
      <Text style={[s.linkText, { color: theme.success }]}>{label}</Text>
    </Pressable>;
  }

  return (
    <View style={s.shop}>
      {testStore && <View style={[s.preview, { backgroundColor: theme.isDark ? '#30234F' : '#F0EAFE' }]}>
        <StarCoin size={30} />
        <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
          <Text style={[s.name, { color: accent }]}>
            {t('store.testBalance')} · {ready && shop?.testBalance != null ? shop.testBalance.toLocaleString(language) : '—'}
          </Text>
          <Text style={[s.note, { color: theme.mutedText }]}>{t('store.testMode')}</Text>
        </View>
      </View>}
      <View style={[s.switch, { backgroundColor: theme.surfaceMuted }]}>
        {[false, true].map(value => (
          <Pressable key={String(value)} accessibilityRole="tab" accessibilityState={{ selected: monthly === value }}
            onPress={() => setMonthly(value)} style={[s.tab, monthly === value && s.selected]}>
            <Text style={[s.tabText, { color: value === monthly ? 'white' : theme.text }]}>
              {t(value ? 'wallet.plans' : 'store.packs')}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={s.row}>
        {choices.map(item => {
          const product = shop?.products.find(p => matchProduct(item, p, playProducts));
          const disabled = unavailable || !product || !!busy || !!pending || existing;
          const price = product?.priceString ?? (!hasStore ? '$' + item.usd : '—');
          const label = t('today.tokens', { count: item.amount });
          const cost = monthly ? t('store.monthly', { price }) : price;
          const premium = item.amount === 600;
          const current = shop?.active === item.id;
          const button = current ? t('store.current') : busy === item.id ? '…' :
            !product || unavailable ? t('store.unavailable') : t(monthly ? 'store.subscribe' : 'store.buy');
          return (
            <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ disabled }}
              accessibilityLabel={[label, cost, button].join(', ')} disabled={disabled} onPress={() => buy(item)}
              style={({ pressed }) => [s.card, {
                backgroundColor: premium ? (theme.isDark ? '#2B2342' : '#F3EFFF') : theme.card,
                borderColor: premium ? (theme.isDark ? '#8763CA' : '#CCBBFF') : theme.cardBorder,
              }, pressed && { transform: [{ translateY: 2 }] }]}>
              <View style={s.stack}>
                {premium && <View style={s.left}><StarCoin size={26} /></View>}
                <View style={s.right}><StarCoin size={26} /></View>
                <View style={{ marginEnd: premium ? 0 : 13 }}><StarCoin size={34} /></View>
              </View>
              <Text style={[s.name, { color: theme.text }]}>{label}</Text>
              <Text style={[s.price, { color: theme.mutedText }]}>{cost}</Text>
              <View style={[s.buy, { backgroundColor: disabled ? theme.surfaceMuted : premium ? '#6940BD' : '#235C9E' }]}>
                <Text style={[s.tabText, { color: disabled ? theme.mutedText : 'white' }]}>{button}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {!testStore && <Text style={[s.note, { color: theme.mutedText }]}>{t(monthly ? 'store.recurring' : 'store.once')}</Text>}
      {sandbox && hasStore && <Text style={[s.note, { color: theme.mutedText }]}>{t('store.sandbox')}</Text>}
      {!!notice && <Text accessibilityLiveRegion="polite" style={[s.note, { color: accent }]}>{t('store.' + notice)}</Text>}
      {ready && <View style={s.actions}>
        {delayed && pending && action(t('store.return'), () => {
          void forgetOrder(pending).then(() => {
            setPending(undefined);
            setMessage('');
            void load();
          }).catch(() => setMessage('failed'));
        })}
        {!busy && !pending && (message === 'failed' || !shop?.products.length) && action(t('common.retry'), () => void load())}
        {monthly && !testStore && action(t('store.restore'), () => void load(true))}
        {monthly && !testStore && action(t('store.manage'), () => void manage(shop).catch(() => setMessage('failed')))}
        {terms && action(t('settings.termsConditions'), () => void Linking.openURL(terms!).catch(() => setMessage('failed')))}
        {privacy && action(t('settings.privacy'), () => void Linking.openURL(privacy!).catch(() => setMessage('failed')))}
      </View>}
    </View>
  );
}

const s = StyleSheet.create({
  shop: { gap: 9 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16 },
  switch: { flexDirection: 'row', padding: 4, borderRadius: 15 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 41, borderRadius: 12, padding: 5 },
  selected: { backgroundColor: '#6940BD' },
  tabText: { fontWeight: '800', fontSize: 14, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  card: { flexBasis: 128, flexGrow: 1, alignItems: 'center', gap: 5, borderWidth: 1, borderBottomWidth: 3, borderRadius: 18, padding: 10 },
  stack: { width: 56, height: 40, justifyContent: 'center', alignItems: 'center' },
  left: { position: 'absolute', left: 0 },
  right: { position: 'absolute', right: 0 },
  name: { fontSize: 17, fontWeight: '900', textAlign: 'center' },
  price: { fontSize: 14, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  buy: { alignSelf: 'stretch', minHeight: 44, borderRadius: 12, padding: 5, alignItems: 'center', justifyContent: 'center', marginTop: 'auto' },
  note: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
  link: { minHeight: 42, justifyContent: 'center' },
  linkText: { fontSize: 13, fontWeight: '800' },
});
