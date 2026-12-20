import { GameBadge, raised } from '@/src/components/GameKit';
import { useRef, useState, type ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { appIcons } from '@/src/icons/appIcons';
import { FoodIcon } from '@/src/icons/FoodIcon';
import { useLanguage } from '@/src/context/LanguageContext';
import { designTypography } from '@/src/theme/designSystem';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAppTheme } from '@/src/theme/appTheme';
import { MealPhotoEstimate } from '@/src/utils/mealPhotoEstimate';

type MealPhotoEstimateCardProps = {
  estimate: MealPhotoEstimate;
  imageUri: string;
  canSave: boolean;
  onCancel: () => void;
  onEdit: () => void;
  onEstimateChange?: (estimate: MealPhotoEstimate) => void;
  mealSelector?: ReactNode;
  onRetake: () => void;
  onSave: () => void;
};

export function MealPhotoEstimateCard({
  canSave,
  estimate,
  imageUri,
  onCancel,
  onEdit,
  onEstimateChange,
  mealSelector,
  onRetake,
  onSave,
}: MealPhotoEstimateCardProps) {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const nameInput = useRef<TextInput>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [fullPhoto, setFullPhoto] = useState(false);
  const low = estimate.confidence === 'Low estimate confidence';
  const providerLabel = estimate.isDemo
    ? t('scanMeal.demoEstimate')
    : `${t('scanMeal.aiEstimate')} · ${estimate.provider === 'gemini' ? 'Gemini' : 'Vision'}`;

  function updateEstimate(patch: Partial<MealPhotoEstimate>) {
    onEstimateChange?.({ ...estimate, ...patch });
  }

  function updateItem(index: number, patch: Partial<NonNullable<MealPhotoEstimate['items']>[number]>) {
    const items = estimate.items ?? [];
    const nextItems = items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item));
    const totals = nextItems.reduce(
      (sum, item) => ({
        calories: sum.calories + item.calories,
        protein: sum.protein + item.protein,
        carbs: sum.carbs + item.carbs,
        fat: sum.fat + item.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );

    updateEstimate({
      items: nextItems,
      calories: Math.round(totals.calories),
      protein: round(totals.protein),
      carbs: round(totals.carbs),
      fat: round(totals.fat),
    });
  }

  function removeItem(index: number) {
    const items = (estimate.items ?? []).filter((_, itemIndex) => itemIndex !== index);
    const totals = items.reduce(
      (sum, item) => ({
        calories: sum.calories + item.calories,
        protein: sum.protein + item.protein,
        carbs: sum.carbs + item.carbs,
        fat: sum.fat + item.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );

    updateEstimate({
      items,
      calories: Math.round(totals.calories),
      protein: round(totals.protein),
      carbs: round(totals.carbs),
      fat: round(totals.fat),
    });
  }

  function addItem() {
    const items = estimate.items ?? [];
    const id = `manual-${Date.now()}`;
    setExpanded(id);
    updateEstimate({
      items: [
        ...items,
        {
          id,
          name: 'Food item',
          estimatedQuantity: '1 serving',
          calories: 0,
          protein: 0,
          carbs: 0,
          fat: 0,
          confidence: 'low',
          notes: [],
        },
      ],
    });
  }

  return (
    <View style={{ gap: 16 }}>
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('add.scanMeal')}
            accessibilityState={{ expanded: fullPhoto }} onPress={() => setFullPhoto(!fullPhoto)}>
            <Image source={{ uri: imageUri }} style={styles.image} />
            <View style={styles.expand}>
              <Ionicons name={fullPhoto ? appIcons.chevronUp : appIcons.chevronDown} color="#fff" size={15} />
            </View>
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.eyebrow, { color: theme.primary }]}>{providerLabel}</Text>
            <View style={[styles.titleRow, { borderColor: theme.cardBorder }]}>
              <TextInput
                ref={nameInput}
                value={estimate.name}
                accessibilityLabel={t('scanMeal.name')}
                onChangeText={(name) => updateEstimate({ name })}
                placeholder={t('scanMeal.name')}
                placeholderTextColor={theme.mutedText}
                style={[styles.titleInput, { color: theme.text }]}
              />
              <Pressable
                accessibilityLabel={t('common.edit')}
                accessibilityRole="button"
                onPress={() => nameInput.current?.focus()}
                style={{ minHeight: 44, width: 36, alignItems: 'flex-end', justifyContent: 'center' }}>
                <Ionicons name={appIcons.edit} size={17} color={theme.primary} />
              </Pressable>
            </View>
          </View>
        </View>
        {fullPhoto && <Image source={{ uri: imageUri }} resizeMode="contain" style={styles.largeImage} />}
        <View style={[styles.macroRow, { borderColor: theme.cardBorder }]}>
          <MacroPill label="kcal" value={String(estimate.calories)} color={theme.primary} />
          <MacroPill label={t('today.protein')} value={`${estimate.protein} g`} color="#4985E8" />
          <MacroPill label={t('today.carbs')} value={`${estimate.carbs} g`} color="#2BA278" />
          <MacroPill label={t('today.fat')} value={`${estimate.fat} g`} color="#DA873A" />
        </View>
        <View style={[styles.notice, { backgroundColor: low ? theme.warningSoft : theme.cardAlt }]}>
          <GameBadge icon={appIcons.info} tone={low ? "orange" : "green"} size={28} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[styles.noticeTitle, { color: theme.text }]}>{estimate.confidence}</Text>
            <Text style={[styles.noticeText, { color: theme.mutedText }]}>{estimate.explanation}</Text>
          </View>
        </View>
      </View>
      {mealSelector}
      <View style={styles.itemsSection}>
        <View style={styles.itemsHeader}>
          <Text style={[styles.itemsTitle, { color: theme.text }]}>{t('scanMeal.detectedItems')}</Text>
          <Pressable accessibilityRole="button" onPress={addItem} style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center' }, pressed && styles.pressed]}>
            <Text style={[styles.addItemText, { color: theme.primary }]}>{canSave ? t('scanMeal.addItem') : t('meal.add')}</Text>
          </Pressable>
        </View>
        {(estimate.items ?? []).map((item, index) => (
          <View key={item.id} style={[styles.itemCard, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: expanded === item.id }}
              onPress={() => setExpanded(expanded === item.id ? null : item.id)} style={styles.itemTopRow}>
              <FoodIcon name={item.name} size={32} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={[styles.noticeTitle, { color: theme.text }]}>{item.name || t('add.foodName')}</Text>
                <Text style={[styles.noticeText, { color: theme.mutedText }]}>{item.estimatedQuantity}</Text>
              </View>
              <Text style={[styles.noticeTitle, { color: theme.primary }]}>{item.calories} kcal</Text>
              <Ionicons name={expanded === item.id ? appIcons.chevronUp : appIcons.edit} size={18} color={theme.primary} />
            </Pressable>
            {expanded === item.id && (
              <>
                <View style={styles.itemTopRow}>
                  <TextInput
                    value={item.name}
                    onChangeText={(value) => updateItem(index, { name: value })}
                    placeholder={t('add.foodName')}
                    placeholderTextColor={theme.mutedText}
                    style={[styles.itemNameInput, { color: theme.text }]}
                  />
                  <Pressable
                    accessibilityLabel={`${t('common.remove')} ${item.name}`}
                    accessibilityRole="button"
                    onPress={() => removeItem(index)}
                    style={({ pressed }) => [styles.removeButton, { backgroundColor: theme.dangerSoft }, pressed && styles.pressed]}>
                    <Text style={[styles.removeButtonText, { color: theme.danger }]}>{t('common.remove')}</Text>
                  </Pressable>
                </View>
                <TextInput
                  value={item.estimatedQuantity}
                  onChangeText={(value) => updateItem(index, { estimatedQuantity: value })}
                  placeholder={t('add.quantity')}
                  placeholderTextColor={theme.mutedText}
                  style={[styles.quantityInput, { backgroundColor: theme.inputBackground, borderColor: theme.cardBorder, color: theme.text }]}
                />
                <View style={styles.nutritionGrid}>
                  <NutritionInput label={t('nutrition.calories')} value={item.calories} onChange={(value) => updateItem(index, { calories: value })} />
                  <NutritionInput label={t('today.protein')} value={item.protein} onChange={(value) => updateItem(index, { protein: value })} />
                  <NutritionInput label={t('today.carbs')} value={item.carbs} onChange={(value) => updateItem(index, { carbs: value })} />
                  <NutritionInput label={t('today.fat')} value={item.fat} onChange={(value) => updateItem(index, { fat: value })} />
                </View>
              </>
            )}
          </View>
        ))}
      </View>

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          disabled={!canSave}
          onPress={onSave}
          style={({ pressed }) => [
            styles.primaryButton,
            {
              backgroundColor: theme.actionFill,
              shadowColor: theme.primary,
            },
            !canSave && styles.disabledButton,
            pressed && canSave ? styles.pressed : null,
          ]}>
          <Text style={styles.primaryButtonText}>{t('scanMeal.saveToToday')}</Text>
        </Pressable>
        <View style={styles.secondaryRow}>
          <Pressable
            accessibilityRole="button"
            onPress={onEdit}
            style={({ pressed }) => [styles.secondaryButton, { backgroundColor: theme.chipBackground }, pressed && styles.pressed]}>
            <Text style={[styles.secondaryButtonText, { color: theme.text }]}>{t('scanMeal.editPhoto')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={onRetake}
            style={({ pressed }) => [styles.secondaryButton, { backgroundColor: theme.chipBackground }, pressed && styles.pressed]}>
            <Text style={[styles.secondaryButtonText, { color: theme.text }]}>{t('scanMeal.retakePhoto')}</Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" onPress={onCancel} style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center' }, pressed && styles.pressed]}>
          <Text style={[styles.cancelText, { color: theme.mutedText }]}>{t('common.cancel')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

function parseNumberInput(value: string) {
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

function MacroPill({ label, value, color }: { label: string; value: string; color: string }) {
  const theme = useAppTheme();
  return (
    <View style={styles.macroPill}>
      <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.macroValue, { color: theme.text }]}>{value}</Text>
      <View style={styles.labelRow}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
        <Text style={[styles.macroLabel, { color: theme.mutedText }]}>{label}</Text>
      </View>
    </View>
  );
}

function NutritionInput({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: number) => void;
  value: number;
}) {
  const theme = useAppTheme();

  return (
    <View style={styles.nutritionInputWrap}>
      <Text style={[styles.nutritionLabel, { color: theme.mutedText }]}>{label}</Text>
      <TextInput
        keyboardType="decimal-pad"
        onChangeText={(text) => onChange(parseNumberInput(text))}
        style={[styles.nutritionInput, { backgroundColor: theme.inputBackground, borderColor: theme.cardBorder, color: theme.text }]}
        value={String(value)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, borderRadius: 20, gap: 14, borderWidth: 1 },
  image: { width: 80, height: 76, borderRadius: 14 },
  largeImage: { width: '100%', aspectRatio: 4 / 3, borderRadius: 12, backgroundColor: '#14271F' },
  expand: { position: 'absolute', bottom: 4, right: 4, backgroundColor: '#0009', padding: 3, borderRadius: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  eyebrow: { fontSize: 12, fontWeight: '700' },
  titleRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  titleInput: { minWidth: 0, flex: 1, fontSize: 20, fontWeight: '800', minHeight: 44, padding: 0 },
  macroRow: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 14, gap: 4 },
  macroPill: { flex: 1, minWidth: 0, gap: 4 },
  macroValue: { fontWeight: '800', fontSize: 17, fontVariant: ['tabular-nums'] },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  macroLabel: { fontSize: 12, flexShrink: 1 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, borderRadius: 12, padding: 10 },
  noticeTitle: { fontSize: 14, lineHeight: 18, fontWeight: '700' },
  noticeText: { fontSize: 13, lineHeight: 18 },
  itemsSection: { gap: 8 },
  itemsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  itemsTitle: { ...designTypography.cardTitle, flexShrink: 1 },
  addItemText: {
    fontSize: 13,
    fontWeight: '900',
  },
  itemCard: { borderWidth: 1, padding: 12, borderRadius: 16, gap: 8 },
  itemTopRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  itemNameInput: {
    minWidth: 0,
    flex: 1,
    margin: 0,
    padding: 0,
    fontSize: 16,
    fontWeight: '900',
  },
  removeButton: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center', borderRadius: 12 },
  removeButtonText: {
    fontSize: 12,
    fontWeight: '900',
  },
  quantityInput: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '800',
  },
  nutritionGrid: { gap: 8, flexDirection: 'row', flexWrap: 'wrap' },
  nutritionInputWrap: { flexBasis: '46%', flexGrow: 1, gap: 4 },
  nutritionLabel: {
    fontSize: 11,
    fontWeight: '900',
  },
  nutritionInput: { ...designTypography.bodyStrong, minHeight: 48, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  actions: {
    gap: 10,
  },
  primaryButton: { ...raised,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#2E7D57',
    paddingHorizontal: 12,
    shadowColor: '#2E7D57',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 2,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryButton: {
    minHeight: 44,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    paddingHorizontal: 10,
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: '900',
  },
  cancelText: {
    paddingVertical: 8,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '900',
  },
  disabledButton: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.82,
  },
});
