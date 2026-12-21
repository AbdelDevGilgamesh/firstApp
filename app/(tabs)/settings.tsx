import { WATER_UNLOCK_COST } from '@/src/components/WaterQuest';
import { DeviceLink } from '@/src/components/DeviceLink';
import { useAccount } from '@/src/context/AccountContext';
import { isSupabaseConfigured } from '@/src/lib/supabase';
import { GuestRecovery } from '@/src/components/GuestRecovery';
import { GameScene, GameBadge, GameTitle, raised } from '@/src/components/GameKit';
import { appIcons } from '@/src/icons/appIcons';

import { designTypography, softShadow } from '@/src/theme/designSystem';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { loadProfileId } from '@/src/services/sessionProfile';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';

import { AppConfirmSheet } from '@/src/components/AppConfirmSheet';
import { Screen } from '@/src/components/Screen';
import { PressableScale } from '@/src/components/PressableScale';
import { useAppDialog } from '@/src/context/AppDialogContext';
import { useCalories } from '@/src/context/CalorieContext';
import { useLanguage } from '@/src/context/LanguageContext';
import { TokenTransaction, useTokens } from '@/src/context/TokenContext';
import { useToast } from '@/src/context/ToastContext';
import { APP_LANGUAGES, AppLanguage } from '@/src/i18n';
import { updateProfileNutrition } from '@/src/services/nutritionProfileDbService';
import { loadNutritionProfile, saveNutritionProfile } from '@/src/storage';
import { useAppTheme } from '@/src/theme/appTheme';
import { StarCoin } from '@/src/components/StarCoin';
import {
  ActivityLevel,
  DEFAULT_NUTRITION_PROFILE,
  NutritionGoal,
  NutritionProfile,
  NutritionSex,
  NutritionStyle,
  TargetPace,
  estimateNutritionTargets,
  validateNutritionProfileNumber,
} from '@/src/utils/nutritionTargets';
import { validateNumberRange } from '@/src/utils/validation';

type SettingsPanel =
  | 'main'
  | 'appearance'
  | 'tokens'
  | 'dailyGoal'
  | 'nutritionProfile'
  | 'language'
  | 'sync'
  | 'about';
type NutritionProfileStep = 'goal' | 'style' | 'bodyInfo' | 'targets';
const panelIcons = {
  main: appIcons.settingsActive, appearance: appIcons.appearance, language: appIcons.language,
  dailyGoal: appIcons.goals, nutritionProfile: appIcons.profile, tokens: appIcons.wallet,
  sync: appIcons.sync, about: appIcons.info,
} as const;


type WizardIcon = React.ComponentProps<typeof Ionicons>['name'];
const stages = {
  goal: { world: 'camp', icon: 'flag' },
  style: { world: 'lake', icon: 'restaurant' },
  bodyInfo: { world: 'ruins', icon: 'body' },
  targets: { world: 'keep', icon: 'trophy' },
} as const;
const violet = '#6940BD';

const GOAL_OPTIONS: Array<{ icon: WizardIcon; value: NutritionGoal; subtitleKey: string }> = [
  { value: 'maintain', icon: 'scale-outline', subtitleKey: 'nutritionProfile.maintainSubtitle' },
  { value: 'build_muscle', icon: 'barbell', subtitleKey: 'nutritionProfile.buildMuscleSubtitle' },
  { value: 'cut', icon: 'flame', subtitleKey: 'nutritionProfile.cutSubtitle' },
  { value: 'performance', icon: 'flash', subtitleKey: 'nutritionProfile.performanceSubtitle' },
  { value: 'eat_healthier', icon: 'leaf', subtitleKey: 'nutritionProfile.eatHealthierSubtitle' },
  { value: 'custom', icon: 'options', subtitleKey: 'nutritionProfile.customSubtitle' },
];

const STYLE_OPTIONS: Array<{ value: NutritionStyle; icon: React.ComponentProps<typeof Ionicons>['name']; descriptionKey: string }> = [
  { value: 'balanced', icon: appIcons.meal, descriptionKey: 'nutritionProfile.balancedDescription' },
  { value: 'high_protein', icon: appIcons.eggOutline, descriptionKey: 'nutritionProfile.highProteinDescription' },
  { value: 'low_carb', icon: appIcons.leaf, descriptionKey: 'nutritionProfile.lowCarbDescription' },
  { value: 'keto', icon: appIcons.water, descriptionKey: 'nutritionProfile.ketoDescription' },
  { value: 'mediterranean', icon: appIcons.sunnyOutline, descriptionKey: 'nutritionProfile.mediterraneanDescription' },
  { value: 'vegetarian', icon: appIcons.nutrition, descriptionKey: 'nutritionProfile.vegetarianDescription' },
  { value: 'bulking', icon: appIcons.protein, descriptionKey: 'nutritionProfile.bulkingDescription' },
  { value: 'cutting', icon: appIcons.goals, descriptionKey: 'nutritionProfile.cuttingDescription' },
  { value: 'custom', icon: appIcons.optionsOutline, descriptionKey: 'nutritionProfile.customStyleDescription' },
];

const SEX_OPTIONS: Array<{ value: NutritionSex; labelKey: string }> = [
  { value: 'male', labelKey: 'nutritionProfile.male' },
  { value: 'female', labelKey: 'nutritionProfile.female' },
  { value: 'unspecified', labelKey: 'nutritionProfile.preferNotToSay' },
];

const ACTIVITY_OPTIONS: Array<{ value: ActivityLevel; labelKey: string }> = [
  { value: 'sedentary', labelKey: 'nutritionProfile.sedentary' },
  { value: 'light', labelKey: 'nutritionProfile.lightlyActive' },
  { value: 'moderate', labelKey: 'nutritionProfile.moderatelyActive' },
  { value: 'very_active', labelKey: 'nutritionProfile.veryActive' },
  { value: 'athlete', labelKey: 'nutritionProfile.athlete' },
];

const PACE_OPTIONS: Array<{ value: TargetPace; labelKey: string }> = [
  { value: 'slow', labelKey: 'nutritionProfile.slow' },
  { value: 'moderate', labelKey: 'nutritionProfile.moderatePace' },
  { value: 'aggressive', labelKey: 'nutritionProfile.aggressive' },
];


