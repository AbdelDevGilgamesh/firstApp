import { kitchenHistory, kitchenOrder, KitchenError, type KitchenHistory, type Order, type Request } from '@/src/services/kitchen';
import { guestSessionLost } from '@/src/services/sessionProfile';
import AsyncStorage from '@/src/services/accountStorage';
import {
  createContext,
  PropsWithChildren,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { isSupabaseConfigured } from '@/src/lib/supabase';
import { changeWallet, readWallet, claimStreakReward } from '@/src/services/tokenDbService';

export type TokenTransaction = {
  id: string;
  type: 'initial' | 'spend' | 'purchase_test' | 'badge_reward' | 'ad_reward';
  amount: number;
  reason: string;
  createdAt: string;
};

type SpendReason =
  | 'scan_food'
  | 'add_meal'
  | 'unlock_water_intake'
  | 'meal_photo_estimate'
  | 'ai_meal_autofill'
  | 'ai_food_autofill'
  | 'internet_product_lookup';

type TokenContextValue = {
  kitchen: KitchenHistory;
  order: (request: Request) => Promise<Order | null>;
  refreshKitchen: () => Promise<boolean>;
  claimBadge: (days: number) => Promise<number | null>;
  walletReady: boolean;
  guestLost: boolean;
  retryWallet: () => void;
  syncReward: (tx: string) => Promise<boolean>;
  canAddTestTokens: boolean;
  addTokens: (amount: number) => Promise<boolean>;
  canSpendTokens: (amount: number) => boolean;
  getTokenBalance: () => number;
  isLoading: boolean;
  spendTokens: (amount: number, reason: SpendReason) => Promise<boolean>;
  tokens: number;
  tokenBalance: number;
  transactions: TokenTransaction[];
};

const TOKEN_BALANCE_KEY = isSupabaseConfigured ? 'firstapp.session-balance' : 'calorie-tracker.token-balance';
const TOKEN_TRANSACTIONS_KEY = isSupabaseConfigured ? 'firstapp.session-transactions' : 'calorie-tracker.token-transactions';
const INITIAL_TOKENS = 50;
const INITIAL_REASON = 'Free starter tokens';
const SPEND_REASON_LABELS: Record<SpendReason, string> = {
  add_meal: 'Add meal',
  ai_food_autofill: 'AI food autofill',
  ai_meal_autofill: 'AI meal autofill',
  internet_product_lookup: 'Internet product lookup',
  meal_photo_estimate: 'Meal photo estimate',
  scan_food: 'Scan food',
  unlock_water_intake: 'Unlock water intake',
};

const TokenContext = createContext<TokenContextValue | undefined>(undefined);

function createTransaction(
  type: TokenTransaction['type'],
  amount: number,
  reason: string,
): TokenTransaction {
  const now = new Date();

  return {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    amount,
    reason,
    createdAt: now.toISOString(),
  };
}

async function safeGetItem(key: string) {
  try {
    return await AsyncStorage.getItem(key);
  } catch (error) {
    console.warn(`Failed to read token storage key "${key}".`, error);
    return null;
  }
}

async function safeSetItem(key: string, value: string) {
  try {
    await AsyncStorage.setItem(key, value);
  } catch (error) {
    console.warn(`Failed to write token storage key "${key}".`, error);
  }
}

async function saveTokenState(balance: number, transactions: TokenTransaction[]) {
  await Promise.all([
    safeSetItem(TOKEN_BALANCE_KEY, String(balance)),
    safeSetItem(TOKEN_TRANSACTIONS_KEY, JSON.stringify(transactions)),
  ]);
}

function parseTransactions(value: string | null) {
  if (!value) {
    return [];
  }

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as TokenTransaction[]) : [];
  } catch (error) {
    console.warn('Failed to parse token transactions.', error);
    return [];
  }
}

function mapDbTransaction(transaction: {
  id: string;
  type: TokenTransaction['type'];
  amount: number;
  reason: string;
  created_at: string;
}): TokenTransaction {
  return {
    id: transaction.id,
    type: transaction.type,
    amount: transaction.amount,
    reason: Object.prototype.hasOwnProperty.call(SPEND_REASON_LABELS, transaction.reason)
      ? SPEND_REASON_LABELS[transaction.reason as SpendReason] :
        transaction.reason?.startsWith('Weekly quest ·') ? transaction.reason.split(' · ').slice(0,3).join(' · ') : transaction.reason,
    createdAt: transaction.created_at,
  };
}