export default function SettingsScreen() {
  const { onboarding, complete, signOut, name, device, editName, linked } = useAccount();
  const theme = useAppTheme();
  const { language, setLanguage, t } = useLanguage();
  const { showDialog } = useAppDialog();
  const { showToast } = useToast();
  const params = useLocalSearchParams<{ panel?: string }>();
  const {
    dailyGoal,
    loggingStreak,
    macroGoals,
    todayDashboardStyle,
    updateDailyGoal,
    updateMacroGoals,
    updateTodayDashboardStyle,
    updateWaterGoalGlasses,
    updateWaterIntakeUnlocked,
    waterGoalGlasses,
    waterIntakeUnlocked,
  } = useCalories();
  const { walletReady, guestLost, retryWallet, isLoading: walletLoading, canAddTestTokens, addTokens, canSpendTokens, spendTokens, tokenBalance, transactions } = useTokens();
  const [pairing, setPairing] = useState(false);
  const [activePanel, setActivePanel] = useState<SettingsPanel>(onboarding ? 'nutritionProfile' : 'main');
  const [goal, setGoal] = useState(String(dailyGoal));
  const [waterGoal, setWaterGoal] = useState(String(waterGoalGlasses));
  const [isSaving, setIsSaving] = useState(false);
  const [previewTokens, setPreviewTokens] = useState(0);
  const [isAddingTokens, setIsAddingTokens] = useState(false);
  const [isUnlockingWater, setIsUnlockingWater] = useState(false);
  const [nutritionProfile, setNutritionProfile] = useState<NutritionProfile>(DEFAULT_NUTRITION_PROFILE);
  const [manualTargets, setManualTargets] = useState({
    calories: String(dailyGoal),
    protein: String(macroGoals.protein),
    carbs: String(macroGoals.carbs),
    fat: String(macroGoals.fat),
  });
  const [isEditingManualTargets, setIsEditingManualTargets] = useState(false);
  const [isSavingNutritionProfile, setIsSavingNutritionProfile] = useState(false);
  const [nutritionProfileStep, setNutritionProfileStep] = useState<NutritionProfileStep>('goal');
  const [isCustomTargetsConfirmVisible, setIsCustomTargetsConfirmVisible] = useState(false);
  const [isUpdateTargetsConfirmVisible, setIsUpdateTargetsConfirmVisible] = useState(false);
  const [hasSavedNutritionTargets, setHasSavedNutritionTargets] = useState(false);

  useEffect(() => {
    setGoal(String(dailyGoal));
  }, [dailyGoal]);

  useEffect(() => {
    setWaterGoal(String(waterGoalGlasses));
  }, [waterGoalGlasses]);

  useEffect(() => {
    let isMounted = true;

    loadNutritionProfile().then((storedProfile) => {
      if (!isMounted) {
        return;
      }

      const nextProfile = storedProfile ?? {
        ...DEFAULT_NUTRITION_PROFILE,
        targets: {
          calories: dailyGoal,
          protein: macroGoals.protein,
          carbs: macroGoals.carbs,
          fat: macroGoals.fat,
          explanation: [],
          warnings: [],
        },
      };

      setNutritionProfile(nextProfile);
      setHasSavedNutritionTargets(Boolean(storedProfile?.targets?.calories || storedProfile?.updatedAt));
      setManualTargets({
        calories: String(nextProfile.targets?.calories ?? dailyGoal),
        protein: String(nextProfile.targets?.protein ?? macroGoals.protein),
        carbs: String(nextProfile.targets?.carbs ?? macroGoals.carbs),
        fat: String(nextProfile.targets?.fat ?? macroGoals.fat),
      });
      setIsEditingManualTargets(nextProfile.goal === 'custom' || nextProfile.style === 'custom');
    });

    return () => {
      isMounted = false;
    };
  }, [dailyGoal, macroGoals.carbs, macroGoals.fat, macroGoals.protein]);

  useFocusEffect(
    useCallback(() => {
      setActivePanel(onboarding ? 'nutritionProfile' : params.panel === 'goals' ? 'dailyGoal' : params.panel === 'tokens' ? 'tokens' : 'main');

      return () => {
        setActivePanel('main');
      };
    }, [params.panel, onboarding]),
  );

  const parsedGoal = Number(goal);
  const goalError = validateNumberRange(goal, 'Daily goal', 500, 10000);
  const isGoalValid = !goalError;
  const parsedWaterGoal = Number(waterGoal);
  const waterGoalError = validateNumberRange(waterGoal, 'Water goal', 1, 20);
  const isWaterGoalValid = !waterGoalError;
  const ageText = nutritionProfile.age ? String(nutritionProfile.age) : '';
  const heightText = nutritionProfile.heightCm ? String(nutritionProfile.heightCm) : '';
  const weightText = nutritionProfile.weightKg ? String(nutritionProfile.weightKg) : '';
  const ageError = validateNutritionProfileNumber(ageText, t('nutritionProfile.age'), 13, 100);
  const heightError = validateNutritionProfileNumber(heightText, t('nutritionProfile.heightCm'), 100, 230);
  const weightError = validateNutritionProfileNumber(weightText, t('nutritionProfile.weightKg'), 30, 250);
  const estimatedTargets = useMemo(
    () => estimateNutritionTargets(nutritionProfile),
    [nutritionProfile],
  );
  const manualTargetErrors = {
    calories: validateNumberRange(manualTargets.calories, t('nutrition.calories'), 0, 10000, { inclusiveMin: false }),
    protein: validateNumberRange(manualTargets.protein, t('nutrition.protein'), 0, 1000),
    carbs: validateNumberRange(manualTargets.carbs, t('nutrition.carbs'), 0, 1000),
    fat: validateNumberRange(manualTargets.fat, t('nutrition.fat'), 0, 1000),
  };
  const hasManualTargetErrors = Object.values(manualTargetErrors).some(Boolean);
  const isManualTargetsMode = isEditingManualTargets || !estimatedTargets;
  const activeTargets = isManualTargetsMode
    ? {
        calories: Math.round(Number(manualTargets.calories)),
        protein: Math.round(Number(manualTargets.protein)),
        carbs: Math.round(Number(manualTargets.carbs)),
        fat: Math.round(Number(manualTargets.fat)),
        explanation: [t('nutritionProfile.manualTargetsExplanation')],
        warnings: [],
      }
    : estimatedTargets;
  const isNutritionProfileValid =
    !ageError &&
    !heightError &&
    !weightError &&
    Boolean(activeTargets) &&
    (!isManualTargetsMode || !hasManualTargetErrors);
  const isBodyInfoCompleteForEstimate = Boolean(estimatedTargets);
  const isCustomProfilePath = nutritionProfile.goal === 'custom' || nutritionProfile.style === 'custom';
  const canAdvanceBodyInfo =
    !ageError && !heightError && !weightError && (isBodyInfoCompleteForEstimate || isCustomProfilePath);
  const nutritionProfileSummary =
    hasSavedNutritionTargets && nutritionProfile.targets
      ? `${nutritionProfile.targets.calories} kcal · ${t(`nutritionProfile.${goalKeyToTranslation(nutritionProfile.goal)}`)}`
      : t('nutritionProfile.summaryNotSet');
  const nutritionStyleSummary = hasSavedNutritionTargets
    ? `${t(`nutritionProfile.${goalKeyToTranslation(nutritionProfile.goal)}`)} · ${t(`nutritionProfile.${styleKeyToTranslation(nutritionProfile.style)}`)}`
    : t('settings.nutritionProfileSubtitle');
  const currentLanguageLabel = APP_LANGUAGES.find((option) => option.code === language)?.label ?? 'English';
  const waterSummary = waterIntakeUnlocked
    ? t('settings.dailyGoalGlasses', { count: waterGoalGlasses })
    : t('settings.lockedFeature');
  const streakSummary =
    loggingStreak.currentStreak > 0
      ? `${loggingStreak.currentStreak} ${loggingStreak.currentStreak === 1 ? t('today.day') : t('today.days')} · ${t('today.best', {
          count: loggingStreak.longestStreak,
          unit: loggingStreak.longestStreak === 1 ? t('today.day') : t('today.days'),
        })}`
      : t('today.startStreak');

  function updateNutritionProfileField<Key extends keyof NutritionProfile>(
    key: Key,
    value: NutritionProfile[Key],
  ) {
    setNutritionProfile((currentProfile) => ({
      ...currentProfile,
      [key]: value,
    }));
  }

  function updateNutritionProfileNumber(key: 'age' | 'heightCm' | 'weightKg', value: string) {
    const parsedValue = value.trim() ? Number(value) : undefined;

    setNutritionProfile((currentProfile) => ({
      ...currentProfile,
      [key]: Number.isFinite(parsedValue) ? parsedValue : undefined,
    }));
  }

  function handleSelectNutritionGoal(nextGoal: NutritionGoal) {
    updateNutritionProfileField('goal', nextGoal);

    if (nextGoal === 'custom') {
      setIsEditingManualTargets(true);
    } else if (nutritionProfile.style !== 'custom') {
      setIsEditingManualTargets(false);
    }
  }

  function handleSelectNutritionStyle(nextStyle: NutritionStyle) {
    updateNutritionProfileField('style', nextStyle);

    if (nextStyle === 'custom') {
      setIsEditingManualTargets(true);
    } else if (nutritionProfile.goal !== 'custom') {
      setIsEditingManualTargets(false);
    }
  }

  function updateManualTarget(key: keyof typeof manualTargets, value: string) {
    setIsEditingManualTargets(true);
    setManualTargets((current) => ({ ...current, [key]: value }));
  }

  function openNutritionProfileStepper() {
    setNutritionProfileStep('goal');
    setActivePanel('nutritionProfile');
  }

  function handleOpenNutritionProfile() {
    if (hasSavedNutritionTargets) {
      setIsUpdateTargetsConfirmVisible(true);
      return;
    }

    openNutritionProfileStepper();
  }

  function handleConfirmUpdateTargets() {
    setIsUpdateTargetsConfirmVisible(false);
    openNutritionProfileStepper();
  }

  function handleToggleManualTargets() {
    if (isEditingManualTargets) {
      setIsEditingManualTargets(false);
      return;
    }

    setIsCustomTargetsConfirmVisible(true);
  }

  function handleConfirmManualTargets() {
    setIsCustomTargetsConfirmVisible(false);
    setIsEditingManualTargets(true);
    showToast({
      message: t('nutritionProfile.customTargetsEnabledMessage'),
      title: t('nutritionProfile.customTargetsEnabled'),
      type: 'info',
    });
  }

  async function handleSaveGoal() {
    if (!isGoalValid || isSaving) {
      showToast({
        message: t('settings.checkGoalMessage'),
        title: t('settings.checkGoalTitle'),
        type: 'warning',
      });
      return;
    }

    setIsSaving(true);

    try {
      await updateDailyGoal(Math.round(parsedGoal));
      setActivePanel('main');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveWaterGoal() {
    if (!waterIntakeUnlocked || !isWaterGoalValid) {
      return;
    }

    await updateWaterGoalGlasses(Math.round(parsedWaterGoal));
  }

  async function handleApplyNutritionTargets() {
    if (!activeTargets || !isNutritionProfileValid || isSavingNutritionProfile) {
      Alert.alert(t('nutritionProfile.checkTargets'), t('nutritionProfile.completeProfileOrManualTargets'));
      return;
    }

    const nextTargets = {
      calories: Math.round(activeTargets.calories),
      protein: Math.round(activeTargets.protein),
      carbs: Math.round(activeTargets.carbs),
      fat: Math.round(activeTargets.fat),
      explanation: activeTargets.explanation,
      warnings: activeTargets.warnings,
    };
    const nextProfile: NutritionProfile = {
      ...nutritionProfile,
      targets: nextTargets,
      updatedAt: new Date().toISOString(),
    };

    setIsSavingNutritionProfile(true);

    try {
      setNutritionProfile(nextProfile);
      setManualTargets({
        calories: String(nextTargets.calories),
        protein: String(nextTargets.protein),
        carbs: String(nextTargets.carbs),
        fat: String(nextTargets.fat),
      });
      const profileId = await loadProfileId();
      if (!profileId || !(await updateProfileNutrition(profileId, nextProfile))) {
        throw new Error('Nutrition profile could not be saved');
      }
      await saveNutritionProfile(nextProfile);
      await updateDailyGoal(nextTargets.calories);
      await updateMacroGoals({
        protein: nextTargets.protein,
        carbs: nextTargets.carbs,
        fat: nextTargets.fat,
      });

      setHasSavedNutritionTargets(true);
      showToast({
        message: t('nutritionProfile.targetsUpdatedMessage'),
        title: t('nutritionProfile.targetsUpdated'),
        type: 'success',
      });
      if (onboarding) complete();
      else router.replace('/');
    } catch (error) {
      console.error('Nutrition profile apply error', error);
      showToast({
        message: 'Your nutrition targets were not updated. Try again.',
        title: 'Could not update targets',
        type: 'error',
      });
    } finally {
      setIsSavingNutritionProfile(false);
    }
  }

  async function handleUnlockWater() {
    if (waterIntakeUnlocked || isUnlockingWater) {
      return;
    }

    if (!canSpendTokens(WATER_UNLOCK_COST)) {
      showDialog({
        actions: [
          {
            label: t('common.cancel'),
            variant: 'secondary',
          },
          {
            label: t('settings.tokens'),
            onPress: () => setActivePanel('tokens'),
            variant: 'primary',
          },
        ],
        message: t('settings.unlockWaterNotEnoughTokensMessage'),
        title: t('settings.notEnoughTokensTitle'),
        variant: 'warning',
      });
      return;
    }

    setIsUnlockingWater(true);

    try {
      const didSpend = await spendTokens(WATER_UNLOCK_COST, 'unlock_water_intake');

      if (!didSpend) {
        showToast({
          message: t('settings.unlockFailedMessage'),
          title: t('settings.unlockFailedTitle'),
          type: 'error',
        });
        return;
      }

      await updateWaterIntakeUnlocked(true);
      showToast({
        message: t('settings.waterUnlockedMessage'),
        title: t('settings.waterUnlockedTitle'),
        type: 'success',
      });
    } finally {
      setIsUnlockingWater(false);
    }
  }

  function previewPlan(amount: 300 | 600) {
    if (isSupabaseConfigured) {
      // Never credit a hosted wallet or include preview points in spending checks.
      setPreviewTokens(current => current + amount);
      return;
    }
    void handleAddTestTokens(amount);
  }

  async function handleAddTestTokens(amount: number) {
    if (isAddingTokens || amount <= 0) {
      return;
    }

    setIsAddingTokens(true);

    try {
      if (!(await addTokens(amount))) showToast({ title: t('settings.walletUnavailable'), type: 'warning' });
    } finally {
      setIsAddingTokens(false);
    }
  }

  async function handleSelectLanguage(nextLanguage: AppLanguage) {
    await setLanguage(nextLanguage);
    showToast({
      title: t('toast.languageUpdated'),
      type: 'success',
    });
  }

  function renderHeader(title: string) {
    return (
      <View style={styles.headerRow}>
        {activePanel !== 'main' ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setActivePanel('main')}
            style={({ pressed }) => [
              styles.backButton,
              { backgroundColor: theme.chipBackground },
              pressed && styles.buttonPressed,
            ]}>
            <Text style={[styles.backButtonText, { color: theme.primary }]}>{t('common.back')}</Text>
          </Pressable>
        ) : null}
        <GameTitle small icon={panelIcons[activePanel]} tone="violet">{title}</GameTitle>
      </View>
    );
  }

  if (pairing) return <DeviceLink joinOnly={onboarding} onBack={() => setPairing(false)} />;

  if (activePanel === 'appearance') {
    return (
      <Screen>
        {renderHeader(t('settings.appearance'))}
        <SettingsCard>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('settings.theme')}</Text>
          <Text style={[styles.subtitle, { color: theme.mutedText }]}>
            {t('settings.chooseVisualStyle')}
          </Text>
          <View style={[styles.segmentedControl, { backgroundColor: theme.chipBackground }]}>
            <DashboardStyleButton
              isSelected={todayDashboardStyle === 'classic'}
              label={t('settings.classic')}
              onPress={() => updateTodayDashboardStyle('classic')}
            />
            <DashboardStyleButton
              isSelected={todayDashboardStyle === 'premiumDark'}
              label={t('settings.premiumDark')}
              onPress={() => updateTodayDashboardStyle('premiumDark')}
            />
          </View>
        </SettingsCard>
      </Screen>
    );
  }

  if (activePanel === 'tokens') {
    return (
      <Screen>
        {renderHeader(t('settings.tokens'))}
        <View style={styles.tokenBalanceHeader}>
          <GameScene world="keep" />
          <View style={{ zIndex: 1 }}><StarCoin size={44} /></View>
          <View style={styles.tokenBalanceTextGroup} accessibilityLiveRegion="polite">
            <Text style={styles.walletLabel}>{t(previewTokens ? 'wallet.preview' : 'wallet.balance')}</Text>
            <Text style={styles.walletBalance}>{walletReady ? tokenBalance + previewTokens : '—'}</Text>
            {previewTokens > 0 && walletReady && (
              <Text style={styles.walletDetail}>{t('wallet.spendable', { count: tokenBalance })}</Text>
            )}
          </View>
        </View>
          {guestLost && !walletLoading && <GuestRecovery />}
          {!guestLost && !walletReady && !walletLoading && (
            <Pressable accessibilityRole="button" onPress={retryWallet}>
              <Text style={[styles.subtitle, { color: theme.mutedText }]}>{t('settings.walletUnavailable')}</Text>
              <Text style={[styles.sectionTitle, { color: theme.success }]}>{t('scanProduct.tryAgain')}</Text>
            </Pressable>
          )}
        <View style={styles.walletSection}>
          <View style={styles.walletHeading}>
            <Text style={[styles.walletTitle, { color: theme.text }]}>{t('wallet.plans')}</Text>
            <Text style={[styles.previewTag, { color: theme.isDark ? '#D8BFFF' : violet,
              backgroundColor: theme.isDark ? '#352951' : '#EFE8FF' }]}>{t('wallet.test')}</Text>
          </View>
          <View style={styles.planRow}>
            {subscriptionPlans.map(({ amount, price }) => (
              <TokenPlan key={amount} amount={amount} price={price}
                disabled={!walletReady || isAddingTokens} onPress={() => previewPlan(amount)} />
            ))}
          </View>
          <Text style={[styles.walletHint, { color: theme.mutedText }]}>
            {t(isSupabaseConfigured ? 'wallet.previewHint' : 'wallet.localHint')}
          </Text>
          {previewTokens > 0 && (
            <Pressable accessibilityRole="button" onPress={() => setPreviewTokens(0)} style={styles.resetPreview}>
              <Text style={[styles.planTitle, { color: theme.primary }]}>{t('wallet.reset')}</Text>
            </Pressable>
          )}
        </View>
        <View style={styles.walletSection}>
          <Text style={[styles.walletTitle, { color: theme.text }]}>{t('settings.recentTransactions')}</Text>
          <View style={[styles.ledger, { borderColor: theme.cardBorder, backgroundColor: theme.card }]}>
            {!transactions.length && walletReady && (
              <Text style={[styles.walletHint, { paddingVertical: 16, color: theme.mutedText }]}>{t('wallet.empty')}</Text>
            )}
            {transactions.slice(0, 8).map((transaction, index) => {
              const credit = transaction.amount > 0;
              const reason = transaction.type === 'purchase_test' && transaction.reason === 'Subscription preview'
                ? t('wallet.preview') : formatTransactionReason(transaction);
              const date = new Date(transaction.createdAt);
              return (
                <View key={transaction.id} style={[styles.transactionRow,
                  index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.cardBorder }]}>
                  {credit ? <StarCoin size={30} /> : <GameBadge size={30} soft tone="violet"
                    icon={activityIcons[reason] ?? 'sparkles-outline'} />}
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.transactionReason, { color: theme.text }]}>{reason}</Text>
                    {Number.isFinite(date.getTime()) && (
                      <Text style={[styles.transactionTime, { color: theme.mutedText }]}>
                        {date.toLocaleString(language, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.transactionAmount, { color: credit ? theme.success : theme.text }]}>
                    {credit ? '+' : '−'}{Math.abs(transaction.amount)}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
        {isSupabaseConfigured && canAddTestTokens && (
          <View style={styles.walletSection}>
            <Text style={[styles.walletHint, { color: theme.mutedText }]}>{t('settings.developerTestMode')}</Text>
            <View style={styles.planRow}>
              {[100, 200].map(amount => (
                <Pressable key={amount} accessibilityRole="button" disabled={!walletReady || isAddingTokens}
                  style={[styles.planButton, { flex: 1, backgroundColor: violet }]}
                  onPress={() => handleAddTestTokens(amount)}>
                  <Text style={styles.buttonText}>+{amount} · {t('settings.addTestTokens')}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </Screen>
    );
  }

  if (activePanel === 'dailyGoal') {
    return (
      <Screen>
        {renderHeader(t('settings.goals'))}
        <SettingsCard>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('settings.dailyCalories')}</Text>
          <Text style={[styles.subtitle, { color: theme.mutedText }]}>
            {t('settings.setCalorieTarget')}
          </Text>
          <View style={styles.field}>
            <TextInput
              inputMode="numeric"
              keyboardType="number-pad"
              onChangeText={setGoal}
              placeholder="2000"
              placeholderTextColor={theme.mutedText}
              style={[
                styles.input,
                {
                  backgroundColor: theme.inputBackground,
                  borderColor: goalError ? theme.warning : theme.cardBorder,
                  color: theme.text,
                },
              ]}
              value={goal}
            />
            {goalError ? <Text style={[styles.errorText, { color: theme.warning }]}>{goalError}</Text> : null}
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={!isGoalValid || isSaving}
            onPress={handleSaveGoal}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: theme.actionFill },
              (!isGoalValid || isSaving) && styles.buttonDisabled,
              pressed && isGoalValid ? styles.buttonPressed : null,
            ]}>
            <Text style={styles.buttonText}>{isSaving ? t('common.saving') : t('settings.saveGoal')}</Text>
          </Pressable>
        </SettingsCard>
        <SettingsCard>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('settings.waterIntake')}</Text>
          <Text style={[styles.subtitle, { color: theme.mutedText }]}>
            {t('settings.trackDailyWater')}
          </Text>
          {waterIntakeUnlocked ? (
            <>
              <Text style={[styles.statusText, { color: theme.success }]}>{t('common.enabled')}</Text>
              <Text style={[styles.subtitle, { color: theme.mutedText }]}>
                {t('settings.dailyGoalGlasses', { count: waterGoalGlasses })}
              </Text>
              <View style={styles.field}>
                <TextInput
                  inputMode="numeric"
                  keyboardType="number-pad"
                  onChangeText={setWaterGoal}
                  placeholder="8"
                  placeholderTextColor={theme.mutedText}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.inputBackground,
                      borderColor: waterGoalError ? theme.warning : theme.cardBorder,
                      color: theme.text,
                    },
                  ]}
                  value={waterGoal}
                />
                {waterGoalError ? (
                  <Text style={[styles.errorText, { color: theme.warning }]}>{waterGoalError}</Text>
                ) : null}
              </View>
              <Pressable
                accessibilityRole="button"
                disabled={!isWaterGoalValid}
                onPress={handleSaveWaterGoal}
                style={({ pressed }) => [
                  styles.button,
                  { backgroundColor: theme.actionFill },
                  !isWaterGoalValid && styles.buttonDisabled,
                  pressed && isWaterGoalValid ? styles.buttonPressed : null,
                ]}>
                <Text style={styles.buttonText}>{t('settings.saveWaterGoal')}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={[styles.statusText, { color: theme.warning }]}>{t('settings.lockedFeature')}</Text>
              <Text style={[styles.subtitle, { color: theme.mutedText }]}>
                {t('settings.unlockForTokens', { count: WATER_UNLOCK_COST })}
              </Text>
              <Pressable
                accessibilityRole="button"
                disabled={isUnlockingWater}
                onPress={handleUnlockWater}
                style={({ pressed }) => [
                  styles.button,
                  { backgroundColor: theme.actionFill },
                  isUnlockingWater && styles.buttonDisabled,
                  pressed && !isUnlockingWater ? styles.buttonPressed : null,
                ]}>
                <Text style={styles.buttonText}>
                  {isUnlockingWater ? t('settings.unlocking') : t('settings.unlockWithTokens', { count: WATER_UNLOCK_COST })}
                </Text>
              </Pressable>
            </>
          )}
        </SettingsCard>
      </Screen>
    );
  }

  if (activePanel === 'nutritionProfile') {
    const isUnder18 = typeof nutritionProfile.age === 'number' && nutritionProfile.age < 18;
    const stepOrder: NutritionProfileStep[] = ['goal', 'style', 'bodyInfo', 'targets'];
    const currentStepIndex = stepOrder.indexOf(nutritionProfileStep);
    const isFirstStep = currentStepIndex === 0;
    const isLastStep = nutritionProfileStep === 'targets';
    const stepLabels = {
      goal: t('nutritionProfile.stepGoal'),
      style: t('nutritionProfile.style'),
      bodyInfo: t('nutritionProfile.stepBodyInfo'),
      targets: t('nutritionProfile.stepTargets'),
    };
    const canGoNext =
      nutritionProfileStep === 'goal'
        ? Boolean(nutritionProfile.goal)
        : nutritionProfileStep === 'style'
          ? Boolean(nutritionProfile.style)
          : nutritionProfileStep === 'bodyInfo'
            ? canAdvanceBodyInfo
            : isNutritionProfileValid;

    function goToNextNutritionStep() {
      if (!canGoNext || isLastStep) {
        return;
      }

      setNutritionProfileStep(stepOrder[currentStepIndex + 1]);
    }

    function goToPreviousNutritionStep() {
      if (isFirstStep) {
        if (onboarding) { editName(); return; }
        setActivePanel('main');
        return;
      }

      setNutritionProfileStep(stepOrder[currentStepIndex - 1]);
    }

    function renderNutritionStep() {
      if (nutritionProfileStep === 'goal') {
        return (
          <View style={styles.stageBody}>
            <Text style={[styles.stageHint, { color: theme.mutedText }]}>
              {t('nutritionProfile.goalSubtitle')}
            </Text>
            <View style={styles.optionList}>
              {GOAL_OPTIONS.map((option) => (
                <SelectionOption
                  icon={option.icon}
                  isSelected={nutritionProfile.goal === option.value}
                  key={option.value}
                  onPress={() => handleSelectNutritionGoal(option.value)}
                  subtitle={t(option.subtitleKey)}
                  title={t(`nutritionProfile.${goalKeyToTranslation(option.value)}`)}
                />
              ))}
            </View>
          </View>
        );
      }

      if (nutritionProfileStep === 'style') {
        return (
          <View style={styles.stageBody}>
            <Text style={[styles.stageHint, { color: theme.mutedText }]}>
              {t('nutritionProfile.styleSubtitle')}
            </Text>
            <View style={styles.optionList}>
              {STYLE_OPTIONS.map((option) => (
                <SelectionOption
                  subtitle={t(option.descriptionKey)}
                  icon={option.icon}
                  isSelected={nutritionProfile.style === option.value}
                  key={option.value}
                  onPress={() => handleSelectNutritionStyle(option.value)}
                  title={t(`nutritionProfile.${styleKeyToTranslation(option.value)}`)}
                />
              ))}
            </View>
          </View>
        );
      }

      if (nutritionProfileStep === 'bodyInfo') {
        return (
          <View style={styles.stageBody}>
            <Text style={[styles.stageHint, { color: theme.mutedText }]}>
              {t('nutritionProfile.bodyInfoSubtitle')}
            </Text>
            <View style={styles.twoColumnRow}>
              <ProfileNumberField
                error={ageError}
                label={t('nutritionProfile.age')}
                onChangeText={(value) => updateNutritionProfileNumber('age', value)}
                placeholder="28"
                value={ageText}
              />
              <ProfileNumberField
                error={heightError}
                label={t('nutritionProfile.heightCm')}
                onChangeText={(value) => updateNutritionProfileNumber('heightCm', value)}
                placeholder="175"
                value={heightText}
              />
              <ProfileNumberField
                error={weightError}
                label={t('nutritionProfile.weightKg')}
                onChangeText={(value) => updateNutritionProfileNumber('weightKg', value)}
                placeholder="75"
                value={weightText}
              />
            </View>

            <StageLabel icon="person" label={t('nutritionProfile.sex')} />
            <View style={styles.chipWrap}>
              {SEX_OPTIONS.map((option) => (
                <SmallChip
                  isSelected={(nutritionProfile.sex ?? 'unspecified') === option.value}
                  key={option.value}
                  label={t(option.labelKey)}
                  onPress={() => updateNutritionProfileField('sex', option.value)}
                />
              ))}
            </View>

            <StageLabel icon="walk" label={t('nutritionProfile.activityLevel')} />
            <View style={styles.chipWrap}>
              {ACTIVITY_OPTIONS.map((option) => (
                <SmallChip
                  isSelected={(nutritionProfile.activityLevel ?? 'moderate') === option.value}
                  key={option.value}
                  label={t(option.labelKey)}
                  onPress={() => updateNutritionProfileField('activityLevel', option.value)}
                />
              ))}
            </View>

            <StageLabel icon="speedometer" label={t('nutritionProfile.targetPace')} />
            <View style={styles.chipWrap}>
              {PACE_OPTIONS.map((option) => {
                const isDisabled = isUnder18 && option.value === 'aggressive';

                return (
                  <SmallChip
                    disabled={isDisabled}
                    isSelected={(nutritionProfile.targetPace ?? 'moderate') === option.value}
                    key={option.value}
                    label={t(option.labelKey)}
                    onPress={() => updateNutritionProfileField('targetPace', option.value)}
                  />
                );
              })}
            </View>

            {!canAdvanceBodyInfo ? (
              <Text style={[styles.warningNote, { backgroundColor: theme.chipBackground, color: theme.mutedText }]}>
                {t('nutritionProfile.addBodyInfo')}
              </Text>
            ) : null}
            {isUnder18 ? (
              <Text style={[styles.warningNote, { backgroundColor: theme.chipBackground, color: theme.warning }]}>
                {t('nutritionProfile.under18Note')}
              </Text>
            ) : null}
          </View>
        );
      }

      return (
        <View style={styles.stageBody}>
          <Text style={[styles.stageHint, { color: theme.mutedText }]}>
            {t(isManualTargetsMode ? 'nutritionProfile.customTargetsNote' : 'nutritionProfile.targetsEstimatedFromInfo')}
          </Text>

          {!isEditingManualTargets && estimatedTargets ? (
            <View style={styles.targetGrid}>
              <TargetTile icon="flame" tone="rose" label={t('nutrition.calories')} unit={'kcal ' + t('nutritionProfile.perDay')} value={estimatedTargets.calories} />
              <TargetTile icon="barbell" tone="blue" label={t('nutrition.protein')} unit="g" value={estimatedTargets.protein} />
              <TargetTile icon="leaf" tone="green" label={t('nutrition.carbs')} unit="g" value={estimatedTargets.carbs} />
              <TargetTile icon="water" tone="orange" label={t('nutrition.fat')} unit="g" value={estimatedTargets.fat} />
            </View>
          ) : null}

          {estimatedTargets ? (
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: isEditingManualTargets }}
              onPress={handleToggleManualTargets}
              style={({ pressed }) => [
                styles.manualCustomizeRow,
                {
                  backgroundColor: theme.cardAlt,
                  borderColor: isEditingManualTargets ? theme.primary : theme.cardBorder,
                },
                pressed && styles.buttonPressed,
              ]}>
              <View style={styles.rowText}>
                <Text style={[styles.manualRowTitle, { color: theme.text }]}>
                  {t('nutritionProfile.customizeTargets')}
                </Text>
                <Text style={[styles.manualRowSubtitle, { color: theme.mutedText }]}>
                  {t('nutritionProfile.adjustManually')}
                </Text>
              </View>
              <View
                style={[
                  styles.toggleTrack,
                  { backgroundColor: isEditingManualTargets ? theme.primary : theme.cardBorder },
                ]}>
                <View
                  style={[
                    styles.toggleThumb,
                    {
                      backgroundColor: '#FFFFFF',
                      transform: [{ translateX: isEditingManualTargets ? 18 : 0 }],
                    },
                  ]}
                />
              </View>
            </Pressable>
          ) : null}

          {isManualTargetsMode ? (
            <>
              <View style={styles.twoColumnRow}>
                <TargetInput
                  icon="flame"
                  error={manualTargetErrors.calories}
                  label={t('nutrition.calories')}
                  onChangeText={(value) => updateManualTarget('calories', value)}
                  suffix="kcal"
                  value={manualTargets.calories}
                />
                <TargetInput
                  icon="barbell"
                  error={manualTargetErrors.protein}
                  label={t('nutrition.protein')}
                  onChangeText={(value) => updateManualTarget('protein', value)}
                  suffix="g"
                  value={manualTargets.protein}
                />
              </View>
              <View style={styles.twoColumnRow}>
                <TargetInput
                  icon="leaf"
                  error={manualTargetErrors.carbs}
                  label={t('nutrition.carbs')}
                  onChangeText={(value) => updateManualTarget('carbs', value)}
                  suffix="g"
                  value={manualTargets.carbs}
                />
                <TargetInput
                  icon="water"
                  error={manualTargetErrors.fat}
                  label={t('nutrition.fat')}
                  onChangeText={(value) => updateManualTarget('fat', value)}
                  suffix="g"
                  value={manualTargets.fat}
                />
              </View>
            </>
          ) : null}

          {activeTargets?.warnings.map((line) => (
            <Text key={line} style={[styles.warningNote, { backgroundColor: theme.chipBackground, color: theme.warning }]}>
              {line}
            </Text>
          ))}
          <Text style={[styles.detailLine, { color: theme.mutedText }]}>
            {t(isManualTargetsMode ? 'nutritionProfile.useCustomTargets' : 'nutritionProfile.targetsAreEstimates')}
          </Text>
        </View>
      );
    }

    return (
      <Screen scroll={false}>
        <ScrollView key={nutritionProfileStep} style={{ flex: 1 }} showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.stageContent}>
          <View style={styles.stageBanner}>
            <GameScene world={stages[nutritionProfileStep].world} />
            <View style={styles.stageHeading}>
              <Text style={styles.stepCounter}>
                {t('nutritionProfile.stepCount', { current: currentStepIndex + 1, total: stepOrder.length })}
              </Text>
              <Text accessibilityRole="header" style={styles.stepTitle}>{stepLabels[nutritionProfileStep]}</Text>
              <View accessibilityRole="progressbar" accessibilityLabel={t('nutritionProfile.title')}
                accessibilityValue={{ min: 0, max: stepOrder.length, now: currentStepIndex + 1 }} style={styles.route}>
                {stepOrder.map((step, index) => (
                  <View key={step} style={[styles.stop, index > 0 && { flex: 1 }]}>
                    {index > 0 && <View style={[styles.link, index <= currentStepIndex && styles.finished]} />}
                    <View style={[styles.marker, index < currentStepIndex && styles.finished,
                      index === currentStepIndex && styles.current]}>
                      <Ionicons name={index < currentStepIndex ? 'checkmark' : stages[step].icon}
                        size={15} color={index <= currentStepIndex ? '#28203F' : '#ECE9FF'} />
                    </View>
                  </View>
                ))}
              </View>
            </View>
            {!onboarding && <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')}
              disabled={isSavingNutritionProfile} onPress={() => setActivePanel('main')} style={styles.exitStage}>
              <Ionicons name="close" color="white" size={19} style={styles.exitIcon} />
            </Pressable>}
          </View>
          {onboarding && isFirstStep && (
            <Pressable accessibilityRole="button" onPress={() => setPairing(true)} style={styles.resetPreview}>
              <Text style={[styles.planTitle, { color: theme.primary }]}>{t('pair.join')}</Text>
            </Pressable>
          )}
          {renderNutritionStep()}
        </ScrollView>
        <AppConfirmSheet
          cancelLabel={t('nutritionProfile.keepEstimate')}
          confirmLabel={t('nutritionProfile.confirmManualEdit')}
          message={t('nutritionProfile.useCustomTargetsBody')}
          onCancel={() => setIsCustomTargetsConfirmVisible(false)}
          onConfirm={handleConfirmManualTargets}
          title={t('nutritionProfile.useCustomTargetsTitle')}
          type="warning"
          visible={isCustomTargetsConfirmVisible}
        />
        <View style={[styles.wizardFooter, { borderColor: theme.cardBorder }]}>
          <Pressable
            accessibilityRole="button"
            disabled={isSavingNutritionProfile}
            onPress={goToPreviousNutritionStep}
            style={({ pressed }) => [
              styles.secondaryButton,
              { backgroundColor: theme.chipBackground, borderColor: theme.cardBorder },
              pressed && styles.buttonPressed,
            ]}>
            <Text style={[styles.secondaryButtonText, { color: theme.text }]}>{t('common.back')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={!canGoNext || isSavingNutritionProfile}
            onPress={isLastStep ? handleApplyNutritionTargets : goToNextNutritionStep}
            style={({ pressed }) => [
              styles.wizardPrimaryButton,
              { backgroundColor: violet },
              (!canGoNext || isSavingNutritionProfile) && styles.buttonDisabled,
              pressed && canGoNext ? styles.buttonPressed : null,
            ]}>
            <Text style={[styles.buttonText, { flexShrink: 1 }]}>
              {isSavingNutritionProfile
                ? t('common.saving')
                : isLastStep
                  ? t('nutritionProfile.applyTargets')
                  : t('nutritionProfile.next')}
            </Text>
            <Ionicons name={isLastStep ? 'checkmark' : 'arrow-forward'} color="white" size={19} />
          </Pressable>
        </View>
      </Screen>
    );
  }

  if (activePanel === 'sync') {
    return (
      <Screen>
        {renderHeader(t('settings.databaseSync'))}
        <SettingsCard>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('settings.offlineFirstSync')}</Text>
          <Text style={[styles.subtitle, { color: theme.mutedText }]}>
            {t('settings.syncDescription')}
          </Text>
        </SettingsCard>
      </Screen>
    );
  }

  if (activePanel === 'language') {
    return (
      <Screen>
        {renderHeader(t('settings.language'))}
        <SettingsCard>
          <Text style={[styles.subtitle, { color: theme.mutedText }]}>
            {t('settings.chooseLanguage')}
          </Text>
          <View style={styles.languageList}>
            {APP_LANGUAGES.map((option) => {
              const isSelected = language === option.code;

              return (
                <PressableScale
                  accessibilityRole="button"
                  key={option.code}
                  onPress={() => handleSelectLanguage(option.code)}
                  style={[
                    styles.languageOption,
                    {
                      backgroundColor: isSelected ? theme.chipBackground : theme.cardAlt,
                      borderColor: isSelected ? theme.purple : theme.cardBorder,
                    },
                  ]}>
                  <Text style={[styles.languageName, { color: theme.text }]}>{option.label}</Text>
                  <Text style={[styles.languageCheck, { color: isSelected ? theme.purple : theme.mutedText }]}>
                    {isSelected ? '✓' : ''}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
          <Text style={[styles.subtitle, { color: theme.mutedText }]}>
            {t('settings.rtlTodo')}
          </Text>
        </SettingsCard>
      </Screen>
    );
  }

  if (activePanel === 'about') {
    return (
      <Screen>
        {renderHeader(t('settings.aboutTestMode'))}
        <SettingsCard>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('settings.appName')}</Text>
          <Text style={[styles.subtitle, { color: theme.mutedText }]}>
            {t('settings.testModeDescription')}
          </Text>
        </SettingsCard>
      </Screen>
    );
  }

  return (
    <Screen>
      <GameTitle icon={appIcons.settingsActive} tone="violet">{t('settings.title')}</GameTitle>
      <PressableScale
        accessibilityRole="button"
        onPress={handleOpenNutritionProfile}
        style={[styles.profileHeader, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
        <GameScene world="keep" />
        <View style={{ width: '66%', minHeight: 84, gap: 5 }}>
          <Text style={[designTypography.sectionTitle, { color: '#FFFFFF' }]}>{t('settings.yourProfile')}</Text>
          <Text style={[designTypography.label, { color: '#FFE497' }]}>{nutritionStyleSummary}</Text>
        </View>
        <Text style={[designTypography.caption, { color: '#F0E9FF' }]}>{t('settings.nutritionSetupDescription')}</Text>
        <View style={[styles.insightButton, { backgroundColor: '#F0E9FF' }]}>
          <Text style={[designTypography.label, { color: '#482282', flexShrink: 1 }]}>{t('settings.updateProfile')}</Text>
          <Ionicons name={appIcons.arrowForward} size={18} color="#482282" />
        </View>
      </PressableScale>

      <SettingsSection title={t('settings.account')}>
        <SettingsRow icon="person-outline" title={name} subtitle={t(linked ? 'pair.linked' : 'auth.rename')} onPress={linked ? undefined : editName} />
        <SettingsRow icon="phone-portrait-outline" title={t('pair.title')} subtitle={t(linked ? 'pair.linked' : 'pair.hint')} onPress={() => setPairing(true)} />
        {!device && <SettingsRow icon="log-out-outline" title={t('auth.signOut')} subtitle={name} onPress={signOut} />}
        <SettingsRow icon={appIcons.profile} onPress={handleOpenNutritionProfile} subtitle={nutritionStyleSummary} title={t('settings.manageProfile')} />
        <SettingsRow icon={appIcons.nutrition} onPress={handleOpenNutritionProfile} subtitle={nutritionProfileSummary} title={t('settings.nutritionProfile')} />
        <SettingsRow icon="token" onPress={() => setActivePanel('tokens')} subtitle={t('settings.tokensAvailable', { count: tokenBalance })} title={t('settings.tokens')} />
      </SettingsSection>

      <SettingsSection title={t('settings.preferences')}>
        <SettingsRow icon={appIcons.language} onPress={() => setActivePanel('language')} subtitle={currentLanguageLabel} title={t('settings.language')} />
        <SettingsRow icon={appIcons.appearance} onPress={() => setActivePanel('appearance')} subtitle={todayDashboardStyle === 'premiumDark' ? t('settings.premiumDarkTheme') : t('settings.classicTheme')} title={t('settings.appearance')} />
      </SettingsSection>

      <SettingsSection title={t('settings.tracking')}>
        <SettingsRow icon={appIcons.goals} onPress={() => setActivePanel('dailyGoal')} subtitle={t('settings.goalsSubtitle')} title={t('settings.goals')} />
        <SettingsRow icon={appIcons.water} onPress={() => setActivePanel('dailyGoal')} subtitle={waterSummary} title={t('settings.waterIntake')} />
        <SettingsRow icon={appIcons.streak} subtitle={streakSummary} title={t('settings.dailyStreak')} />
      </SettingsSection>

      <SettingsSection title={t('settings.supportAbout')}>
        <SettingsRow icon={appIcons.support} subtitle={t('settings.aboutSubtitle')} title={t('settings.contactSupport')} />
        <SettingsRow icon={appIcons.info} onPress={() => setActivePanel('about')} subtitle={t('settings.aboutSubtitle')} title={t('settings.aboutTestMode')} />
        <SettingsRow icon={appIcons.document} subtitle={t('settings.aboutSubtitle')} title={t('settings.termsConditions')} />
        <SettingsRow icon={appIcons.privacy} subtitle={t('settings.aboutSubtitle')} title={t('settings.privacy')} />
      </SettingsSection>

      <SettingsSection title={t('settings.developerTestMode')}>
        <SettingsRow icon={appIcons.sync} onPress={() => setActivePanel('sync')} subtitle={t('settings.syncSubtitle')} title={t('settings.databaseSync')} />
        <SettingsRow icon={appIcons.addFood} onPress={() => setActivePanel('tokens')} subtitle={t('settings.testModeNoPayment')} title={t('settings.tokens')} />
      </SettingsSection>

      <AppConfirmSheet
        cancelLabel={t('nutritionProfile.keepCurrent')}
        confirmLabel={t('nutritionProfile.updateTargets')}
        message={t('nutritionProfile.updateTargetsBody')}
        onCancel={() => setIsUpdateTargetsConfirmVisible(false)}
        onConfirm={handleConfirmUpdateTargets}
        title={t('nutritionProfile.updateTargetsTitle')}
        type="warning"
        visible={isUpdateTargetsConfirmVisible}
      />
    </Screen>
  );
}

function goalKeyToTranslation(goal: NutritionGoal) {
  const keys: Record<NutritionGoal, string> = {
    maintain: 'maintain',
    build_muscle: 'buildMuscle',
    cut: 'cut',
    performance: 'performance',
    eat_healthier: 'eatHealthier',
    custom: 'custom',
  };

  return keys[goal];
}

function styleKeyToTranslation(style: NutritionStyle) {
  const keys: Record<NutritionStyle, string> = {
    balanced: 'balanced',
    high_protein: 'highProtein',
    low_carb: 'lowCarb',
    keto: 'keto',
    mediterranean: 'mediterranean',
    vegetarian: 'vegetarian',
    bulking: 'bulking',
    cutting: 'cutting',
    custom: 'custom',
  };

  return keys[style];
}

function SettingsCard({ children }: { children: ReactNode }) {
  const theme = useAppTheme();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.cardBorder, shadowColor: theme.shadow },
      ]}>
      {children}
    </View>
  );
}

function StageLabel({ icon, label }: { icon: WizardIcon; label: string }) {
  const theme = useAppTheme();
  return (
    <View style={styles.stageLabel}>
      <Ionicons name={icon} size={17} color={theme.isDark ? '#CAAEFF' : violet} />
      <Text style={[styles.fieldLabel, { color: theme.text, flexShrink: 1 }]}>{label}</Text>
    </View>
  );
}

function SelectionOption({ icon, isSelected, onPress, subtitle, title }: {
  icon: WizardIcon;
  isSelected: boolean;
  onPress: () => void;
  subtitle: string;
  title: string;
}) {
  const theme = useAppTheme();
  const accent = theme.isDark ? '#BEA1FF' : violet;
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected }}
      onPress={onPress}
      style={[styles.selectionOption, {
        backgroundColor: isSelected ? (theme.isDark ? '#352951' : '#F2EDFF') : theme.card,
        borderColor: isSelected ? accent : theme.cardBorder,
      }]}>
      {/* Remount only the badge so Android redraws the glyph and shine after selection. */}
      <GameBadge
        key={isSelected ? 'selected' : 'idle'}
        icon={icon}
        tone="violet"
        soft={!isSelected}
        size={36}
      />
      <View style={styles.rowText}>
        <Text style={[styles.optionTitle, { color: theme.text }]}>{title}</Text>
        <Text style={[styles.optionSubtitle, { color: theme.mutedText }]}>{subtitle}</Text>
      </View>
      <Ionicons name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
        color={isSelected ? accent : theme.mutedText} size={20} />
    </PressableScale>
  );
}