export function TokenProvider({ children }: PropsWithChildren) {
  const [kitchen, setKitchen] = useState<KitchenHistory>({items:[], frozen:[]});
  const revision = useRef(0);
  async function refreshKitchen() {
    const before = revision.current;
    const history = await kitchenHistory().catch(() => null);
    if (history && before === revision.current) setKitchen(history);
    return !!history;
  }

  const [tokenBalance, setTokenBalance] = useState(INITIAL_TOKENS);
  const [transactions, setTransactions] = useState<TokenTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [attempt, retry] = useState(0);
  const [guestLost, setGuestLost] = useState(false);
  const [ready, setReady] = useState(false);
  const [canAddTestTokens, setTester] = useState(!isSupabaseConfigured);
  const current = useRef({ balance: 0, history: [] as TokenTransaction[] });
  const busy = useRef(false);

  async function commit(balance: number, history: TokenTransaction[]) {
    current.current = { balance, history };
    setTokenBalance(balance);
    setTransactions(history);
    await saveTokenState(balance, history);
  }

  useEffect(() => {
    let mounted = true;
    async function hydrate() {
      let verified = false;
      try {
        const raw = await safeGetItem(TOKEN_BALANCE_KEY);
        const history = parseTransactions(await safeGetItem(TOKEN_TRANSACTIONS_KEY));
        const balance = raw !== null && Number.isSafeInteger(Number(raw)) && Number(raw) >= 0
          ? Number(raw) : INITIAL_TOKENS;
        if (!mounted) return;
        setTokenBalance(balance);
        setTransactions(history);
        if (!isSupabaseConfigured) {
          await commit(balance, raw === null ? [createTransaction('initial', balance, INITIAL_REASON)] : history);
          if (mounted) setReady(true);
          return;
        }
        const remote = await readWallet();
        if (!mounted || !remote) return;
        verified = true;
        setGuestLost(false);
        setTester(remote.tester);
        void refreshKitchen();
        await commit(remote.balance, remote.transactions.map(mapDbTransaction));
        if (mounted) setReady(true);
      } catch {
        console.warn('Wallet unavailable. Cached balance is read-only.');
      } finally {
        if (mounted && isSupabaseConfigured && !verified) {
          const lost = await guestSessionLost().catch(() => false);
          if (mounted) {
            setReady(false);
            setGuestLost(lost);
            if (lost) setTransactions([]);
          }
        }
        if (mounted) setIsLoading(false);
      }
    }
    void hydrate();
    return () => { mounted = false; };
  }, [attempt]);

  function getTokenBalance() {
    return tokenBalance;
  }

  function canSpendTokens(amount: number) {
    return ready && !busy.current && Number.isSafeInteger(amount) && amount > 0 && current.current.balance >= amount;
  }

  async function syncReward(tx: string) {
    if (current.current.history.some(item => item.id === tx)) return true;
    if (busy.current || !ready || isLoading) return false;
    busy.current = true;
    try {
      const remote = await readWallet();
      if (!remote?.transactions.some(item => item.id === tx)) return false;
      await commit(remote.balance, remote.transactions.map(mapDbTransaction));
      return true;
    } catch {
      return false;
    } finally {
      busy.current = false;
    }
  }

  async function mutate(amount: number, action: SpendReason | 'test_100' | 'test_200') {
    if (!ready || busy.current) return false;
    busy.current = true;
    try {
      const local = createTransaction(amount > 0 ? 'purchase_test' : 'spend', amount,
        action === 'test_100' || action === 'test_200' ? 'Test purchase' : SPEND_REASON_LABELS[action]);
      if (!isSupabaseConfigured) {
        await commit(current.current.balance + amount, [local, ...current.current.history]);
        return true;
      }
      const result = await changeWallet(action, local.id);
      if (!result) return false;
      const item = mapDbTransaction(result.transaction);
      await commit(result.balance, [item, ...current.current.history.filter(t => t.id !== item.id)]);
      return true;
    } catch {
      console.warn('Wallet change could not be confirmed.');
      return false;
    } finally {
      busy.current = false;
    }
  }

  async function order(request: Request): Promise<Order | null> {
    if (!ready || isLoading || busy.current) return null;
    busy.current = true;
    try {
      const result = await kitchenOrder(request);
      if (!result) return null;
      const tx = mapDbTransaction(result.transaction);
      const item: Order = result.item;
      revision.current++;
      setKitchen(previous => item.frozen
        ? {...previous, frozen: Array.from(new Set([...previous.frozen,item.frozen]))}
        : {...previous, items:[item,...previous.items.filter(i=>i.request_id!==item.request_id)].slice(0,30)});
      await commit(result.balance, [tx,...current.current.history.filter(t=>t.id!==tx.id)]);
      void refreshKitchen();
      return item;
    } catch (error) {
      if (error instanceof KitchenError) throw error;
      return null;
    } finally {
      busy.current = false;
    }
  }

  // A zero reward means another request already collected this badge.
  async function claimBadge(days: number): Promise<number | null> {
    if (!ready || busy.current || isLoading) return null;
    busy.current = true;
    try {
      const result = await claimStreakReward(days);
      if (!result) return null;
      const item = mapDbTransaction(result.transaction);
      await commit(result.balance, [item, ...current.current.history.filter(t => t.id !== item.id)]);
      return result.credited ? item.amount : 0;
    } catch {
      return null;
    } finally {
      busy.current = false;
    }
  }

  async function addTokens(amount: number) {
    if (!isSupabaseConfigured && (amount === 300 || amount === 600)) {
      if (!ready || busy.current) return false;
      busy.current = true;
      try {
        const preview = createTransaction('purchase_test', amount, 'Subscription preview');
        await commit(current.current.balance + amount, [preview, ...current.current.history]);
        return true;
      } finally {
        busy.current = false;
      }
    }
    if (!canAddTestTokens || (amount !== 100 && amount !== 200)) return false;
    return mutate(amount, amount === 100 ? 'test_100' : 'test_200');
  }

  async function spendTokens(amount: number, reason: SpendReason) {
    if (!canSpendTokens(amount)) return false;
    return mutate(-amount, reason);
  }

  const value = useMemo(
    () => ({
      kitchen, order, refreshKitchen,
      claimBadge,
      walletReady: ready,
      guestLost,
      syncReward,
      retryWallet: () => { setIsLoading(true); retry(n => n + 1); },
      canAddTestTokens,
      addTokens,
      canSpendTokens,
      getTokenBalance,
      isLoading,
      spendTokens,
      tokens: tokenBalance,
      tokenBalance,
      transactions,
    }),
    [kitchen, isLoading, ready, guestLost, canAddTestTokens, tokenBalance, transactions],
  );

  return <TokenContext.Provider value={value}>{children}</TokenContext.Provider>;
}

export function useTokens() {
  const context = useContext(TokenContext);

  if (!context) {
    throw new Error('useTokens must be used inside TokenProvider');
  }

  return context;
}