function SmallChip({
  disabled,
  isSelected,
  label,
  onPress,
}: {
  disabled?: boolean;
  isSelected: boolean;
  label: string;
  onPress: () => void;
}) {
  const theme = useAppTheme();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.smallChip,
        {
          backgroundColor: isSelected ? violet : theme.card,
          borderColor: isSelected ? '#45257F' : theme.cardBorder,
          opacity: disabled ? 0.45 : 1,
        },
        pressed && !disabled ? styles.buttonPressed : null,
      ]}>
      <Text style={[styles.smallChipText, { color: isSelected ? '#FFFFFF' : theme.text }]}>{label}</Text>
    </Pressable>
  );
}

function ProfileNumberField({
  error,
  label,
  onChangeText,
  placeholder,
  value,
}: {
  error: string | null;
  label: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  value: string;
}) {
  const theme = useAppTheme();

  return (
    <View style={[styles.field, styles.flexField]}>
      <Text style={[styles.fieldLabel, { color: theme.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        inputMode="numeric"
        keyboardType="number-pad"
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.mutedText}
        style={[
          styles.input, styles.statField,
          {
            backgroundColor: theme.inputBackground,
            borderColor: error ? theme.warning : theme.cardBorder,
            color: theme.text,
          },
        ]}
        value={value}
      />
      {error ? <Text style={[styles.errorText, { color: theme.warning }]}>{error}</Text> : null}
    </View>
  );
}

function TargetInput({
  icon,
  error,
  label,
  onChangeText,
  suffix,
  value,
}: {
  error: string | null;
  label: string;
  onChangeText: (value: string) => void;
  icon: WizardIcon;
  suffix: string;
  value: string;
}) {
  const theme = useAppTheme();

  return (
    <View style={[styles.field, styles.flexField]}>
      <StageLabel icon={icon} label={label} />
      <View
        style={[
          styles.suffixedInput, styles.statField,
          {
            backgroundColor: theme.inputBackground,
            borderColor: error ? theme.warning : theme.cardBorder,
          },
        ]}>
        <TextInput
          accessibilityLabel={label}
          inputMode="decimal"
          keyboardType="decimal-pad"
          onChangeText={onChangeText}
          placeholder="0"
          placeholderTextColor={theme.mutedText}
          style={[styles.suffixedTextInput, { color: theme.text, minWidth: 0, width: 0 }]}
          value={value}
        />
        <Text style={[styles.suffixText, { color: theme.mutedText }]}>{suffix}</Text>
      </View>
      {error ? <Text style={[styles.errorText, { color: theme.warning }]}>{error}</Text> : null}
    </View>
  );
}

function TargetTile({ icon, tone, label, unit, value }: { icon: WizardIcon; tone: React.ComponentProps<typeof GameBadge>['tone']; label: string; unit: string; value: number }) {
  const theme = useAppTheme();

  return (
    <View style={[styles.targetTile, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
      <GameBadge icon={icon} tone={tone} size={30} soft />
      <Text style={[styles.targetValue, { color: theme.text }]}>
        {value}<Text style={[styles.targetLabel, { color: theme.mutedText }]}> {unit}</Text>
      </Text>
      <Text style={[styles.targetLabel, { color: theme.mutedText }]}>
        {label}
      </Text>
    </View>
  );
}

function SettingsSection({ children, title }: { children: ReactNode; title: string }) {
  const theme = useAppTheme();

  return (
    <View style={styles.settingsSection}>
      <Text style={[styles.settingsSectionTitle, { color: theme.mutedText }]}>{title}</Text>
      <View
        style={[
          styles.settingsGroup,
          {
            backgroundColor: theme.card,
            borderColor: theme.cardBorder,
            shadowColor: theme.shadow,
          },
        ]}>
        {children}
      </View>
    </View>
  );
}

function SettingsRow({
  icon,
  onPress,
  subtitle,
  title,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'] | 'token';
  onPress?: () => void;
  subtitle: string;
  title: string;
}) {
  const theme = useAppTheme();
  const content = (
    <>
      {icon === 'token' ? <View style={styles.settingsIconBubble}><StarCoin /></View> :
        <GameBadge icon={icon} size={34} tone={
          icon === appIcons.water || icon === appIcons.language || icon === appIcons.sync ? 'blue' :
          icon === appIcons.streak || icon === appIcons.goals ? 'orange' :
          icon === appIcons.nutrition || icon === appIcons.support ? 'green' : 'violet'
        } />}
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: theme.text }]}>{title}</Text>
        <Text style={[styles.rowSubtitle, { color: theme.mutedText }]}>{subtitle}</Text>
      </View>
      {onPress ? <Ionicons name={appIcons.chevronForward} size={18} color={theme.mutedText} /> : null}
    </>
  );

  if (!onPress) {
    return <View style={styles.settingsRow}>{content}</View>;
  }

  return (
    <PressableScale
      accessibilityRole="button"
      onPress={onPress}
      style={styles.settingsRow}>
      {content}
    </PressableScale>
  );
}

function DashboardStyleButton({
  isSelected,
  label,
  onPress,
}: {
  isSelected: boolean;
  label: string;
  onPress: () => Promise<void>;
}) {
  const theme = useAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.segmentButton,
        isSelected && { backgroundColor: theme.actionFill },
        pressed && styles.buttonPressed,
      ]}>
      <Text style={[styles.segmentButtonText, { color: isSelected ? '#FFFFFF' : theme.mutedText }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const subscriptionPlans = [{ amount: 300, price: 15 }, { amount: 600, price: 25 }] as const;

const activityIcons: Record<string, WizardIcon> = {
  'Add meal': 'restaurant-outline',
  'Scan food': 'barcode-outline',
  'AI food autofill': 'sparkles-outline',
  'AI meal autofill': 'nutrition-outline',
  'Internet product lookup': 'search-outline',
  'Meal photo estimate': 'camera-outline',
  'Unlock water intake': 'water-outline',
};

function TokenPlan({ amount, disabled, onPress, price }: {
  amount: number;
  disabled: boolean;
  onPress: () => void;
  price: number;
}) {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const premium = amount === 600;
  const name = t('today.tokens', { count: amount });
  const monthly = t('wallet.monthly', { price });
  return (
    <PressableScale accessibilityRole="button" accessibilityState={{ disabled }}
      accessibilityLabel={name + ', ' + monthly + ', ' + t('settings.addTestTokens')}
      disabled={disabled} onPress={onPress} wrapperStyle={styles.planSlot}
      style={[styles.planCard, {
        backgroundColor: premium ? (theme.isDark ? '#2B2342' : '#F3EFFF') : theme.card,
        borderColor: premium ? (theme.isDark ? '#8763CA' : '#CCBBFF') : theme.cardBorder,
      }]}>
      <View style={styles.coinStack}>
        {premium && <View style={{ position: 'absolute', left: 0 }}><StarCoin size={26} /></View>}
        <View style={{ position: 'absolute', right: 0 }}><StarCoin size={26} /></View>
        <View style={{ marginEnd: premium ? 0 : 13 }}><StarCoin size={34} /></View>
      </View>
      <Text style={[styles.planTitle, { color: theme.text }]}>{name}</Text>
      <Text style={[styles.planPrice, { color: theme.mutedText }]}>{monthly}</Text>
      <View style={[styles.planButton, { backgroundColor: premium ? violet : '#235C9E' }]}>
        <Text style={styles.planAction}>{t('settings.addTestTokens')}</Text>
      </View>
    </PressableScale>
  );
}

function formatTransactionReason(transaction: TokenTransaction) {
  if (transaction.type === 'initial') {
    return transaction.reason || 'Free starter tokens';
  }

  if (transaction.type === 'purchase_test') {
    return 'Test purchase';
  }

  return transaction.reason;
}

const styles = StyleSheet.create({
  headerRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: { minHeight: 44, justifyContent: 'center', borderRadius: 16, paddingHorizontal: 12 },
  backButtonText: {
    fontSize: 14,
    fontWeight: '900',
  },
  profileHeader: { ...softShadow, overflow: 'hidden', borderWidth: 1, borderRadius: 24, padding: 16, gap: 12 },
  insightButton: { ...raised, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 16 },
  settingsSection: {
    gap: 10,
  },
  settingsSectionTitle: { ...designTypography.label, marginStart: 4 },
  settingsGroup: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  settingsRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  settingsIconBubble: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  settingsIconText: {
    fontSize: 15,
    fontWeight: '900',
  },
  rowText: {
    flex: 1,
    gap: 4,
  },
  rowTitle: designTypography.bodyStrong,
  rowSubtitle: designTypography.caption,
  chevron: {
    fontSize: 28,
    fontWeight: '700',
  },
  card: { ...softShadow, gap: 16, padding: 16, borderRadius: 20, borderWidth: 1 },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '900',
  },
  subtitle: {
    marginTop: -10,
    fontSize: 15,
    lineHeight: 22,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '900',
  },
  stageContent: { gap: 14, paddingBottom: 18 },
  stageBody: { gap: 12 },
  stageHint: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  stageLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stageBanner: { overflow: 'hidden', borderRadius: 20, minHeight: 110, justifyContent: 'center' },
  stageHeading: { marginStart: 16, width: '58%', paddingVertical: 12, gap: 4 },
  stepCounter: { color: '#FFE39C', fontSize: 12, fontWeight: '800' },
  stepTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  route: { flexDirection: 'row', marginTop: 5, maxWidth: 200 },
  stop: { flexDirection: 'row', alignItems: 'center' },
  link: { height: 3, backgroundColor: '#FFFFFF55', flex: 1 },
  marker: { width: 26, height: 26, borderRadius: 14, backgroundColor: '#2D3154',
    borderWidth: 1, borderColor: '#FFFFFF70', alignItems: 'center', justifyContent: 'center' },
  current: { backgroundColor: '#FFD56D', borderColor: '#FFF0B9', borderWidth: 2 },
  finished: { backgroundColor: '#85E9C0', borderColor: '#ADFFDA' },
  exitStage: { position: 'absolute', top: 0, end: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  exitIcon: { padding: 5, backgroundColor: '#110E3299', borderRadius: 16, overflow: 'hidden' },
  wizardFooter: { flexDirection: 'row', gap: 12, paddingVertical: 10, borderTopWidth: 1 },
  secondaryButton: {
    minHeight: 52,
    flex: 0.42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
  },
  secondaryButtonText: {
    fontSize: 15,
    fontWeight: '900',
  },
  wizardPrimaryButton: { ...raised, flexDirection: 'row', gap: 6, paddingHorizontal: 8,
    minHeight: 52,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  segmentedControl: {
    flexDirection: 'row',
    gap: 8,
    borderRadius: 10,
    padding: 4,
  },
  languageList: {
    gap: 10,
  },
  languageOption: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  languageName: {
    fontSize: 16,
    fontWeight: '900',
  },
  languageCheck: {
    minWidth: 20,
    textAlign: 'right',
    fontSize: 18,
    fontWeight: '900',
  },
  optionList: { gap: 8 },
  selectionOption: {
    minHeight: 66, paddingHorizontal: 12, paddingVertical: 10, gap: 11,
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderBottomWidth: 3, borderRadius: 16,
  },
  optionTitle: { fontSize: 15, fontWeight: '800' },
  optionSubtitle: { fontSize: 13, lineHeight: 17, fontWeight: '500' },
  statField: { borderRadius: 14, borderBottomWidth: 3, paddingHorizontal: 10, fontWeight: '800' },
  twoColumnRow: {
    flexDirection: 'row',
    gap: 12,
  },
  flexField: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '900',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  smallChip: { minHeight: 44, justifyContent: 'center', borderRadius: 14, paddingHorizontal: 12, borderWidth: 1, borderBottomWidth: 3, maxWidth: '100%' },
  smallChipText: {
    fontSize: 13,
    fontWeight: '900',
  },
  warningNote: {
    overflow: 'hidden',
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '800',
  },
  detailLine: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '700',
  },
  targetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  targetTile: {
    flexBasis: '45%', flexGrow: 1, gap: 3,
    borderWidth: 1, borderBottomWidth: 3,
    borderRadius: 14,
    padding: 14,
  },
  targetValue: {
    fontSize: 24,
    fontWeight: '900',
  },
  targetLabel: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '800',
  },
  manualToggle: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  manualOverrideCard: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
  },
  manualCustomizeRow: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  manualRowTitle: {
    fontSize: 14,
    fontWeight: '900',
  },
  manualRowSubtitle: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '700',
  },
  toggleTrack: {
    width: 42,
    height: 24,
    justifyContent: 'center',
    borderRadius: 999,
    padding: 3,
  },
  toggleThumb: {
    width: 18,
    height: 18,
    borderRadius: 999,
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 2,
  },
  manualIconBubble: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  manualIconText: {
    fontSize: 18,
  },
  checkbox: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: 8,
  },
  checkboxCheck: {
    fontSize: 14,
    fontWeight: '900',
  },
  suffixedInput: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
  },
  suffixedTextInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    paddingVertical: 0,
  },
  suffixText: {
    fontSize: 13,
    fontWeight: '900',
  },
  segmentButton: {
    minHeight: 48,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  segmentButtonText: {
    fontSize: 14,
    fontWeight: '900',
  },
  walletSection: { gap: 10 },
  walletHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  walletTitle: { fontSize: 18, fontWeight: '900', flexShrink: 1 },
  previewTag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, overflow: 'hidden', fontSize: 12, fontWeight: '800' },
  tokenBalanceHeader: { minHeight: 110, padding: 16, borderRadius: 20, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 12 },
  tokenBalanceTextGroup: { flex: 1, marginEnd: '30%', gap: 2 },
  walletLabel: { fontSize: 13, fontWeight: '800', color: '#FFE593' },
  walletBalance: { fontSize: 32, fontWeight: '900', color: '#FFFFFF' },
  walletDetail: { fontSize: 12, color: '#F1ECFF', fontWeight: '700' },
  walletHint: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  resetPreview: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  planRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  planSlot: { flexBasis: 128, flexGrow: 1 },
  planCard: { flexGrow: 1, alignItems: 'center', gap: 5, borderWidth: 1, borderBottomWidth: 3, borderRadius: 18, padding: 10 },
  coinStack: { width: 56, height: 40, justifyContent: 'center', alignItems: 'center' },
  planTitle: { fontSize: 17, fontWeight: '900', textAlign: 'center' },
  planPrice: { fontSize: 14, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  planButton: { ...raised, alignSelf: 'stretch', minHeight: 44, borderRadius: 12,
    padding: 5, alignItems: 'center', justifyContent: 'center', marginTop: 'auto' },
  planAction: { fontSize: 13, fontWeight: '800', color: 'white', textAlign: 'center' },
  ledger: { borderRadius: 18, borderWidth: 1, paddingHorizontal: 12 },
  transactionRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  transactionReason: { fontSize: 14, fontWeight: '700' },
  transactionTime: { fontSize: 12, marginTop: 2 },
  transactionAmount: { fontSize: 15, fontWeight: '900', fontVariant: ['tabular-nums'] },
  field: {
    gap: 8,
  },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '800',
  },
  button: { ...raised, minHeight: 52, padding: 12, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonPressed: {
    opacity: 0.86,
  },
  buttonText: { ...designTypography.bodyStrong, textAlign: 'center', color: '#FFFFFF' },
});
