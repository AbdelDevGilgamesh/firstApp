import { appIcons } from '@/src/icons/appIcons';
import { StarCoin } from '@/src/components/StarCoin';
import { TokenPill } from '@/src/components/AppPrimitives';
import { CategoryIcon } from '@/src/icons/FoodIcon';
import { FoodThumbnail } from '@/src/components/FoodVisuals';
import { AppIllustration } from '@/src/components/AppIllustration';
import { designColors, designTypography, softShadow } from '@/src/theme/designSystem';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AudioModule,
  RecordingOptions,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { loadProfileId } from '@/src/services/sessionProfile';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { ComponentProps, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  Image,
  useWindowDimensions,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Screen } from '@/src/components/Screen';
import { AddQuickActionCard } from '@/src/components/AddQuickActionCard';
import { FoodBrowseCard } from '@/src/components/FoodBrowseCard';
import { MealPhotoEstimateCard } from '@/src/components/MealPhotoEstimateCard';
import { ProductRatingCard } from '@/src/components/ProductRatingCard';
import { SearchFoodBottomSheet } from '@/src/components/SearchFoodBottomSheet';
import { useAppDialog } from '@/src/context/AppDialogContext';
import { useCalories } from '@/src/context/CalorieContext';
import { useLanguage } from '@/src/context/LanguageContext';
import { useTokens } from '@/src/context/TokenContext';
import { useToast } from '@/src/context/ToastContext';
import {
  DEFAULT_FOODS,
  FoodDefinition,
  mealToFoodDefinition,
  templateToFoodDefinition,
} from '@/src/foods';
import { MealIngredient, MealTemplate, ServingPreset } from '@/src/types';
import { create as createScannedFood } from '@/src/services/scannedFoodsDbService';
import { lookupBarcodeOnline, OnlineProductLookupProduct } from '@/src/services/productLookupService';
import {
  AiFoodEstimate,
  AiMealEstimate,
  generateFoodFromDescription,
  generateMealFromDescription,
  isAiModelUnavailableError,
  isAiQuotaExceededError,
  isAiTemporarilyUnavailableError,
} from '@/src/services/aiAutofillService';
import { NutritionVisionError, parseNutritionLabelImage } from '@/src/services/nutritionLabelVisionService';
import {
  estimateMealPhoto,
  MealPhotoVisionError,
  MealPhotoVisionEstimate,
} from '@/src/services/mealPhotoVisionService';
import {
  MealVoiceTranscriptionError,
  transcribeMealVoiceRecording,
} from '@/src/services/mealVoiceTranscriptionService';
import { type AppTheme, useAppTheme } from '@/src/theme/appTheme';
import { normalizeText, searchFoods } from '@/src/utils/foodSearch';
import { MealPhotoEstimate } from '@/src/utils/mealPhotoEstimate';
import { parseServingSize, scaleNutrition } from '@/src/utils/nutritionScaling';
import { ParsedNutritionFacts, parseNutritionFactsText } from '@/src/utils/nutritionFactsParser';
import { cropCameraImageToFrame } from '@/src/utils/cropCameraImageToFrame';
import { getFoodFormErrors, hasErrors, validateName } from '@/src/utils/validation';

const MAX_SEARCH_RESULTS = 30;
const OPEN_FOOD_FACTS_FIELDS = [
  'code',
  'product_name',
  'generic_name',
  'brands',
  'categories',
  'categories_tags',
  'nutriments',
].join(',');
const PRIORITY_CATEGORIES = [
  'All',
  'Meat',
  'Grains',
  'Dairy and eggs',
  'Fruit',
  'Moroccan foods',
  'Drinks',
  'Prepared meals',
];
const MEAL_PHOTO_TOKEN_COST = 5;
const BARCODE_SCAN_COST = 2;
const AI_AUTOFILL_TOKEN_COST = 1;
const DEFAULT_MEAL_LABELS = [
  'Breakfast',
  'Lunch',
  'Dinner',
  'Snack',
  'Meal 1',
  'Meal 2',
  'Meal 3',
  'Meal 4',
  'Pre-workout',
  'Post-workout',
  'Shake',
  'Before bed',
] as const;
const CUSTOM_MEAL_LABEL = 'Custom';
const MAX_VOICE_RECORDING_MS = 30_000;
const MAX_AI_DESCRIPTION_LENGTH = 500;
const MEAL_VOICE_RECORDING_OPTIONS: RecordingOptions = {
  ...RecordingPresets.LOW_QUALITY,
  isMeteringEnabled: true,
};

type AddMode = 'find' | 'meal' | 'scan' | 'mealPhoto' | 'mealAi' | 'mealAiReview' | 'customAi';

// Pale surfaces and darker action fills keep the same hue at different contrasts.
const actionPalettes = {
  scan:     { fill: '#215AC7', light: '#204EA8', dark: '#9CC5FF', soft: '#E2EDFF', deep: '#213354', panel: '#19253A' },
  mealPhoto:{ fill: '#176B45', light: '#166342', dark: '#91E4B3', soft: '#DCF2E6', deep: '#193C2C', panel: '#182B21' },
  meal:     { fill: '#AD4C13', light: '#913E0B', dark: '#FFB680', soft: '#FFE9D8', deep: '#492D1D', panel: '#30241D' },
  customAi: { fill: '#6940CC', light: '#5932B3', dark: '#CBB5FF', soft: '#EDE5FF', deep: '#372953', panel: '#262136' },
};

function addScreenTheme(base: AppTheme, mode: AddMode): AppTheme {
  if (mode === 'find') return base;
  const palette = actionPalettes[mode === 'mealAi' || mode === 'mealAiReview' ? 'meal' : mode];
  const primary = base.isDark ? palette.dark : palette.light;
  const soft = base.isDark ? palette.deep : palette.soft;
  const card = base.isDark ? palette.panel : '#FFFFFF';
  return {
    ...base,
    primary,
    primarySoft: soft,
    actionFill: palette.fill,
    card,
    cardAlt: card,
    cardBorder: primary + '38',
    chipBackground: soft,
    inputBackground: card,
    surfaceMuted: soft,
    mutedText: base.isDark ? '#D1CED6' : '#54515B',
    text: base.isDark ? '#FAF9FC' : '#1E1C25',
  };
}

type NutritionFactsStep = 'idle' | 'loading' | 'manualPaste' | 'review' | 'error';
type VoiceInputState = 'idle' | 'requestingPermission' | 'recording' | 'transcribing' | 'error';
type ScanMode = 'barcode' | 'nutritionLabel';
type ScanProductStep = 'barcodeScanner' | 'barcodeFallback' | 'nutritionFactsScanner' | 'nutritionReview';
type EditableMealIngredient = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  sugar?: number | null;
  salt?: number | null;
  saturatedFat?: number | null;
  fiber?: number | null;
};
type EditableMealDraft = {
  title: string;
  description: string;
  ingredients: EditableMealIngredient[];
  provider?: string | null;
  model?: string | null;
  confidence?: string;
  isDemo?: boolean;
};
type EditableNutritionField = 'calories' | 'protein' | 'carbs' | 'fat' | 'sugar' | 'salt' | 'saturatedFat' | 'fiber';
type IngredientEditDraft = {
  baseline: EditableMealIngredient;
  fields: {
    name: string;
    quantity: string;
    unit: string;
    calories: string;
    protein: string;
    carbs: string;
    fat: string;
    sugar: string;
    salt: string;
    saturatedFat: string;
    fiber: string;
  };
  touched: Partial<Record<EditableNutritionField, boolean>>;
};
type BarcodeFallbackContext =
  | { type: 'incompleteProduct'; product: IncompleteScannedProduct }
  | { type: 'notFound'; barcode: string };
type LayoutRect = { x: number; y: number; width: number; height: number };
type NutritionServingBasis = '100g' | '100ml' | 'serving';

function toNumber(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toOptionalFormNumber(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return undefined;
  }

  const parsed = Number(trimmedValue);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function round(value: number, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function formatDraftNumber(value?: number | null) {
  return value === null || value === undefined ? '' : String(round(value));
}

function parseDraftNumber(value: string) {
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

function calculateEditableMealTotals(ingredients: EditableMealIngredient[]) {
  return ingredients.reduce(
    (totals, ingredient) => ({
      calories: totals.calories + ingredient.calories,
      protein: round(totals.protein + ingredient.protein),
      carbs: round(totals.carbs + ingredient.carbs),
      fat: round(totals.fat + ingredient.fat),
      sugar: round(totals.sugar + (ingredient.sugar ?? 0)),
      salt: round(totals.salt + (ingredient.salt ?? 0)),
      saturatedFat: round(totals.saturatedFat + (ingredient.saturatedFat ?? 0)),
      fiber: round(totals.fiber + (ingredient.fiber ?? 0)),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, sugar: 0, salt: 0, saturatedFat: 0, fiber: 0 },
  );
}

function getDefaultMealLabel(date = new Date()) {
  const hour = date.getHours();

  if (hour >= 5 && hour < 11) {
    return 'Breakfast';
  }

  if (hour >= 11 && hour < 16) {
    return 'Lunch';
  }

  if (hour >= 16 && hour < 22) {
    return 'Dinner';
  }

  return 'Snack';
}

function getMealLabelState(label?: string, createdAt?: string) {
  const fallbackDate = createdAt ? new Date(createdAt) : new Date();
  const fallback = getDefaultMealLabel(Number.isFinite(fallbackDate.getTime()) ? fallbackDate : new Date());
  const normalizedLabel = label?.trim() || fallback;

  if (DEFAULT_MEAL_LABELS.includes(normalizedLabel as (typeof DEFAULT_MEAL_LABELS)[number])) {
    return { selected: normalizedLabel, custom: '' };
  }

  return { selected: CUSTOM_MEAL_LABEL, custom: normalizedLabel };
}

function parseReviewNumber(value: string) {
  if (!value.trim()) {
    return null;
  }

  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

function isReviewNumberInRange(value: string, min: number, max: number) {
  const parsed = parseReviewNumber(value);
  return parsed !== null && parsed >= min && parsed <= max;
}

function parseStoredQuantity(quantity?: string) {
  if (!quantity) {
    return { quantityValue: '', unit: '' };
  }

  const match = quantity.trim().match(/^(\d+(?:\.\d+)?)\s*(.*)$/);

  if (!match) {
    return { quantityValue: quantity, unit: '' };
  }

  return { quantityValue: match[1], unit: match[2] };
}

function getFoodKey(food: FoodDefinition) {
  return `${food.source}:${food.id}`;
}


function mapOnlineLookupProduct(product: OnlineProductLookupProduct): FoodDefinition {
  const serving = parseServingSize(product.servingSize);
  const baseQuantity = serving.quantity ?? 100;
  const unit = serving.unit ?? 'g';
  const calories = Math.round(product.calories);

  return {
    id: product.barcode,
    barcode: product.barcode,
    name: product.name,
    category: product.brand ? `Packaged food - ${product.brand}` : 'Packaged food',
    baseQuantity,
    unit,
    calories,
    baseCalories: calories,
    protein: round(product.protein),
    carbs: round(product.carbs),
    fat: round(product.fat),
    sugar: product.sugar === undefined ? undefined : round(product.sugar),
    salt: product.sodium === undefined ? undefined : round(product.sodium),
    keywords: Array.from(new Set([...toWords(product.name), ...toWords(product.brand ?? ''), product.barcode])),
    servingPresets:
      unit.toLowerCase() === 'g'
        ? [50, 100, 150, 200, 250].map((quantity) => {
            const scaled = scaleNutrition(
              {
                calories,
                protein: product.protein,
                carbs: product.carbs,
                fat: product.fat,
              },
              baseQuantity,
              quantity,
            );

            return {
              label: `${quantity}g`,
              quantity,
              unit,
              calories: scaled.calories,
              protein: scaled.protein,
              carbs: scaled.carbs,
              fat: scaled.fat,
            };
          })
        : undefined,
    source: 'barcode',
  };
}

function FieldError({ message }: { message?: string | null }) {
  if (!message) {
    return null;
  }

  return <Text style={styles.errorText}>{message}</Text>;
}


type OpenFoodFactsProduct = {
  code?: string;
  product_name?: string;
  generic_name?: string;
  brands?: string;
  categories?: string;
  categories_tags?: string[];
  nutriments?: Record<string, unknown>;
};

type OpenFoodFactsProductResponse = {
  status?: number;
  product?: OpenFoodFactsProduct;
};

type ProductValidationResult = {
  isValid: boolean;
  missingFields: string[];
  reason: string;
};

function usableProductName(value?: string | null) {
  const name = value?.trim().replace(/\s+/g, ' ');
  return name && !/^(?:(?:scanned|unknown|unnamed) )?(?:product|food|item)$|^(?:unknown|n\/a|null|undefined|[0-9 ]+)$/i.test(name)
    ? name
    : undefined;
}

type IncompleteScannedProduct = {
  barcode: string;
  name: string;
  brand?: string;
  validation: ProductValidationResult;
};

type OpenFoodFactsLookupResult =
  | { type: 'found'; food: Omit<FoodDefinition, 'source'> }
  | { type: 'incomplete'; product: IncompleteScannedProduct }
  | { type: 'not_found' }
  | { type: 'network_error'; message: string };

type BarcodeLookupStatus = 'found' | 'incomplete' | 'not_found' | 'network_error';
type ManualAddReturnContext =
  | { type: 'incomplete'; product: IncompleteScannedProduct }
  | { type: 'not_found'; barcode: string };
type ScanFallbackRestore = { barcode: string; nonce: number };

function toWords(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 1);
}

function toOptionalNumber(value: unknown) {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function cleanCategory(value: string) {
  return value
    .replace(/^[a-z]{2}:/i, '')
    .replace(/-/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getOpenFoodFactsCategory(product: OpenFoodFactsProduct) {
  const tag = product.categories_tags?.find((category) => cleanCategory(category).length > 0);

  if (tag) {
    return cleanCategory(tag);
  }

  return product.categories?.split(',').map(cleanCategory).find(Boolean) ?? 'Packaged foods';
}

function validateOpenFoodFactsNutrition(product: OpenFoodFactsProduct): ProductValidationResult {
  const nutriments = product.nutriments ?? {};
  const calories = toOptionalNumber(nutriments['energy-kcal_100g']);
  const protein = toOptionalNumber(nutriments['proteins_100g']);
  const carbs = toOptionalNumber(nutriments['carbohydrates_100g']);
  const fat = toOptionalNumber(nutriments['fat_100g']);
  const missingFields: string[] = [];

  if (calories === null) missingFields.push('calories');
  if (protein === null) missingFields.push('protein');
  if (carbs === null) missingFields.push('carbs');
  if (fat === null) missingFields.push('fat');

  if (calories !== null && calories <= 0) {
    return {
      isValid: false,
      missingFields,
      reason: 'Calories must be greater than 0.',
    };
  }

  if (calories !== null && calories > 900) {
    return {
      isValid: false,
      missingFields,
      reason: 'Calories are outside the expected range per 100g.',
    };
  }

  if (missingFields.length > 0) {
    return {
      isValid: false,
      missingFields,
      reason: `Missing nutrition fields: ${missingFields.join(', ')}.`,
    };
  }

  return {
    isValid: true,
    missingFields: [],
    reason: 'Complete calories and macro data found.',
  };
}

function mapOpenFoodFactsProduct(
  barcode: string,
  product: OpenFoodFactsProduct,
): Omit<FoodDefinition, 'source'> | null {
  const name = (product.product_name || product.generic_name || '').trim();

  if (!name) {
    return null;
  }

  const nutriments = product.nutriments ?? {};
  const calories = toOptionalNumber(nutriments['energy-kcal_100g']);
  const protein = toOptionalNumber(nutriments['proteins_100g']);
  const carbs = toOptionalNumber(nutriments['carbohydrates_100g']);
  const fat = toOptionalNumber(nutriments['fat_100g']);
  const sugar = toOptionalNumber(nutriments['sugars_100g']);
  const salt = toOptionalNumber(nutriments['salt_100g']);
  const saturatedFat = toOptionalNumber(nutriments['saturated-fat_100g']);

  if (!validateOpenFoodFactsNutrition(product).isValid || calories === null || protein === null || carbs === null || fat === null) {
    return null;
  }

  const category = getOpenFoodFactsCategory(product);

  return {
    id: barcode,
    barcode,
    name,
    category,
    baseQuantity: 100,
    unit: 'g',
    calories: Math.round(calories),
    baseCalories: Math.round(calories),
    protein: round(protein),
    carbs: round(carbs),
    fat: round(fat),
    sugar: sugar === null ? undefined : round(sugar),
    salt: salt === null ? undefined : round(salt),
    saturatedFat: saturatedFat === null ? undefined : round(saturatedFat),
    keywords: Array.from(
      new Set([...toWords(name), ...toWords(category), ...toWords(product.brands ?? ''), barcode]),
    ),
    servingPresets: [
      {
        label: '100g',
        quantity: 100,
        unit: 'g',
        calories: Math.round(calories),
        protein: round(protein),
        carbs: round(carbs),
        fat: round(fat),
      },
      {
        label: '150g',
        quantity: 150,
        unit: 'g',
        calories: Math.round(calories * 1.5),
        protein: round(protein * 1.5),
        carbs: round(carbs * 1.5),
        fat: round(fat * 1.5),
      },
      {
        label: '200g',
        quantity: 200,
        unit: 'g',
        calories: Math.round(calories * 2),
        protein: round(protein * 2),
        carbs: round(carbs * 2),
        fat: round(fat * 2),
      },
    ],
  };
}

export default function AddFoodScreen() {
  const [activeMode, setActiveMode] = useState<AddMode>('find');
  const theme = addScreenTheme(useAppTheme(), activeMode);
  const { language, t } = useLanguage();
  const { showDialog } = useAppDialog();
  const { showToast } = useToast();
  const {
    addFood,
    addFoodTemplate,
    addMealTemplate,
    entries,
    foodUsageCounts,
    foodTemplates,
    mealTemplates,
    pinnedFoodKeys,
    togglePinnedFood,
    updateFood,
  } = useCalories();
  const { canSpendTokens, spendTokens } = useTokens();
  const surfaceStyle = {
    backgroundColor: theme.card,
    borderColor: theme.cardBorder,
    borderWidth: 1,
    ...softShadow,
  };
  const softSurfaceStyle = {
    backgroundColor: theme.cardAlt,
    borderColor: theme.cardBorder,
  };
  const inputStyle = {
    backgroundColor: theme.inputBackground,
    borderColor: theme.cardBorder,
    color: theme.text,
  };
  const textStyle = { color: theme.text };
  const mutedTextStyle = { color: theme.mutedText };
  const params = useLocalSearchParams<{ entryId?: string; mode?: string }>();
  const editingEntryId = typeof params.entryId === 'string' ? params.entryId : undefined;
  const requestedMode =
    params.mode === 'meal' || params.mode === 'scan' || params.mode === 'find' || params.mode === 'mealPhoto'
      ? params.mode
      : undefined;
  const editingEntry = useMemo(
    () => entries.find((entry) => entry.id === editingEntryId),
    [editingEntryId, entries],
  );

  function openTokensPanel() {
    router.push({ pathname: '/settings', params: { panel: 'tokens' } });
  }

  const allFoods = useMemo(
    () => [
      ...DEFAULT_FOODS,
      ...foodTemplates.map(templateToFoodDefinition),
      ...mealTemplates.map(mealToFoodDefinition),
    ],
    [foodTemplates, mealTemplates],
  );

  const categories = useMemo(() => {
    const discovered = Array.from(new Set(allFoods.map((food) => food.category))).sort();
    return [
      ...PRIORITY_CATEGORIES.filter(
        (category) => category === 'All' || discovered.includes(category),
      ),
      ...discovered.filter((category) => !PRIORITY_CATEGORIES.includes(category)),
    ];
  }, [allFoods]);

  const [search, setSearch] = useState('');
  const [focusSearch, setFocusSearch] = useState(false);
  const [searchSheetVisible, setSearchSheetVisible] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [selectedFood, setSelectedFood] = useState<FoodDefinition | null>(null);
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [sugar, setSugar] = useState('');
  const [salt, setSalt] = useState('');
  const [saturatedFat, setSaturatedFat] = useState('');
  const [manualReviewSource, setManualReviewSource] = useState<'aiFoodEstimate' | null>(null);
  const [originalAiBase, setOriginalAiBase] = useState<{
    quantity: number;
    unit: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  } | null>(null);
  const [mealLabel, setMealLabel] = useState(getDefaultMealLabel());
  const [customMealLabel, setCustomMealLabel] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [mealName, setMealName] = useState('');
  const [mealNameTouched, setMealNameTouched] = useState(false);
  const [savedMealId, setSavedMealId] = useState<string | null>(null);
  const [ingredientSearch, setIngredientSearch] = useState('');
  const [manualIngredientOpen, setManualIngredientOpen] = useState(false);
  const [selectedIngredient, setSelectedIngredient] = useState<FoodDefinition | null>(null);
  const [ingredientQuantity, setIngredientQuantity] = useState('');
  const [ingredientUnit, setIngredientUnit] = useState('');
  const [ingredientCalories, setIngredientCalories] = useState('');
  const [ingredientProtein, setIngredientProtein] = useState('');
  const [ingredientCarbs, setIngredientCarbs] = useState('');
  const [ingredientFat, setIngredientFat] = useState('');
  const [editingIngredientIndex, setEditingIngredientIndex] = useState<number | null>(null);
  const [mealIngredients, setMealIngredients] = useState<MealIngredient[]>([]);
  const [pendingScannedFood, setPendingScannedFood] = useState<FoodDefinition | null>(null);
  const [incompleteScannedProduct, setIncompleteScannedProduct] = useState<IncompleteScannedProduct | null>(null);
  const [networkErrorBarcode, setNetworkErrorBarcode] = useState<string | null>(null);
  const [manualBarcode, setManualBarcode] = useState<string | null>(null);
  const [manualAddReturnContext, setManualAddReturnContext] = useState<ManualAddReturnContext | null>(null);
  const [scanFallbackRestore, setScanFallbackRestore] = useState<ScanFallbackRestore | null>(null);
  const { height: windowHeight } = useWindowDimensions();
  const [mealPhotoUri, setMealPhotoUri] = useState<string | null>(null);
  const [mealPhotoEstimateVisible, setMealPhotoEstimateVisible] = useState(false);
  const [mealPhotoAiEstimate, setMealPhotoAiEstimate] = useState<MealPhotoEstimate | null>(null);
  const [isEstimatingMealPhoto, setIsEstimatingMealPhoto] = useState(false);
  const [mealPhotoEstimateError, setMealPhotoEstimateError] = useState<string | null>(null);
  const [nutritionFactsBarcode, setNutritionFactsBarcode] = useState<string | null>(null);
  const [nutritionFactsImageUri, setNutritionFactsImageUri] = useState<string | null>(null);
  const [nutritionFactsText, setNutritionFactsText] = useState('');
  const [nutritionFactsOcrMessage, setNutritionFactsOcrMessage] = useState<string | null>(null);
  const [nutritionFactsStep, setNutritionFactsStep] = useState<NutritionFactsStep>('idle');
  const [nutritionFactsError, setNutritionFactsError] = useState<string | null>(null);
  const [isExtractingNutritionText, setIsExtractingNutritionText] = useState(false);
  const [isSavingNutritionProduct, setIsSavingNutritionProduct] = useState(false);
  const [parsedNutritionFacts, setParsedNutritionFacts] = useState<ParsedNutritionFacts | null>(null);
  const [labelName, setLabelName] = useState<string>();
  const [editedName, setEditedName] = useState<string>();
  const matchedProduct = incompleteScannedProduct?.barcode === nutritionFactsBarcode
    ? incompleteScannedProduct : null;
  const barcodeName = usableProductName(matchedProduct?.name);
  const brand = usableProductName(matchedProduct?.brand);
  const digits = nutritionFactsBarcode?.slice(-6) ?? '';
  const suggestedName = barcodeName ?? labelName ??
    (brand ? `${brand} #${digits}` : t('scanProduct.fallbackName', { digits }));
  const nutritionProductName = editedName ?? suggestedName;
  const [nutritionCalories, setNutritionCalories] = useState('');
  const [nutritionProtein, setNutritionProtein] = useState('');
  const [nutritionCarbs, setNutritionCarbs] = useState('');
  const [nutritionFat, setNutritionFat] = useState('');
  const [nutritionSugar, setNutritionSugar] = useState('');
  const [nutritionSalt, setNutritionSalt] = useState('');
  const [nutritionSaturatedFat, setNutritionSaturatedFat] = useState('');
  const [nutritionServingBasis, setNutritionServingBasis] = useState<NutritionServingBasis>('100g');
  const [aiDescription, setAiDescription] = useState('');
  const [aiMealResult, setAiMealResult] = useState<AiMealEstimate | null>(null);
  const [editableMealDraft, setEditableMealDraft] = useState<EditableMealDraft | null>(null);
  const [ingredientEditDraft, setIngredientEditDraft] = useState<IngredientEditDraft | null>(null);
  const [aiFoodResult, setAiFoodResult] = useState<AiFoodEstimate | null>(null);
  const [isGeneratingAiAutofill, setIsGeneratingAiAutofill] = useState(false);
  const [voiceInputState, setVoiceInputState] = useState<VoiceInputState>('idle');
  const mealVoiceRecorder = useAudioRecorder(MEAL_VOICE_RECORDING_OPTIONS);
  const mealVoiceRecorderState = useAudioRecorderState(mealVoiceRecorder, 250);
  const aiDescriptionInputRef = useRef<TextInput>(null);
  const activeModeRef = useRef(activeMode);
  const detailsOpenRef = useRef(detailsOpen);
  const voiceAutoStopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceInputStateRef = useRef<VoiceInputState>('idle');
  const isMealVoiceTranscribingRef = useRef(false);

  useEffect(() => {
    activeModeRef.current = activeMode;
    detailsOpenRef.current = detailsOpen;
    voiceInputStateRef.current = voiceInputState;
  }, [activeMode, detailsOpen, voiceInputState]);

  useFocusEffect(
    useCallback(() => {
      if (!editingEntryId) {
        resetTransientAddState();
        setActiveMode(requestedMode ?? 'find');
      }

      return undefined;
    }, [editingEntryId, requestedMode]),
  );

  useEffect(() => {
    if (editingEntry) {
      const storedQuantity = parseStoredQuantity(editingEntry.quantity);
      const entryFood =
        editingEntry.baseQuantity && editingEntry.baseCalories
          ? {
              id: `entry-${editingEntry.id}`,
              name: editingEntry.name,
              category: 'Logged foods',
              baseQuantity: editingEntry.baseQuantity,
              unit: editingEntry.unit ?? '',
              calories: editingEntry.baseCalories,
              baseCalories: editingEntry.baseCalories,
              protein: editingEntry.baseProtein ?? editingEntry.protein ?? 0,
              carbs: editingEntry.baseCarbs ?? editingEntry.carbs ?? 0,
              fat: editingEntry.baseFat ?? editingEntry.fat ?? 0,
              keywords: [editingEntry.name],
              source: 'custom' as const,
            }
          : null;

      setSelectedFood(entryFood);
      setDetailsOpen(true);
      setManualMode(false);
      setName(editingEntry.name);
      setQuantity(String(editingEntry.quantityValue ?? storedQuantity.quantityValue));
      setUnit(editingEntry.unit ?? storedQuantity.unit);
      setCalories(String(editingEntry.calories));
      setProtein(String(editingEntry.protein ?? 0));
      setCarbs(String(editingEntry.carbs ?? 0));
      setFat(String(editingEntry.fat ?? 0));
      const nextMealLabel = getMealLabelState(editingEntry.mealLabel, editingEntry.createdAt);
      setMealLabel(nextMealLabel.selected);
      setCustomMealLabel(nextMealLabel.custom);
      setOriginalAiBase(null);
    } else if (!editingEntryId) {
      resetForm();
    }
  }, [editingEntry, editingEntryId]);

  useEffect(() => {
    if (!editingEntryId && requestedMode) {
      setActiveMode(requestedMode);
    }
  }, [editingEntryId, requestedMode]);

  useEffect(() => {
    if (activeMode !== 'mealAi' && voiceInputStateRef.current !== 'idle') {
      void handleCancelVoiceRecording({ silent: true });
    }
  }, [activeMode]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active' && voiceInputStateRef.current === 'recording') {
        void handleCancelVoiceRecording({ silent: true });
      }
    });

    return () => subscription.remove();
  }, []);

  useEffect(
    () => () => {
      if (voiceAutoStopTimeoutRef.current) {
        clearTimeout(voiceAutoStopTimeoutRef.current);
        voiceAutoStopTimeoutRef.current = null;
      }

      if (voiceInputStateRef.current === 'recording') {
        void mealVoiceRecorder.stop().catch(() => undefined);
      }

      void setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
    },
    [mealVoiceRecorder],
  );

  const rankedFoods = useMemo(() => {
    return [...allFoods].sort((a, b) =>
      (foodUsageCounts[getFoodKey(b)] ?? 0) - (foodUsageCounts[getFoodKey(a)] ?? 0));
  }, [allFoods, foodUsageCounts]);

  const previewFoods = useMemo(() => {
    const pinned = allFoods.filter((food) => pinnedFoodKeys.includes(getFoodKey(food)));
    return pinned.length ? pinned : rankedFoods.slice(0, 2);
  }, [allFoods, pinnedFoodKeys, rankedFoods]);

  const visibleFoods = useMemo(() => {
    const query = search.trim();
    if (query) {
      return searchFoods({
        foods: allFoods,
        query,
        category: selectedCategory,
        limit: MAX_SEARCH_RESULTS,
        usageCounts: foodUsageCounts,
        getFoodKey,
      });
    }

    return selectedCategory === 'All'
      ? rankedFoods
      : rankedFoods.filter((food) => food.category === selectedCategory);
  }, [allFoods, foodUsageCounts, rankedFoods, search, selectedCategory]);

  const isSearching = search.trim().length > 0;
  const resultsTitle = isSearching
    ? 'Search results'
    : pinnedFoodKeys.length > 0
      ? 'Favorites'
      : entries.length > 0
        ? 'Recently logged'
        : 'Suggested for you';
  const foodErrors = useMemo(
    () => getFoodFormErrors({ name, quantity, unit, calories, protein, carbs, fat }),
    [calories, carbs, fat, name, protein, quantity, unit],
  );
  const hasValidFood = !hasErrors(foodErrors);
  type FoodField = keyof typeof foodErrors;
  const [visitedFields, setVisitedFields] = useState<Partial<Record<FoodField, boolean>>>({});
  function markVisited(field: FoodField) {
    if (activeMode === 'customAi') setVisitedFields(current => ({ ...current, [field]: true }));
  }
  function visibleError(field: FoodField) {
    return activeMode === 'customAi' && !visitedFields[field] ? null : foodErrors[field];
  }
  const hasValidCustomFood = hasValidFood;
  const ingredientErrors = useMemo(
    () =>
      getFoodFormErrors({
        name: selectedIngredient?.name ?? '',
        quantity: ingredientQuantity,
        unit: ingredientUnit,
        calories: ingredientCalories,
        protein: ingredientProtein,
        carbs: ingredientCarbs,
        fat: ingredientFat,
      }),
    [
      ingredientCalories,
      ingredientCarbs,
      ingredientFat,
      ingredientProtein,
      ingredientQuantity,
      ingredientUnit,
      selectedIngredient?.name,
    ],
  );
  const hasValidIngredient = Boolean(selectedIngredient) && !hasErrors(ingredientErrors);
  const normalizedMealName = normalizeText(mealName);
  const duplicateMeal = useMemo(
    () =>
      normalizedMealName
        ? mealTemplates.find(
            (template) =>
              normalizeText(template.name) === normalizedMealName &&
              template.id !== savedMealId &&
              template.supabaseId !== savedMealId,
          )
        : undefined,
    [mealTemplates, normalizedMealName, savedMealId],
  );
  const duplicateMealNameError = duplicateMeal
    ? 'A meal with this name already exists.'
    : null;
  const mealNameError = validateName(mealName, 'Meal name') ?? duplicateMealNameError;
  const hasValidMeal = !mealNameError && mealIngredients.length > 0;
  const isEditing = Boolean(editingEntry);
  const effectiveMealLabel = useMemo(
    () =>
      mealLabel === CUSTOM_MEAL_LABEL
        ? customMealLabel.trim() || getDefaultMealLabel()
        : mealLabel,
    [customMealLabel, mealLabel],
  );
  const servingPresets = useMemo(() => {
    if (selectedFood?.servingPresets?.length) {
      return selectedFood.servingPresets;
    }

    if (!selectedFood && !unit.trim()) {
      return [];
    }

    const activeUnit = unit.trim();
    const baseQuantity = toNumber(quantity);
    const gramValues = [50, 100, 150, 200, 250];
    const values =
      activeUnit.toLowerCase() === 'g'
        ? Array.from(
            new Set([
              ...gramValues,
              ...(manualMode && Number.isFinite(baseQuantity) && baseQuantity > 0 ? [round(baseQuantity)] : []),
            ]),
          ).sort((a, b) => a - b)
        : Array.from(
            new Set([
              1,
              2,
              3,
              ...(manualMode && Number.isFinite(baseQuantity) && baseQuantity > 0 ? [round(baseQuantity)] : []),
            ]),
          ).sort((a, b) => a - b);

    return activeUnit.toLowerCase() === 'g'
      ? values.map((value) => ({
          label: `${value}g`,
          quantity: value,
          unit: activeUnit,
        }))
      : values.map((value) => ({ label: String(value), quantity: value, unit: activeUnit }));
  }, [manualMode, quantity, selectedFood, unit]);
  const quickIngredients = useMemo(() => {
    const recent = rankedFoods.filter(food => food.source !== 'meal' && foodUsageCounts[getFoodKey(food)] > 0);
    const basics = ['rice', 'chicken_breast', 'eggs', 'tomato', 'olive_oil', 'salmon']
      .map(id => DEFAULT_FOODS.find(food => food.id === id))
      .filter((food): food is FoodDefinition => Boolean(food));
    return Array.from(new Map([...recent.slice(0, 4), ...basics].map(food => [getFoodKey(food), food])).values()).slice(0, 7);
  }, [rankedFoods, foodUsageCounts]);

  const ingredientResults = useMemo(() => {
    if (!ingredientSearch.trim()) {
      return [];
    }

    return searchFoods({
      foods: allFoods,
      query: ingredientSearch,
      category: 'All',
      limit: 12,
      usageCounts: foodUsageCounts,
      getFoodKey,
    });
  }, [allFoods, foodUsageCounts, ingredientSearch]);
  const ingredientServingPresets = useMemo(() => {
    if (selectedIngredient?.servingPresets?.length) {
      return selectedIngredient.servingPresets;
    }

    if (!selectedIngredient && !ingredientUnit.trim()) {
      return [];
    }

    const activeUnit = ingredientUnit.trim();
    return activeUnit.toLowerCase() === 'g'
      ? [50, 100, 150, 200, 250].map((value) => ({
          label: `${value}g`,
          quantity: value,
          unit: activeUnit,
        }))
      : [1, 2, 3].map((value) => ({ label: String(value), quantity: value, unit: activeUnit }));
  }, [ingredientUnit, selectedIngredient]);
  const mealTotals = useMemo(
    () =>
      mealIngredients.reduce(
        (totals, ingredient) => ({
          calories: totals.calories + ingredient.calories,
          protein: totals.protein + ingredient.protein,
          carbs: totals.carbs + ingredient.carbs,
          fat: totals.fat + ingredient.fat,
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 },
      ),
    [mealIngredients],
  );
  const editableMealTotals = useMemo(
    () => calculateEditableMealTotals(editableMealDraft?.ingredients ?? []),
    [editableMealDraft?.ingredients],
  );

  function resetForm() {
    const nextMealLabel = getMealLabelState();
    setDetailsOpen(false);
    setManualMode(false);
    setSelectedFood(null);
    setManualBarcode(null);
    setName('');
    setQuantity('');
    setUnit('');
    setCalories('');
    setProtein('');
    setCarbs('');
    setFat('');
    setSugar('');
    setSalt('');
    setSaturatedFat('');
    setManualReviewSource(null);
    setOriginalAiBase(null);
    setMealLabel(nextMealLabel.selected);
    setCustomMealLabel(nextMealLabel.custom);
  }

  function resetTransientAddState() {
    resetForm();
    setPendingScannedFood(null);
    setIncompleteScannedProduct(null);
    setNetworkErrorBarcode(null);
    resetMealPhotoFlow();
  }

  function openFoodDetails(food: FoodDefinition, amount = food.baseQuantity) {
    Keyboard.dismiss();
    setSearchSheetVisible(false);
    setManualAddReturnContext(null);
    setScanFallbackRestore(null);
    setSelectedFood(food);
    setDetailsOpen(true);
    setManualMode(false);
    setName(food.name);
    setUnit(food.unit);
    setQuantity(String(amount));
    if (amount !== food.baseQuantity && food.baseQuantity > 0) {
      applyNutritionRatio(food, amount / food.baseQuantity);
    } else {
      setCalories(String(food.baseCalories));
      setProtein(String(food.protein));
      setCarbs(String(food.carbs));
      setFat(String(food.fat));
      setSugar(food.sugar === undefined ? '' : String(food.sugar));
      setSalt(food.salt === undefined ? '' : String(food.salt));
      setSaturatedFat(food.saturatedFat === undefined ? '' : String(food.saturatedFat));
    }
    setManualReviewSource(null);
    setOriginalAiBase(null);
    const nextMealLabel = getMealLabelState();
    setMealLabel(nextMealLabel.selected);
    setCustomMealLabel(nextMealLabel.custom);
  }

  function openSearchSheet(category = 'All', focus = false) {
    setSearch('');
    setSelectedCategory(category);
    setFocusSearch(focus);
    setSearchSheetVisible(true);
  }

  function closeSearchSheet({ clearSearch = false }: { clearSearch?: boolean } = {}) {
    Keyboard.dismiss();
    setSearchSheetVisible(false);

    if (clearSearch) {
      setSearch('');
    }
  }

  function handleSelectFoodFromSearch(food: FoodDefinition) {
    closeSearchSheet();
    openFoodDetails(food);
  }

  function resetAiAutofill() {
    setAiDescription('');
    setAiMealResult(null);
    setEditableMealDraft(null);
    setIngredientEditDraft(null);
    setAiFoodResult(null);
    setIsGeneratingAiAutofill(false);
  }

  function setMealVoiceState(nextState: VoiceInputState) {
    voiceInputStateRef.current = nextState;
    setVoiceInputState(nextState);
  }

  function clearVoiceAutoStopTimer() {
    if (voiceAutoStopTimeoutRef.current) {
      clearTimeout(voiceAutoStopTimeoutRef.current);
      voiceAutoStopTimeoutRef.current = null;
    }
  }

  function getMealVoiceMimeType() {
    return Platform.OS === 'web' ? 'audio/webm' : 'audio/m4a';
  }

  function formatVoiceDuration(durationMs: number) {
    const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  }

  async function triggerHapticSafely(callback: () => Promise<void>) {
    try {
      await callback();
    } catch {
      // Haptics are optional feedback and should never block recording.
    }
  }

  function normalizeVoiceMetering(db?: number) {
    if (typeof db !== 'number') {
      return 0.15;
    }

    const minDb = -60;
    const clamped = Math.max(minDb, Math.min(0, db));
    return (clamped - minDb) / Math.abs(minDb);
  }

  function getVoiceLevelBars(level: number, durationMs: number) {
    const fallbackPulse = typeof mealVoiceRecorderState.metering === 'number'
      ? 0
      : (Math.sin(durationMs / 180) + 1) / 2;
    const activeLevel = Math.max(level, fallbackPulse * 0.55);

    return [0.35, 0.58, 0.82, 0.66, 0.45].map((weight, index) => {
      const wave = typeof mealVoiceRecorderState.metering === 'number'
        ? activeLevel
        : Math.max(0.18, Math.min(0.9, activeLevel + Math.sin(durationMs / 160 + index) * 0.18));
      return 8 + Math.round(22 * Math.max(0.12, Math.min(1, wave * weight + 0.18)));
    });
  }

  function appendVoiceTranscript(transcript: string) {
    const cleanedTranscript = transcript.replace(/\s+/g, ' ').trim();

    if (!cleanedTranscript) {
      return;
    }

    setAiDescription((currentDescription) => {
      const current = currentDescription.trim();
      const separator = current ? ' ' : '';
      const remainingLength = MAX_AI_DESCRIPTION_LENGTH - current.length - separator.length;

      if (remainingLength <= 0) {
        return currentDescription;
      }

      return `${current}${separator}${cleanedTranscript.slice(0, remainingLength)}`.slice(
        0,
        MAX_AI_DESCRIPTION_LENGTH,
      );
    });

    setTimeout(() => {
      aiDescriptionInputRef.current?.focus();
    }, 50);
  }

  async function handleStartVoiceRecording() {
    if (voiceInputStateRef.current !== 'idle') {
      return;
    }

    setMealVoiceState('requestingPermission');

    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();

      if (!permission.granted) {
        setMealVoiceState('idle');
        void triggerHapticSafely(() =>
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
        );
        showToast({
          title: 'Microphone access needed',
          message: 'Enable microphone access or type your meal.',
          type: 'warning',
        });
        AccessibilityInfo.announceForAccessibility('Microphone access is needed to describe your meal by voice.');
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await mealVoiceRecorder.prepareToRecordAsync();
      mealVoiceRecorder.record();
      setMealVoiceState('recording');
      void triggerHapticSafely(() =>
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
      );
      AccessibilityInfo.announceForAccessibility('Voice recording started.');
      clearVoiceAutoStopTimer();
      voiceAutoStopTimeoutRef.current = setTimeout(() => {
        if (voiceInputStateRef.current === 'recording') {
          void handleStopVoiceRecording();
        }
      }, MAX_VOICE_RECORDING_MS);
    } catch (error) {
      console.warn('Failed to start meal voice recording.', error);
      clearVoiceAutoStopTimer();
      setMealVoiceState('idle');
      void triggerHapticSafely(() =>
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
      );
      showToast({
        title: 'Could not start recording',
        message: 'Try again or type your meal.',
        type: 'warning',
      });
    }
  }

  async function handleTranscribeRecording(uri: string, durationMs?: number) {
    if (isMealVoiceTranscribingRef.current) {
      return;
    }

    isMealVoiceTranscribingRef.current = true;

    try {
      const result = await transcribeMealVoiceRecording({
        durationMs,
        languageHint: language,
        mimeType: getMealVoiceMimeType(),
        uri,
      });

      appendVoiceTranscript(result.transcript);
      setMealVoiceState('idle');
      showToast({
        title: 'Voice added',
        message: 'Review the description before generating.',
        type: 'success',
      });
      AccessibilityInfo.announceForAccessibility('Voice transcription completed.');
    } catch (error) {
      setMealVoiceState('error');

      const errorCode = error instanceof MealVoiceTranscriptionError ? error.code : 'TRANSCRIPTION_FAILED';
      const isBusy = errorCode === 'AI_TEMPORARILY_UNAVAILABLE';
      const isTimeout = errorCode === 'AI_TIMEOUT';
      const isTooLong = errorCode === 'AUDIO_TOO_LONG' || errorCode === 'AUDIO_TOO_LARGE';

      if (__DEV__) {
        console.warn('[Meal Voice] transcription failed', {
          code: errorCode,
          message: error instanceof Error ? error.message : String(error),
        });
      }

      void triggerHapticSafely(() =>
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
      );
      showToast({
        title: isTooLong
          ? t('mealVoice.tooLongTitle')
          : isTimeout
            ? t('mealVoice.timeoutTitle')
            : isBusy
              ? 'Voice transcription is busy'
              : 'Could not transcribe',
        message: isTooLong
          ? t('mealVoice.tooLongMessage')
          : isTimeout
            ? t('mealVoice.timeoutMessage')
            : isBusy
              ? 'Please try again in a moment.'
              : 'Try recording again or type your meal.',
        type: 'warning',
      });
      AccessibilityInfo.announceForAccessibility('Voice transcription failed.');
      setMealVoiceState('idle');
    } finally {
      isMealVoiceTranscribingRef.current = false;
    }
  }

  async function handleStopVoiceRecording() {
    if (voiceInputStateRef.current !== 'recording') {
      return;
    }

    clearVoiceAutoStopTimer();
    setMealVoiceState('transcribing');
    AccessibilityInfo.announceForAccessibility('Voice recording stopped. Transcribing.');
    const recordedDurationMs = mealVoiceRecorderState.durationMillis ?? 0;

    try {
      await mealVoiceRecorder.stop();
      void triggerHapticSafely(() =>
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
      );
      await setAudioModeAsync({ allowsRecording: false });
      const uri = mealVoiceRecorder.uri;

      if (!uri) {
        throw new MealVoiceTranscriptionError('MISSING_AUDIO', 'No audio was recorded.');
      }

      await handleTranscribeRecording(uri, recordedDurationMs);
    } catch (error) {
      console.warn('Failed to stop meal voice recording.', error);
      await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
      setMealVoiceState('idle');
      void triggerHapticSafely(() =>
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
      );
      showToast({
        title: 'Could not transcribe',
        message: 'Try recording again or type your meal.',
        type: 'warning',
      });
    }
  }

  async function handleCancelVoiceRecording({ silent = false }: { silent?: boolean } = {}) {
    clearVoiceAutoStopTimer();

    if (voiceInputStateRef.current === 'recording') {
      await mealVoiceRecorder.stop().catch(() => undefined);
    }

    await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
    setMealVoiceState('idle');

    if (!silent) {
      void triggerHapticSafely(() =>
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
      );
      AccessibilityInfo.announceForAccessibility('Voice recording cancelled.');
    }
  }

  function openMealAiFlow() {
    Keyboard.dismiss();
    resetAiAutofill();
    setActiveMode('mealAi');
  }

  function openCustomAiFlow() {
    Keyboard.dismiss();
    resetAiAutofill();
    setActiveMode('customAi');
  }

  function openMealBuilderManually() {
    setMealNameTouched(false);
    resetAiAutofill();
    setActiveMode('meal');
  }

  function openCustomFoodManually() {
    Keyboard.dismiss();
    setManualAddReturnContext(null);
    setScanFallbackRestore(null);
    setVisitedFields({});
    openManualDetails({ name: '' });
    setQuantity('100');
  }

  function openManualDetails(prefill?: { barcode?: string; name?: string }) {
    setSelectedFood(null);
    setDetailsOpen(true);
    setManualMode(true);
    setManualBarcode(prefill?.barcode ?? null);
    setName(prefill?.name ?? search.trim());
    setQuantity(prefill?.barcode ? '100' : '');
    setUnit('g');
    setCalories('');
    setProtein('');
    setCarbs('');
    setFat('');
    setSugar('');
    setSalt('');
    setSaturatedFat('');
    setManualReviewSource(null);
    setOriginalAiBase(null);
    const nextMealLabel = getMealLabelState();
    setMealLabel(nextMealLabel.selected);
    setCustomMealLabel(nextMealLabel.custom);
  }

  function createEditableMealDraft(estimate: AiMealEstimate): EditableMealDraft {
    return {
      title: estimate.mealName,
      description: aiDescription,
      provider: estimate.provider,
      model: estimate.model,
      confidence: estimate.confidence,
      isDemo: estimate.isDemo,
      ingredients: estimate.ingredients.map((ingredient, index) => ({
        id: `ai:${normalizeText(ingredient.name)}:${index}`,
        name: ingredient.name,
        quantity: round(ingredient.quantityValue),
        unit: ingredient.unit,
        calories: Math.round(ingredient.calories),
        protein: round(ingredient.protein),
        carbs: round(ingredient.carbs),
        fat: round(ingredient.fat),
      })),
    };
  }

  function applyEditableMealDraft(draft: EditableMealDraft) {
    const nextIngredients: MealIngredient[] = draft.ingredients.map((ingredient, index) => ({
      foodId: ingredient.id || `ai:${normalizeText(ingredient.name)}:${index}`,
      name: ingredient.name,
      quantity: round(ingredient.quantity),
      unit: ingredient.unit,
      calories: Math.round(ingredient.calories),
      protein: round(ingredient.protein),
      carbs: round(ingredient.carbs),
      fat: round(ingredient.fat),
      baseQuantity: round(ingredient.quantity),
      baseCalories: Math.round(ingredient.calories),
      baseProtein: round(ingredient.protein),
      baseCarbs: round(ingredient.carbs),
      baseFat: round(ingredient.fat),
    }));

    setMealName(draft.title);
    setMealIngredients(nextIngredients);
    resetIngredientForm();
    resetAiAutofill();
    setActiveMode('meal');
  }

  function applyAiMealEstimate(estimate: AiMealEstimate) {
    applyEditableMealDraft(createEditableMealDraft(estimate));
  }

  function applyAiFoodEstimate(estimate: AiFoodEstimate) {
    const parsedServing = parseServingSize(estimate.servingSize);
    const quantityText = parsedServing.quantity === null ? '1' : String(parsedServing.quantity);
    const unitText = parsedServing.unit ?? 'serving';
    const nextMealLabel = getMealLabelState();

    setSelectedFood(null);
    setDetailsOpen(true);
    setManualMode(true);
    setManualBarcode(null);
    setName(estimate.name);
    setQuantity(quantityText);
    setUnit(unitText);
    setCalories(String(Math.round(estimate.calories)));
    setProtein(String(round(estimate.protein)));
    setCarbs(String(round(estimate.carbs)));
    setFat(String(round(estimate.fat)));
    setSugar(estimate.sugar === undefined ? '' : String(round(estimate.sugar)));
    setSalt(estimate.salt === undefined ? '' : String(round(estimate.salt)));
    setSaturatedFat('');
    setManualReviewSource('aiFoodEstimate');
    setOriginalAiBase({
      quantity: Number(quantityText),
      unit: unitText,
      calories: Math.round(estimate.calories),
      protein: round(estimate.protein),
      carbs: round(estimate.carbs),
      fat: round(estimate.fat),
    });
    setMealLabel(nextMealLabel.selected);
    setCustomMealLabel(nextMealLabel.custom);
    setActiveMode('find');
  }

  function handleEditAiFoodDescription() {
    setAiFoodResult(null);
    setTimeout(() => {
      aiDescriptionInputRef.current?.focus();
    }, 50);
  }

  function getAiProviderLabel(result?: AiMealEstimate | AiFoodEstimate | null) {
    if (!result) {
      return null;
    }

    if (result.isDemo) {
      return 'Demo estimate - for testing only';
      return 'Demo estimate — for testing only';
    }

    if (!__DEV__) {
      return null;
    }

    const providerLabel =
      result.provider === 'gemini'
        ? 'Gemini'
        : result.provider === 'openrouter'
          ? 'OpenRouter'
          : result.provider === 'groq'
            ? 'Groq'
            : null;

    return providerLabel ? `AI estimate · ${providerLabel}` : 'AI estimate';
  }

  async function handleGenerateAiMeal() {
    if (!aiDescription.trim() || isGeneratingAiAutofill || !canSpendTokens(AI_AUTOFILL_TOKEN_COST)) {
      return;
    }

    setIsGeneratingAiAutofill(true);

    try {
      const estimate = await generateMealFromDescription(aiDescription.trim());

      if (!estimate.ingredients.length) {
        throw new Error('AI meal estimate returned no ingredients.');
      }

      console.log('[AI Autofill] Provider used:', estimate.provider, estimate.model);

      const didSpend = estimate.isDemo
        ? true
        : await spendTokens(AI_AUTOFILL_TOKEN_COST, 'ai_meal_autofill');

      if (!didSpend) {
        showToast({ title: t('ai.notEnoughTokens'), type: 'warning' });
        return;
      }

      setAiMealResult(estimate);
      setEditableMealDraft(createEditableMealDraft(estimate));
      setIngredientEditDraft(null);
      setActiveMode('mealAiReview');
    } catch (error) {
      if (isAiQuotaExceededError(error)) {
        showToast({
          title: t('ai.limitReached'),
          message: t('ai.limitReachedMessage'),
          type: 'warning',
        });
      } else if (isAiTemporarilyUnavailableError(error)) {
        showToast({
          title: t('ai.busy'),
          message: t('ai.busyMessage'),
          type: 'warning',
        });
      } else if (isAiModelUnavailableError(error)) {
        showToast({
          title: 'AI model unavailable',
          message: 'No compatible AI model is available for this project.',
          type: 'warning',
        });
      } else {
        console.error('AI meal autofill failed', error);
        showToast({ title: 'Could not create estimate', type: 'error' });
      }
    } finally {
      setIsGeneratingAiAutofill(false);
    }
  }

  async function handleGenerateAiFood() {
    if (!aiDescription.trim() || isGeneratingAiAutofill || !canSpendTokens(AI_AUTOFILL_TOKEN_COST)) {
      return;
    }

    setIsGeneratingAiAutofill(true);

    try {
      const estimate = await generateFoodFromDescription(aiDescription.trim());

      if (!estimate.name.trim() || estimate.calories < 0) {
        throw new Error('AI food estimate was not usable.');
      }

      console.log('[AI Autofill] Provider used:', estimate.provider, estimate.model);

      const didSpend = estimate.isDemo
        ? true
        : await spendTokens(AI_AUTOFILL_TOKEN_COST, 'ai_food_autofill');

      if (!didSpend) {
        showToast({ title: t('ai.notEnoughTokens'), type: 'warning' });
        return;
      }

      setAiFoodResult(estimate);
    } catch (error) {
      if (isAiQuotaExceededError(error)) {
        showToast({
          title: t('ai.limitReached'),
          message: t('ai.limitReachedMessage'),
          type: 'warning',
        });
      } else if (isAiTemporarilyUnavailableError(error)) {
        showToast({
          title: t('ai.busy'),
          message: t('ai.busyMessage'),
          type: 'warning',
        });
      } else if (isAiModelUnavailableError(error)) {
        showToast({
          title: 'AI model unavailable',
          message: 'No compatible AI model is available for this project.',
          type: 'warning',
        });
      } else {
        if (__DEV__ && !(error instanceof Error && error.name === 'FunctionsFetchError')) {
          console.warn('AI food autofill failed', error instanceof Error ? error.name : 'Unknown error');
        }
        showToast({ title: 'Could not create estimate', type: 'error' });
      }
    } finally {
      setIsGeneratingAiAutofill(false);
    }
  }

  function renderMealLabelSelector() {
    return (
      <View style={styles.field}>
        <Text style={[styles.label, textStyle]}>{t('add.meal')}</Text>
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.mealLabelChips}>
          {[...DEFAULT_MEAL_LABELS, CUSTOM_MEAL_LABEL].map((label) => {
            const isSelected = mealLabel === label;

            return (
              <Pressable
                accessibilityRole="button"
                key={label}
                onPress={() => setMealLabel(label)}
                style={({ pressed }) => [
                  styles.mealLabelChip,
                  {
                    backgroundColor: isSelected ? theme.actionFill : theme.chipBackground,
                    borderColor: isSelected ? theme.primary : theme.cardBorder,
                  },
                  pressed && styles.buttonPressed,
                ]}>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.mealLabelChipText,
                    { color: isSelected ? '#FFFFFF' : theme.text },
                  ]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {mealLabel === CUSTOM_MEAL_LABEL ? (
          <TextInput
            autoCapitalize="words"
            onChangeText={setCustomMealLabel}
            placeholder={t('add.customMealLabel')}
            accessibilityLabel={t('add.customMealLabel')}
            placeholderTextColor={theme.mutedText}
            style={[styles.input, inputStyle]}
            value={customMealLabel}
          />
        ) : null}
      </View>
    );
  }

  function findFoodByBarcode(value: string) {
    const normalizedValue = normalizeText(value);

    return allFoods.find((food) => {
      if (normalizeText(food.id) === normalizedValue) {
        return true;
      }

      if (food.barcode && normalizeText(food.barcode) === normalizedValue) {
        return true;
      }

      return food.keywords.some((keyword) => {
        const normalizedKeyword = normalizeText(keyword);
        return normalizedKeyword === normalizedValue || normalizedKeyword.includes(normalizedValue);
      });
    });
  }

  async function fetchOpenFoodFactsFood(barcode: string): Promise<OpenFoodFactsLookupResult> {
    try {
      const params = new URLSearchParams({
        fields: OPEN_FOOD_FACTS_FIELDS,
      });
      const response = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
          barcode,
        )}.json?${params.toString()}`,
        {
          headers: {
            'User-Agent': 'CalorieTrackerApp/1.0 contact:dev@example.com',
          },
        },
      );

      if (!response.ok) {
        console.warn('Open Food Facts lookup failed.', { barcode, status: response.status });
        return { type: 'network_error', message: `Open Food Facts returned ${response.status}.` };
      }

      const data = (await response.json()) as OpenFoodFactsProductResponse;
      console.log('Open Food Facts status', { barcode, status: data.status });

      if (data.status !== 1 || !data.product) {
        return { type: 'not_found' };
      }

      const name = (data.product.product_name || data.product.generic_name || '').trim();

      if (!name) {
        console.warn('Open Food Facts validation failed.', {
          barcode,
          reason: 'Product has no usable name.',
        });
        return {
          type: 'incomplete',
          product: {
            barcode,
            name: 'Scanned product',
            brand: data.product.brands?.trim() || undefined,
            validation: {
              isValid: false,
              missingFields: ['name'],
              reason: 'Product exists, but the name or nutrition data is incomplete.',
            },
          },
        };
      }

      const validation = validateOpenFoodFactsNutrition(data.product);
      const mappedFood = mapOpenFoodFactsProduct(barcode, data.product);

      if (!validation.isValid || !mappedFood) {
        console.warn('Open Food Facts validation failed.', {
          barcode,
          missingFields: validation.missingFields,
          reason: validation.reason,
        });
        return {
          type: 'incomplete',
          product: {
            barcode,
            name,
            brand: data.product.brands?.trim() || undefined,
            validation,
          },
        };
      }

      return { type: 'found', food: mappedFood };
    } catch (error) {
      console.warn('Open Food Facts lookup failed.', { barcode, error });
      return { type: 'network_error', message: 'Network request failed.' };
    }
  }

  async function saveScannedFoodToSupabase(scannedBarcode: string, product: FoodDefinition) {
    const profileId = await loadProfileId();

    if (!profileId) {
      return;
    }

    const calories = Math.round(product.calories);
    const baseCalories = Math.round(product.baseCalories ?? product.calories);
    const mappedScannedFood = {
      user_id: profileId,
      barcode: product.barcode ?? scannedBarcode,
      food_key: product.id ?? scannedBarcode,
      name: product.name,
      category: product.category ?? 'Scanned food',
      base_quantity: Number(product.baseQuantity ?? 100),
      unit: product.unit ?? 'g',
      calories,
      protein: Number(product.protein ?? 0),
      carbs: Number(product.carbs ?? 0),
      fat: Number(product.fat ?? 0),
      base_calories: baseCalories,
      base_protein: Number(product.protein ?? 0),
      base_carbs: Number(product.carbs ?? 0),
      base_fat: Number(product.fat ?? 0),
      source: 'barcode' as const,
      keywords: product.keywords ?? [],
      created_at: new Date().toISOString(),
    };

    await createScannedFood(mappedScannedFood);
  }

  async function handleBarcodeScanned(value: string): Promise<BarcodeLookupStatus> {
    console.log('Barcode scanned', { barcode: value });
    setPendingScannedFood(null);
    setIncompleteScannedProduct(null);
    setNetworkErrorBarcode(null);
    const food = findFoodByBarcode(value);

    if (food) {
      console.log('Barcode lookup source used', {
        barcode: value,
        source: food.source === 'barcode' ? 'scanned cache' : 'local',
      });
      await saveScannedFoodToSupabase(value, food);
      setPendingScannedFood(food);
      return 'found' as const;
    }

    const lookup = await fetchOpenFoodFactsFood(value);

    if (lookup.type === 'network_error') {
      setNetworkErrorBarcode(value);
      return 'network_error' as const;
    }

    if (lookup.type === 'not_found') {
      return 'not_found' as const;
    }

    if (lookup.type === 'incomplete') {
      console.log('Barcode lookup source used', { barcode: value, source: 'Open Food Facts incomplete' });
      setIncompleteScannedProduct(lookup.product);
      return 'incomplete' as const;
    }

    console.log('Barcode lookup source used', { barcode: value, source: 'Open Food Facts' });
    const cachedTemplate = await addFoodTemplate({
      barcode: value,
      name: lookup.food.name,
      category: lookup.food.category,
      baseQuantity: lookup.food.baseQuantity,
      unit: lookup.food.unit,
      baseCalories: lookup.food.baseCalories,
      protein: lookup.food.protein,
      carbs: lookup.food.carbs,
      fat: lookup.food.fat,
      sugar: lookup.food.sugar,
      salt: lookup.food.salt,
      saturatedFat: lookup.food.saturatedFat,
      keywords: lookup.food.keywords,
      servingPresets: lookup.food.servingPresets,
      source: 'barcode',
    });
    const cachedFood = templateToFoodDefinition(cachedTemplate);

    await saveScannedFoodToSupabase(value, cachedFood);
    setPendingScannedFood(cachedFood);
    return 'found' as const;
  }

  async function handleInternetProductLookup(barcode: string) {
    const result = await lookupBarcodeOnline(barcode);

    if (result.status === 'not_found') {
      showToast({
        title: t('barcode.productNotFoundOnline'),
        message: t('barcode.aiShouldReview'),
        type: 'info',
      });
      return 'not_found' as const;
    }

    if (result.status === 'error') {
      showToast({
        title: t('barcode.lookupFailed'),
        message: result.error,
        type: 'warning',
      });
      return 'error' as const;
    }

    const food = mapOnlineLookupProduct(result.product);
    const didSpend = await spendTokens(1, 'internet_product_lookup');

    if (!didSpend) {
      showToast({ title: t('ai.notEnoughTokens'), type: 'warning' });
      return 'error' as const;
    }

    await saveScannedFoodToSupabase(barcode, food);
    setPendingScannedFood(food);
    showToast({
      title: t('toast.productSaved'),
      message: t('barcode.aiShouldReview'),
      type: 'success',
    });
    return 'found' as const;
  }

  function handleAddReviewedProduct(amount: number) {
    if (!pendingScannedFood) return;
    setPendingScannedFood(null);
    setActiveMode('find');
    openFoodDetails(pendingScannedFood, amount);
  }

  function handleDismissReviewedProduct() {
    setPendingScannedFood(null);
    setIncompleteScannedProduct(null);
    setNetworkErrorBarcode(null);
  }

  function handleCompleteScannedProduct(product: IncompleteScannedProduct) {
    setPendingScannedFood(null);
    setNetworkErrorBarcode(null);
    setManualAddReturnContext({ type: 'incomplete', product });
    setScanFallbackRestore(null);
    setActiveMode('find');
    openManualDetails({ barcode: product.barcode, name: product.name });
  }

  function handleAddScannedProductManually(barcode: string) {
    setPendingScannedFood(null);
    setIncompleteScannedProduct(null);
    setNetworkErrorBarcode(null);
    setManualAddReturnContext({ type: 'not_found', barcode });
    setScanFallbackRestore(null);
    setActiveMode('find');
    openManualDetails({ barcode });
  }

  async function selectMealPhoto(source: 'camera' | 'library') {
    const permission =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        source === 'camera' ? 'Camera permission needed' : 'Photo library permission needed',
        'Allow access to choose a meal photo.',
      );
      return;
    }

    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            aspect: [4, 3],
            quality: 0.8,
          })
        : await ImagePicker.launchImageLibraryAsync({
            allowsEditing: true,
            aspect: [4, 3],
            mediaTypes: ['images'],
            quality: 0.8,
          });

    if (result.canceled || !result.assets[0]?.uri) {
      return;
    }

    setMealPhotoUri(result.assets[0].uri);
    setMealPhotoEstimateVisible(false);
    setMealPhotoAiEstimate(null);
    setMealPhotoEstimateError(null);
  }

  function resetMealPhotoFlow() {
    setMealPhotoUri(null);
    setMealPhotoEstimateVisible(false);
    setMealPhotoAiEstimate(null);
    setIsEstimatingMealPhoto(false);
    setMealPhotoEstimateError(null);
  }

  function toMealPhotoEstimate(estimate: MealPhotoVisionEstimate): MealPhotoEstimate {
    return {
      name: estimate.mealName,
      calories: Math.round(estimate.totals.calories),
      protein: round(estimate.totals.protein),
      carbs: round(estimate.totals.carbs),
      fat: round(estimate.totals.fat),
      confidence:
        estimate.confidence === 'low'
          ? 'Low estimate confidence'
          : 'Medium estimate confidence',
      explanation:
        estimate.notes.length > 0
          ? estimate.notes.join(' ')
          : 'AI estimates are approximate. Review before saving.',
      provider: estimate.provider,
      model: estimate.model,
      isDemo: estimate.isDemo,
      items: estimate.items.map((item, index) => ({
        id: `meal-photo-${index}-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: item.name,
        estimatedQuantity: item.estimatedQuantity,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
        fat: item.fat,
        confidence: item.confidence,
        notes: item.notes,
      })),
      notes: estimate.notes,
    };
  }

  function getMealPhotoFailureCopy(error: unknown) {
    if (error instanceof MealPhotoVisionError) {
      if (error.code === 'NO_FOOD_DETECTED') {
        return {
          title: t('scanMeal.noFoodDetectedTitle'),
          message: t('scanMeal.noFoodDetectedMessage'),
          type: 'info' as const,
        };
      }

      if (error.code === 'AI_TEMPORARILY_UNAVAILABLE' || error.code === 'AI_TIMEOUT') {
        return {
          title: t('ai.busy'),
          message: t('scanMeal.estimateFailedMessage'),
          type: 'warning' as const,
        };
      }

      if (error.code === 'AI_QUOTA_EXCEEDED') {
        return {
          title: t('ai.limitReached'),
          message: t('ai.limitReachedMessage'),
          type: 'warning' as const,
        };
      }

      if (error.code === 'MISSING_AI_PROVIDER_KEY') {
        return {
          title: 'AI is not configured',
          message: 'Add this meal manually for now.',
          type: 'error' as const,
        };
      }
    }

    return {
      title: t('scanMeal.estimateFailedTitle'),
      message: t('scanMeal.estimateFailedMessage'),
      type: 'warning' as const,
    };
  }

  async function handleEstimateMealPhoto() {
    if (!mealPhotoUri || isEstimatingMealPhoto) {
      return;
    }

    if (!canSpendTokens(MEAL_PHOTO_TOKEN_COST)) {
      showToast({
        title: t('scanMeal.notEnoughTokens'),
        message: 'Meal photo estimates cost 5 tokens.',
        type: 'warning',
      });
      return;
    }

    setIsEstimatingMealPhoto(true);
    setMealPhotoEstimateError(null);
    showToast({
      title: t('scanMeal.estimatingMeal'),
      message: t('scanMeal.thisCanTakeSeconds'),
      type: 'info',
    });

    try {
      const visionEstimate = await estimateMealPhoto(mealPhotoUri);

      if (!visionEstimate.isDemo) {
        const didSpend = await spendTokens(MEAL_PHOTO_TOKEN_COST, 'meal_photo_estimate');

        if (!didSpend) {
          showNotEnoughTokensAlert();
          return;
        }

      }

      setMealPhotoAiEstimate(toMealPhotoEstimate(visionEstimate));
      setMealPhotoEstimateVisible(true);
      setMealPhotoEstimateError(null);
      showToast({
        title: t('scanMeal.reviewEstimate'),
        message: 'Review the estimate before saving.',
        type: 'success',
      });
    } catch (error) {
      const copy = getMealPhotoFailureCopy(error);
      setMealPhotoEstimateError(copy.message);
      showToast(copy);

      if (!(error instanceof MealPhotoVisionError)) {
        console.error('[Meal Photo Vision] unexpected failure', error);
      }
    } finally {
      setIsEstimatingMealPhoto(false);
    }
  }

  function resetNutritionFactsFlow() {
    setNutritionFactsBarcode(null);
    setNutritionFactsImageUri(null);
    setNutritionFactsText('');
    setNutritionFactsOcrMessage(null);
    setNutritionFactsStep('idle');
    setNutritionFactsError(null);
    setIsExtractingNutritionText(false);
    setIsSavingNutritionProduct(false);
    setParsedNutritionFacts(null);
    setEditedName(undefined);
    setLabelName(undefined);
    setNutritionCalories('');
    setNutritionProtein('');
    setNutritionCarbs('');
    setNutritionFat('');
    setNutritionSugar('');
    setNutritionSalt('');
    setNutritionSaturatedFat('');
    setNutritionServingBasis('100g');
  }

  function applyParsedNutritionFacts(parsed: ParsedNutritionFacts) {
    setParsedNutritionFacts(parsed);
    setNutritionCalories(parsed.calories === undefined ? '' : String(parsed.calories));
    setNutritionProtein(parsed.protein === undefined ? '' : String(parsed.protein));
    setNutritionCarbs(parsed.carbs === undefined ? '' : String(parsed.carbs));
    setNutritionFat(parsed.fat === undefined ? '' : String(parsed.fat));
    setNutritionSugar(parsed.sugar === undefined ? '' : String(parsed.sugar));
    setNutritionSalt(parsed.salt === undefined ? '' : String(parsed.salt));
    setNutritionSaturatedFat(parsed.saturatedFat === undefined ? '' : String(parsed.saturatedFat));
    setNutritionServingBasis(parsed.unit === 'ml' ? '100ml' : '100g');
  }

  function beginNutritionFactsScan(barcode: string) {
    setNutritionFactsBarcode(barcode);
    setNutritionFactsImageUri(null);
    setNutritionFactsText('');
    setNutritionFactsOcrMessage(null);
    setNutritionFactsError(null);
    setParsedNutritionFacts(null);
    if (barcode !== nutritionFactsBarcode) {
      setEditedName(undefined);
      setLabelName(undefined);
    }
    setNutritionCalories('');
    setNutritionProtein('');
    setNutritionCarbs('');
    setNutritionFat('');
    setNutritionSugar('');
    setNutritionSalt('');
    setNutritionSaturatedFat('');
    setNutritionServingBasis('100g');
    setNutritionFactsStep('idle');
    setIsExtractingNutritionText(false);
  }

  function handleFillNutritionFactsManually() {
    Keyboard.dismiss();
    setNutritionFactsOcrMessage(null);
    setNutritionFactsError(null);
    setParsedNutritionFacts(null);
    setNutritionCalories('');
    setNutritionProtein('');
    setNutritionCarbs('');
    setNutritionFat('');
    setNutritionSugar('');
    setNutritionSalt('');
    setNutritionSaturatedFat('');
    setNutritionServingBasis('100g');
    setNutritionFactsStep('review');
  }

  async function handleNutritionLabelImageSelected(imageUri: string, barcode = nutritionFactsBarcode) {
    setNutritionFactsImageUri(imageUri);
    setNutritionFactsText('');
    setNutritionFactsOcrMessage(null);
    setNutritionFactsError(null);
    setParsedNutritionFacts(null);
    setNutritionFactsStep('loading');
    setIsExtractingNutritionText(true);
    showToast({
      title: 'Reading nutrition label...',
      message: 'We will fill values when the label is readable.',
      type: 'info',
    });

    try {
      const visionResult = await parseNutritionLabelImage({
        imageUri,
        productName: incompleteScannedProduct?.barcode === barcode
          ? usableProductName(incompleteScannedProduct.name) : undefined,
        barcode,
      });
      const detectedName = usableProductName(visionResult.productName);
      if (detectedName && visionResult.confidence !== 'low') setLabelName(detectedName);
      const hasUsableRequiredValue =
        visionResult.parsed.calories !== undefined ||
        [visionResult.parsed.protein, visionResult.parsed.carbs, visionResult.parsed.fat].filter(
          (value) => value !== undefined,
        ).length >= 2;

      if (!hasUsableRequiredValue || visionResult.confidence === 'low') {
        applyParsedNutritionFacts(visionResult.parsed);
        setNutritionFactsOcrMessage('We could not read all values clearly. Retake the photo or add it manually.');
        setNutritionFactsStep('manualPaste');
        showToast({
          title: 'Could not read label',
          message: 'Try a clearer photo or add it manually.',
          type: 'warning',
        });
        return;
      }

      setNutritionFactsText(visionResult.notes.join('\n'));
      applyParsedNutritionFacts(visionResult.parsed);
      setNutritionFactsOcrMessage('Detected from label with AI Vision. Please review before saving.');
      setNutritionFactsStep('review');
      showToast({
        title: 'Nutrition label extracted',
        message: 'Review the values before saving.',
        type: 'success',
      });
    } catch (error) {
      let fallbackMessage = 'We could not read all values clearly. Retake the photo or add it manually.';
      let toastTitle = 'Could not read nutrition label';
      let toastMessage = 'Try a clearer photo or add it manually.';
      let toastType: 'warning' | 'error' | 'info' = 'warning';

      if (error instanceof NutritionVisionError) {
        if (error.code === 'AI_TEMPORARILY_UNAVAILABLE') {
          fallbackMessage = 'AI is busy right now. Please try again in a moment.';
          toastTitle = 'AI is busy';
          toastMessage = 'Try again in a moment.';
        } else if (error.code === 'AI_QUOTA_EXCEEDED') {
          fallbackMessage = 'AI limit reached. Try again later or add it manually.';
          toastTitle = 'AI limit reached';
          toastMessage = 'Try again later or add it manually.';
        } else if (error.code === 'NO_NUTRITION_VALUES_FOUND') {
          fallbackMessage = 'No nutrition values found. Try a clearer photo or add it manually.';
          toastTitle = 'No values found';
          toastMessage = 'Make sure the nutrition table is inside the frame.';
          toastType = 'info';
        } else if (error.code === 'AI_RESPONSE_TRUNCATED') {
          fallbackMessage = 'AI response was incomplete. Try again or retake the photo.';
          toastTitle = 'AI response was incomplete';
          toastMessage = 'Try again or retake the photo.';
        } else if (error.code === 'INVALID_AI_RESPONSE' || error.code === 'GEMINI_EMPTY_RESPONSE') {
          fallbackMessage = 'We could not read the label clearly. Try again or add it manually.';
          toastTitle = 'Could not read label';
          toastMessage = 'Try again or add it manually.';
        } else if (
          error.code === 'SUPABASE_NOT_CONFIGURED' ||
          error.code === 'MISSING_GEMINI_KEY' ||
          error.code === 'GEMINI_API_KEY_MISSING'
        ) {
          fallbackMessage = 'Nutrition label reading is not configured yet. Add this food manually.';
          toastTitle = 'AI is not configured yet';
          toastMessage = 'Add this food manually for now.';
          toastType = 'error';
        } else if (error.code === 'IMAGE_TOO_LARGE') {
          fallbackMessage = 'Image is too large. Retake closer to the label or add it manually.';
          toastTitle = 'Image is too large';
          toastMessage = 'Retake closer to the label.';
        } else if (error.code === 'UNSUPPORTED_IMAGE_TYPE' || error.code === 'MISSING_IMAGE') {
          fallbackMessage = 'We could not prepare this image. Retake the photo or add it manually.';
          toastTitle = 'Could not read image';
          toastMessage = 'Retake the photo or add it manually.';
        }

      } else {
        console.error('Unexpected nutrition vision error', error);
        toastType = 'error';
      }

      showToast({
        title: toastTitle,
        message: toastMessage,
        type: toastType,
      });
      setNutritionFactsOcrMessage(fallbackMessage);
      setNutritionFactsStep('manualPaste');
    } finally {
      setIsExtractingNutritionText(false);
    }
  }

  async function pickNutritionFactsFromGallery(barcode: string) {
    beginNutritionFactsScan(barcode);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow access to pick a nutrition label image.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [4, 3],
      mediaTypes: ['images'],
      quality: 0.8,
    });

    if (result.canceled) {
      return;
    }

    const imageUri = result.assets?.[0]?.uri;

    if (!imageUri) {
      setNutritionFactsError('Could not read selected image. Try again.');
      setNutritionFactsStep('error');
      return;
    }

    await handleNutritionLabelImageSelected(imageUri, barcode);
  }

  function handleParseNutritionFactsText() {
    const parsed = parseNutritionFactsText(nutritionFactsText);
    console.log('[Nutrition OCR] parsed', parsed);
    applyParsedNutritionFacts(parsed);
    Keyboard.dismiss();
    setNutritionFactsOcrMessage('We filled what we could read. Please review before saving.');
    setNutritionFactsError(null);
    setNutritionFactsStep('review');
  }

  async function handleSaveNutritionFactsProduct() {
    if (!nutritionFactsBarcode) {
      return;
    }

    if (!nutritionProductName.trim()) {
      Alert.alert('Product name required', 'Enter a product name before saving.');
      return;
    }

    if (
      !isReviewNumberInRange(nutritionCalories, 0, 1000) ||
      !isReviewNumberInRange(nutritionProtein, 0, 100) ||
      !isReviewNumberInRange(nutritionCarbs, 0, 100) ||
      !isReviewNumberInRange(nutritionFat, 0, 100)
    ) {
      Alert.alert('Nutrition incomplete', 'Complete the missing nutrition values to save this product.');
      return;
    }

    if (isSavingNutritionProduct) {
      return;
    }

    setIsSavingNutritionProduct(true);

    const baseQuantity = nutritionServingBasis === 'serving' ? 1 : 100;
    const servingUnit =
      nutritionServingBasis === '100ml' ? 'ml' : nutritionServingBasis === 'serving' ? 'serving' : 'g';
    const food: FoodDefinition = {
      id: nutritionFactsBarcode,
      barcode: nutritionFactsBarcode,
      name: nutritionProductName.trim(),
      category: 'Scanned food',
      baseQuantity,
      unit: servingUnit,
      calories: Math.round(parseReviewNumber(nutritionCalories) ?? 0),
      baseCalories: Math.round(parseReviewNumber(nutritionCalories) ?? 0),
      protein: round(parseReviewNumber(nutritionProtein) ?? 0),
      carbs: round(parseReviewNumber(nutritionCarbs) ?? 0),
      fat: round(parseReviewNumber(nutritionFat) ?? 0),
      sugar: nutritionSugar ? round(parseReviewNumber(nutritionSugar) ?? 0) : undefined,
      salt: nutritionSalt ? round(parseReviewNumber(nutritionSalt) ?? 0) : undefined,
      saturatedFat: nutritionSaturatedFat ? round(parseReviewNumber(nutritionSaturatedFat) ?? 0) : undefined,
      keywords: [nutritionProductName.trim(), nutritionFactsBarcode],
      source: 'barcode',
    };

    try {
      const cachedTemplate = await addFoodTemplate({
        barcode: nutritionFactsBarcode,
        name: food.name,
        category: food.category,
        baseQuantity: food.baseQuantity,
        unit: food.unit,
        baseCalories: food.baseCalories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        sugar: food.sugar,
        salt: food.salt,
        saturatedFat: food.saturatedFat,
        keywords: food.keywords,
        source: 'barcode',
      });
      const cachedFood = templateToFoodDefinition(cachedTemplate);

      await saveScannedFoodToSupabase(nutritionFactsBarcode, cachedFood);
      resetNutritionFactsFlow();
      setPendingScannedFood(cachedFood);
      showToast({
        title: t('toast.productSaved'),
        type: 'success',
      });
    } finally {
      setIsSavingNutritionProduct(false);
    }
  }

  async function handleSaveMealPhotoEstimate() {
    const estimate = mealPhotoAiEstimate;

    if (!estimate) {
      return;
    }

    await addFood({
      name: estimate.name,
      foodKey: `meal_photo:${estimate.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'estimated-meal'}`,
      source: 'meal_photo',
      calories: estimate.calories,
      quantity: '1 plate',
      quantityValue: 1,
      unit: 'plate',
      protein: estimate.protein,
      carbs: estimate.carbs,
      fat: estimate.fat,
      baseQuantity: 1,
      baseCalories: estimate.calories,
      baseProtein: estimate.protein,
      baseCarbs: estimate.carbs,
      baseFat: estimate.fat,
      mealLabel: effectiveMealLabel,
    });
    resetMealPhotoFlow();
    showToast({
      title: t('toast.addedToToday'),
      message: `${estimate.name} was added to your daily log.`,
      type: 'success',
    });
    router.push('/');
  }

  function closeDetails() {
    if (!isEditing) {
      if (manualReviewSource === 'aiFoodEstimate') {
        setDetailsOpen(false);
        setManualMode(false);
        setSelectedFood(null);
        setManualBarcode(null);
        setManualReviewSource(null);
        setActiveMode('customAi');
        return;
      }

      if (manualAddReturnContext) {
        setDetailsOpen(false);
        setManualMode(false);
        setSelectedFood(null);
        setManualBarcode(null);
        setPendingScannedFood(null);
        setNetworkErrorBarcode(null);

        if (manualAddReturnContext.type === 'incomplete') {
          setIncompleteScannedProduct(manualAddReturnContext.product);
          setScanFallbackRestore(null);
        } else {
          setIncompleteScannedProduct(null);
          setScanFallbackRestore({ barcode: manualAddReturnContext.barcode, nonce: Date.now() });
        }

        setManualAddReturnContext(null);
        setActiveMode('scan');
        return;
      }

      setDetailsOpen(false);
      setManualMode(false);
      setSelectedFood(null);
    } else {
      resetTransientAddState();
      router.replace('/');
    }
  }

  function applyNutritionRatio(food: FoodDefinition, ratio: number) {
    setCalories(String(round(food.baseCalories * ratio, 0)));
    setProtein(String(round(food.protein * ratio)));
    setCarbs(String(round(food.carbs * ratio)));
    setFat(String(round(food.fat * ratio)));
    const optional = (value?: number) => value == null ? '' : String(round(value * ratio));
    setSugar(optional(food.sugar));
    setSalt(optional(food.salt));
    setSaturatedFat(optional(food.saturatedFat));
  }

  function updateFromRatio(nextRatio: number) {
    if (selectedFood && Number.isFinite(nextRatio)) applyNutritionRatio(selectedFood, nextRatio);
  }

  function updateIngredientFromRatio(nextRatio: number) {
    if (!selectedIngredient || !Number.isFinite(nextRatio)) {
      return;
    }

    setIngredientCalories(String(round(selectedIngredient.baseCalories * nextRatio, 0)));
    setIngredientProtein(String(round(selectedIngredient.protein * nextRatio)));
    setIngredientCarbs(String(round(selectedIngredient.carbs * nextRatio)));
    setIngredientFat(String(round(selectedIngredient.fat * nextRatio)));
  }

  function handleQuantityChange(value: string) {
    setQuantity(value);

    if (!selectedFood || selectedFood.baseQuantity <= 0) {
      return;
    }

    updateFromRatio(toNumber(value) / selectedFood.baseQuantity);
  }

  function handleServingPreset(preset: ServingPreset) {
    if (manualMode) {
      setUnit(preset.unit);
      setQuantity(String(preset.quantity));

      const base = originalAiBase ?? {
        quantity: toNumber(quantity),
        unit,
        calories: toNumber(calories),
        protein: toNumber(protein),
        carbs: toNumber(carbs),
        fat: toNumber(fat),
      };
      const scaled = scaleNutrition(
        {
          calories: base.calories,
          protein: base.protein,
          carbs: base.carbs,
          fat: base.fat,
        },
        base.quantity,
        preset.quantity,
      );

      setCalories(String(scaled.calories));
      setProtein(String(scaled.protein));
      setCarbs(String(scaled.carbs));
      setFat(String(scaled.fat));
      return;
    }

    setQuantity(String(preset.quantity));
    setUnit(preset.unit);

    if (
      typeof preset.calories === 'number' &&
      typeof preset.protein === 'number' &&
      typeof preset.carbs === 'number' &&
      typeof preset.fat === 'number'
    ) {
      setCalories(String(preset.calories));
      setProtein(String(preset.protein));
      setCarbs(String(preset.carbs));
      setFat(String(preset.fat));
      return;
    }

    if (selectedFood && selectedFood.baseQuantity > 0) {
      updateFromRatio(preset.quantity / selectedFood.baseQuantity);
    }
  }

  function handleCaloriesChange(value: string) {
    setCalories(value);

    if (!selectedFood || selectedFood.baseCalories <= 0) {
      return;
    }

    const ratio = toNumber(value) / selectedFood.baseCalories;
    setQuantity(String(round(selectedFood.baseQuantity * ratio)));
    setProtein(String(round(selectedFood.protein * ratio)));
    setCarbs(String(round(selectedFood.carbs * ratio)));
    setFat(String(round(selectedFood.fat * ratio)));
  }

  function openIngredientDetails(food: FoodDefinition) {
    Keyboard.dismiss();
    setSelectedIngredient(food);
    setIngredientSearch('');
    setIngredientQuantity(String(food.baseQuantity));
    setIngredientUnit(food.unit);
    setIngredientCalories(String(food.baseCalories));
    setIngredientProtein(String(food.protein));
    setIngredientCarbs(String(food.carbs));
    setIngredientFat(String(food.fat));
  }

  function handleIngredientQuantityChange(value: string) {
    setIngredientQuantity(value);

    if (!selectedIngredient || selectedIngredient.baseQuantity <= 0) {
      return;
    }

    updateIngredientFromRatio(toNumber(value) / selectedIngredient.baseQuantity);
  }

  function handleIngredientCaloriesChange(value: string) {
    setIngredientCalories(value);

    if (!selectedIngredient || selectedIngredient.baseCalories <= 0) {
      return;
    }

    const ratio = toNumber(value) / selectedIngredient.baseCalories;
    setIngredientQuantity(String(round(selectedIngredient.baseQuantity * ratio)));
    setIngredientProtein(String(round(selectedIngredient.protein * ratio)));
    setIngredientCarbs(String(round(selectedIngredient.carbs * ratio)));
    setIngredientFat(String(round(selectedIngredient.fat * ratio)));
  }

  function handleIngredientPreset(preset: ServingPreset) {
    setIngredientQuantity(String(preset.quantity));
    setIngredientUnit(preset.unit);

    if (
      typeof preset.calories === 'number' &&
      typeof preset.protein === 'number' &&
      typeof preset.carbs === 'number' &&
      typeof preset.fat === 'number'
    ) {
      setIngredientCalories(String(preset.calories));
      setIngredientProtein(String(preset.protein));
      setIngredientCarbs(String(preset.carbs));
      setIngredientFat(String(preset.fat));
      return;
    }

    if (selectedIngredient && selectedIngredient.baseQuantity > 0) {
      updateIngredientFromRatio(preset.quantity / selectedIngredient.baseQuantity);
    }
  }

  function resetIngredientForm() {
    setManualIngredientOpen(false);
    setSelectedIngredient(null);
    setIngredientSearch('');
    setIngredientQuantity('');
    setIngredientUnit('');
    setIngredientCalories('');
    setIngredientProtein('');
    setIngredientCarbs('');
    setIngredientFat('');
    setEditingIngredientIndex(null);
  }

  function clearLoggedMeal() {
    const nextLabel = getMealLabelState();
    setMealName('');
    setMealNameTouched(false);
    setSavedMealId(null);
    setMealIngredients([]);
    resetIngredientForm();
    setMealLabel(nextLabel.selected);
    setCustomMealLabel(nextLabel.custom);
    resetAiAutofill();
    setActiveMode('find');
  }

  function handleAddIngredient() {
    const activeIngredient = selectedIngredient;

    if (!activeIngredient || !hasValidIngredient) {
      Alert.alert('Check ingredient', 'Select an ingredient and fix the highlighted fields.');
      return;
    }

    const nextIngredient: MealIngredient = {
      foodId: getFoodKey(activeIngredient),
      name: activeIngredient.name,
      quantity: round(toNumber(ingredientQuantity)),
      unit: ingredientUnit.trim(),
      calories: Math.round(toNumber(ingredientCalories)),
      protein: round(toNumber(ingredientProtein)),
      carbs: round(toNumber(ingredientCarbs)),
      fat: round(toNumber(ingredientFat)),
      baseQuantity: activeIngredient.baseQuantity,
      baseCalories: activeIngredient.baseCalories,
      baseProtein: activeIngredient.protein,
      baseCarbs: activeIngredient.carbs,
      baseFat: activeIngredient.fat,
    };

    commitIngredient(nextIngredient);
  }

  function commitIngredient(nextIngredient: MealIngredient) {
    Keyboard.dismiss();
    setMealIngredients((current) => {
      if (editingIngredientIndex === null) {
        return [...current, nextIngredient];
      }

      return current.map((ingredient, index) =>
        index === editingIngredientIndex ? nextIngredient : ingredient,
      );
    });
    resetIngredientForm();
  }

  function handleEditIngredient(ingredient: MealIngredient, index: number) {
    if (ingredient.foodId.startsWith('custom:manual-')) {
      setEditingIngredientIndex(index);
      setManualIngredientOpen(true);
      return;
    }
    const ingredientFood: FoodDefinition = {
      id: ingredient.foodId,
      name: ingredient.name,
      category: 'Meals',
      baseQuantity: ingredient.baseQuantity ?? ingredient.quantity,
      unit: ingredient.unit,
      calories: ingredient.baseCalories ?? ingredient.calories,
      baseCalories: ingredient.baseCalories ?? ingredient.calories,
      protein: ingredient.baseProtein ?? ingredient.protein,
      carbs: ingredient.baseCarbs ?? ingredient.carbs,
      fat: ingredient.baseFat ?? ingredient.fat,
      keywords: [ingredient.name],
      source: 'custom',
    };

    setSelectedIngredient(ingredientFood);
    setIngredientQuantity(String(ingredient.quantity));
    setIngredientUnit(ingredient.unit);
    setIngredientCalories(String(ingredient.calories));
    setIngredientProtein(String(ingredient.protein));
    setIngredientCarbs(String(ingredient.carbs));
    setIngredientFat(String(ingredient.fat));
    setEditingIngredientIndex(index);
  }

  function handleRemoveIngredient(index: number) {
    setMealIngredients((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  function showNotEnoughTokensAlert() {
    Alert.alert('Not enough tokens', 'Add tokens to continue', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Get tokens',
        onPress: () => {
          openTokensPanel();
        },
      },
    ]);
  }

  async function handleSaveMealTemplate() {
    if (!hasValidMeal) {
      Alert.alert('Check meal', 'Enter a valid meal name and add at least one ingredient.');
      return null;
    }

    if (!canSpendTokens(1)) {
      showNotEnoughTokensAlert();
      return null;
    }

    const nextMeal = await addMealTemplate({
      name: mealName.trim(),
      ingredients: mealIngredients,
      calories: Math.round(mealTotals.calories),
      protein: round(mealTotals.protein),
      carbs: round(mealTotals.carbs),
      fat: round(mealTotals.fat),
    });
    setSavedMealId(nextMeal.supabaseId ?? nextMeal.id);
    setMealName(nextMeal.name);
    if (!(await spendTokens(1, 'add_meal'))) {
      showToast({ title: t('settings.walletUnavailable'), type: 'warning' });
      return;
    }
    showMealSavedDialog({ meal: nextMeal, totals: mealTotals });
    return nextMeal;
  }

  function showMealSavedDialog({
    meal,
    totals,
  }: {
    meal: MealTemplate;
    totals: { calories: number; protein: number; carbs: number; fat: number };
  }) {
    const mealNameForLog = meal.name.trim();

    showDialog({
      dismissOnBackdropPress: false,
      helperText: 'You can keep it in your reusable foods, or add it to today now.',
      message: 'Your meal was saved successfully.',
      title: 'Meal saved',
      variant: 'success',
      actions: [
        {
          label: 'Add to today',
          onPress: async () => {
            await addFood({
              name: mealNameForLog,
              foodKey: `meal:${(meal.supabaseId ?? meal.id ?? mealNameForLog).toLowerCase()}`,
              source: 'meal',
              calories: Math.round(totals.calories),
              quantity: '1 meal',
              quantityValue: 1,
              unit: 'meal',
              protein: round(totals.protein),
              carbs: round(totals.carbs),
              fat: round(totals.fat),
              baseQuantity: 1,
              baseCalories: Math.round(totals.calories),
              baseProtein: round(totals.protein),
              baseCarbs: round(totals.carbs),
              baseFat: round(totals.fat),
              mealLabel: effectiveMealLabel,
            });
            clearLoggedMeal();
            showToast({
              title: 'Added to today',
              message: `${mealNameForLog} was added to your daily log.`,
              type: 'success',
            });
          },
          variant: 'primary',
        },
        {
          label: 'Done',
          variant: 'secondary',
        },
      ],
    });
  }

  async function handleSaveEditableMealDraft() {
    const draft = editableMealDraft;

    if (!draft || draft.ingredients.length === 0) {
      Alert.alert('Check meal', 'Add at least one ingredient before saving.');
      return;
    }

    if (!canSpendTokens(1)) {
      showNotEnoughTokensAlert();
      return;
    }

    const nextIngredients: MealIngredient[] = draft.ingredients.map((ingredient) => ({
      foodId: ingredient.id,
      name: ingredient.name,
      quantity: round(ingredient.quantity),
      unit: ingredient.unit,
      calories: Math.round(ingredient.calories),
      protein: round(ingredient.protein),
      carbs: round(ingredient.carbs),
      fat: round(ingredient.fat),
      baseQuantity: round(ingredient.quantity),
      baseCalories: Math.round(ingredient.calories),
      baseProtein: round(ingredient.protein),
      baseCarbs: round(ingredient.carbs),
      baseFat: round(ingredient.fat),
    }));
    const nextTotals = calculateEditableMealTotals(draft.ingredients);
    const nextMealName = draft.title.trim() || 'AI estimated meal';

    setIsSaving(true);

    try {
      const nextMeal = await addMealTemplate({
        name: nextMealName,
        ingredients: nextIngredients,
        calories: Math.round(nextTotals.calories),
        protein: round(nextTotals.protein),
        carbs: round(nextTotals.carbs),
        fat: round(nextTotals.fat),
      });
      setSavedMealId(nextMeal.supabaseId ?? nextMeal.id);
      setMealName(nextMeal.name);
      setMealIngredients(nextIngredients);
      if (!(await spendTokens(1, 'add_meal'))) {
        showToast({ title: t('settings.walletUnavailable'), type: 'warning' });
        return;
      }
      showMealSavedDialog({ meal: nextMeal, totals: nextTotals });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAddMealToToday() {
    if (isSaving) return;
    if (!hasValidMeal) {
      Alert.alert('Check meal', 'Enter a valid meal name and add at least one ingredient.');
      return;
    }

    if (!canSpendTokens(1)) {
      showNotEnoughTokensAlert();
      return;
    }

    setIsSaving(true);
    try {
      await addFood({
        name: mealName.trim(),
        foodKey: `meal:${mealName.trim().toLowerCase()}`,
        source: 'meal',
        calories: Math.round(mealTotals.calories),
        quantity: '1 meal',
        quantityValue: 1,
        unit: 'meal',
        protein: round(mealTotals.protein),
        carbs: round(mealTotals.carbs),
        fat: round(mealTotals.fat),
        baseQuantity: 1,
        baseCalories: Math.round(mealTotals.calories),
        baseProtein: round(mealTotals.protein),
        baseCarbs: round(mealTotals.carbs),
        baseFat: round(mealTotals.fat),
        mealLabel: effectiveMealLabel,
      });
      // The entry is already logged even if the wallet update needs attention.
      clearLoggedMeal();
      if (!(await spendTokens(1, 'add_meal'))) {
        showToast({ title: t('settings.walletUnavailable'), type: 'warning' });
        return;
      }
      router.push('/');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveCustomFood() {
    if (!hasValidCustomFood) {
      Alert.alert('Check custom food', 'Fix the highlighted fields before saving.');
      return;
    }

    const nextTemplate = await addFoodTemplate({
      barcode: manualBarcode ?? undefined,
      name,
      category: manualBarcode ? 'Scanned food' : undefined,
      baseQuantity: round(toNumber(quantity)),
      unit: unit.trim(),
      baseCalories: Math.round(toNumber(calories)),
      protein: round(toNumber(protein)),
      carbs: round(toNumber(carbs)),
      fat: round(toNumber(fat)),
      sugar: toOptionalFormNumber(sugar),
      salt: toOptionalFormNumber(salt),
      saturatedFat: toOptionalFormNumber(saturatedFat),
      keywords: manualBarcode ? [name.trim(), manualBarcode] : undefined,
      source: manualBarcode ? 'barcode' : 'custom',
    });
    const nextFood = templateToFoodDefinition(nextTemplate);

    if (manualBarcode) {
      await saveScannedFoodToSupabase(manualBarcode, nextFood);
    }

    setSelectedFood(nextFood);
    setManualMode(false);
    setManualBarcode(null);
    setManualReviewSource(null);
    Alert.alert('Food saved', `${name.trim()} will appear in search results.`);
  }

  async function handleSave() {
    if (!hasValidFood || isSaving) {
      Alert.alert('Check food details', 'Fix the highlighted fields before saving.');
      return;
    }

    setIsSaving(true);

    try {
      const baseQuantity = round(toNumber(quantity));
      const baseCalories = Math.round(toNumber(calories));
      const baseProtein = round(toNumber(protein));
      const baseCarbs = round(toNumber(carbs));
      const baseFat = round(toNumber(fat));
      const optionalSugar = toOptionalFormNumber(sugar);
      const optionalSalt = toOptionalFormNumber(salt);
      const optionalSaturatedFat = toOptionalFormNumber(saturatedFat);
      // An edited scan is hydrated as a custom food. Keep its original origin and key.
      const editedScan = editingEntry?.source === 'barcode' || editingEntry?.source === 'meal_photo';
      const input = {
        name,
        foodKey: editedScan ? editingEntry.foodKey : selectedFood ? getFoodKey(selectedFood) : manualBarcode ? `barcode:${manualBarcode}` : undefined,
        source: editedScan ? editingEntry.source : selectedFood?.source ?? (manualBarcode ? 'barcode' : manualMode ? 'manual' : undefined),
        calories: baseCalories,
        quantity: `${baseQuantity} ${unit.trim()}`,
        quantityValue: baseQuantity,
        unit: unit.trim(),
        protein: baseProtein,
        carbs: baseCarbs,
        fat: baseFat,
        baseQuantity: selectedFood?.baseQuantity ?? (manualMode ? baseQuantity : undefined),
        baseCalories: selectedFood?.baseCalories ?? (manualMode ? baseCalories : undefined),
        baseProtein: selectedFood?.protein ?? (manualMode ? baseProtein : undefined),
        baseCarbs: selectedFood?.carbs ?? (manualMode ? baseCarbs : undefined),
        baseFat: selectedFood?.fat ?? (manualMode ? baseFat : undefined),
        sugar: optionalSugar,
        salt: optionalSalt,
        saturatedFat: optionalSaturatedFat,
        mealLabel: effectiveMealLabel,
      };

      if (editingEntry) {
        await updateFood(editingEntry.id, input);
        resetTransientAddState();
      } else {
        await addFood(input);
        if (manualBarcode) {
          const scannedFood: FoodDefinition = {
            id: manualBarcode,
            barcode: manualBarcode,
            name: name.trim(),
            category: 'Scanned food',
            baseQuantity,
            unit: unit.trim(),
            calories: baseCalories,
            baseCalories,
            protein: baseProtein,
            carbs: baseCarbs,
            fat: baseFat,
            sugar: optionalSugar,
            salt: optionalSalt,
            saturatedFat: optionalSaturatedFat,
            keywords: [name.trim(), manualBarcode],
            source: 'barcode',
          };

          await saveScannedFoodToSupabase(manualBarcode, scannedFood);
        }
        resetForm();
      }

      router.replace('/');
    } finally {
      setIsSaving(false);
    }
  }

  function renderFoodResult({ item: food }: { item: FoodDefinition }) {
    const foodKey = getFoodKey(food);
    const isPinned = pinnedFoodKeys.includes(foodKey);

    return (
      <View style={[styles.foodResult, surfaceStyle]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => openFoodDetails(food)}
          style={({ pressed }) => [styles.foodResultMain, pressed && styles.foodResultPressed]}>
          <View style={styles.foodResultHeader}>
            <FoodThumbnail name={food.name} source={food.source} category={food.category} size={32} />
          <Text style={[styles.foodResultName, textStyle]}>{food.name}</Text>
            <Text style={[styles.foodResultCalories, { color: theme.success }]}>{food.baseCalories} cal</Text>
          </View>
          <Text style={[styles.foodResultMeta, mutedTextStyle]}>
            {food.category} · per {food.baseQuantity}
            {food.unit}
          </Text>
          <Text style={[styles.foodResultMeta, mutedTextStyle]}>
            P {food.protein}g / C {food.carbs}g / F {food.fat}g
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => togglePinnedFood(foodKey)}
          style={({ pressed }) => [
            styles.pinButton,
            { backgroundColor: theme.chipBackground, borderLeftColor: theme.cardBorder },
            isPinned && styles.pinButtonActive,
            pressed && styles.pinButtonPressed,
          ]}>
          <Text style={[styles.pinButtonText, { color: isPinned ? theme.primary : theme.mutedText }]}>
            {isPinned ? 'Pinned' : 'Pin'}
          </Text>
        </Pressable>
      </View>
    );
  }

  function renderPremiumFoodResult({ item: food }: { item: FoodDefinition }) {
    const foodKey = getFoodKey(food);
    const isPinned = pinnedFoodKeys.includes(foodKey);

    return (
      <FoodBrowseCard
        food={food}
        isFavorite={isPinned}
        onPress={openFoodDetails}
        onToggleFavorite={() => togglePinnedFood(foodKey)}
      />
    );
  }

  function renderDropdownFoodResult(food: FoodDefinition) {
    const foodKey = getFoodKey(food);
    const isPinned = pinnedFoodKeys.includes(foodKey);

    return (
      <Pressable
        accessibilityRole="button"
        key={foodKey}
        onPress={() => openFoodDetails(food)}
        style={({ pressed }) => [
          styles.dropdownResultRow,
          pressed && styles.foodResultPressed,
        ]}>
        <FoodThumbnail name={food.name} source={food.source} category={food.category} size={40} />
        <View style={styles.dropdownFoodMain}>
          <Text numberOfLines={1} style={[styles.dropdownFoodName, textStyle]}>
            {food.name}
          </Text>
          <Text numberOfLines={1} style={[styles.dropdownFoodMeta, mutedTextStyle]}>
            {food.category} · per {food.baseQuantity}
            {food.unit}
          </Text>
        </View>
        <View style={styles.dropdownFoodTrailing}>
          <Text style={[styles.dropdownFoodCalories, { color: theme.success }]}>
            {food.baseCalories}
          </Text>
          <Text style={[styles.dropdownFoodCalLabel, mutedTextStyle]}>cal</Text>
        </View>
        <Pressable
          accessibilityLabel={t(isPinned ? 'food.unstar' : 'food.star')}
          accessibilityRole="button"
          hitSlop={8}
          onPress={(event) => {
            event.stopPropagation();
            togglePinnedFood(foodKey);
          }}
          style={({ pressed }) => [
            styles.dropdownPinButton,
            { backgroundColor: isPinned ? theme.actionFill : theme.chipBackground },
            pressed && styles.pinButtonPressed,
          ]}>
          <Ionicons name={isPinned ? appIcons.saved : appIcons.saveFavorite} color={isPinned ? '#FFFFFF' : theme.mutedText} size={20} />
        </Pressable>
      </Pressable>
    );
  }

  function renderIngredientSearchResult(food: FoodDefinition) {
    return (
      <Pressable
        key={getFoodKey(food)}
        accessibilityRole="button"
        onPress={() => openIngredientDetails(food)}
        style={({ pressed }) => [styles.recipeLine, { borderColor: theme.cardBorder }, pressed && styles.buttonPressed]}>
        <FoodThumbnail name={food.name} source={food.source} category={food.category} size={36} />
        <View style={styles.flexField}>
          <Text style={[styles.recipeItemName, textStyle]}>{food.name}</Text>
          <Text style={[styles.recipeMeta, mutedTextStyle]}>{food.baseQuantity} {food.unit} · {food.baseCalories} kcal</Text>
        </View>
        <Ionicons name={appIcons.chevronForward} color={theme.primary} size={18} />
      </Pressable>
    );
  }

  function renderAiAutofillScreen(kind: 'meal' | 'food') {
    const isMeal = kind === 'meal';
    const result = isMeal ? aiMealResult : aiFoodResult;
    const hasEnoughTokens = canSpendTokens(AI_AUTOFILL_TOKEN_COST);
    const canGenerate = aiDescription.trim().length >= 5 && hasEnoughTokens && !isGeneratingAiAutofill;
    const placeholder = isMeal
      ? 'Example: chicken breast with rice, olive oil, and salad'
      : 'Example: homemade turkey sandwich with whole wheat bread';
    const providerLabel = getAiProviderLabel(result);
    const foodNameMatch = aiFoodResult?.name.match(/^(.+?)\s*\((.+)\)\s*$/);
    const foodPrimaryName = foodNameMatch?.[1]?.trim() || aiFoodResult?.name;
    const foodSecondaryName = foodNameMatch?.[2]?.trim();
    const foodProviderName =
      aiFoodResult?.provider === 'gemini'
        ? 'Gemini'
        : aiFoodResult?.provider === 'openrouter'
          ? 'OpenRouter'
          : aiFoodResult?.provider === 'groq'
            ? 'Groq'
            : aiFoodResult?.provider === 'demo'
              ? 'Demo'
              : null;
    const confidenceLabel = aiFoodResult
      ? `${aiFoodResult.confidence.charAt(0).toUpperCase()}${aiFoodResult.confidence.slice(1)} confidence`
      : null;
    const voiceDurationMs = mealVoiceRecorderState.durationMillis ?? 0;
    const voiceLevel = normalizeVoiceMetering(mealVoiceRecorderState.metering);
    const voiceLevelBars = getVoiceLevelBars(voiceLevel, voiceDurationMs);

    if (isMeal) {
      return (
        <KeyboardAvoidingView
          behavior={Platform.select({ ios: 'padding', android: undefined })}
          style={styles.keyboardView}>
          <Screen scroll={false} tint={theme.warning}>
            <View style={styles.scanProductScreen}>
              <View style={styles.scanFixedHeader}>
                <View style={styles.scanHeaderTopRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setActiveMode('find')}
                    style={({ pressed }) => [styles.scanBackButton, pressed && styles.buttonPressed]}>
                    <Ionicons name={appIcons.chevronBack} size={16} color={theme.primary} />
                    <Text style={[styles.scanBackText, { color: theme.primary }]}>{t('common.back')}</Text>
                  </Pressable>
                  <TokenPill />
                </View>
                <View style={styles.scanHeaderTextBlock}>
                  <Text style={[styles.scanHeaderTitle, { color: theme.text }]}>{t('add.buildMeal')}</Text>
                  <Text style={[styles.scanHeaderSubtitle, { color: theme.mutedText }]}>
                    Describe your meal and review the ingredients before saving.
                  </Text>
                </View>
              </View>

              <ScrollView
                contentContainerStyle={[styles.buildMealAiScrollContent, styles.buildMealAiScrollContentCompact]}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                <View style={[styles.buildMealCompactBadge, { backgroundColor: theme.primarySoft }]}>
                  <Ionicons name={appIcons.ai} size={14} color={theme.primary} />
                  <Text style={[styles.buildMealCompactBadgeText, { color: theme.primary }]}>
                    AI meal builder
                  </Text>
                </View>

                <View style={[styles.mealComposerPanel, { backgroundColor: theme.card, shadowColor: theme.shadow }]}>
                  <Text style={[styles.mealComposerLabel, { color: theme.text }]}>What did you eat?</Text>
                  <TextInput
                    multiline
                    onChangeText={setAiDescription}
                    placeholder={placeholder}
                    placeholderTextColor={theme.mutedText}
                    style={[styles.mealComposerInput, { color: theme.text }]}
                    value={aiDescription}
                  />
                  <View style={styles.mealComposerFooter}>
                    <View style={styles.mealComposerMeta}>
                      <View style={[styles.mealComposerPill, { backgroundColor: theme.primary + '10' }]}>
                        <Ionicons name={appIcons.ai} size={15} color={theme.primary} />
                        <Text style={[styles.mealComposerPillText, { color: theme.mutedText }]}>
                          Editable before saving
                        </Text>
                      </View>
                      <Text style={[styles.mealComposerCount, { color: theme.mutedText }]}>
                        {aiDescription.length}/500
                      </Text>
                    </View>
                    <Pressable
                      accessibilityHint="Records your meal description"
                      accessibilityLabel="Describe meal by voice"
                      accessibilityRole="button"
                      disabled={voiceInputState === 'requestingPermission' || voiceInputState === 'transcribing'}
                      onPress={() => void handleStartVoiceRecording()}
                      style={({ pressed }) => [
                        styles.mealVoiceIconButton,
                        {
                          backgroundColor:
                            voiceInputState === 'transcribing' || voiceInputState === 'requestingPermission'
                              ? theme.chipBackground
                              : theme.primarySoft,
                        },
                        pressed && voiceInputState === 'idle' ? styles.buttonPressed : null,
                      ]}>
                      {voiceInputState === 'transcribing' || voiceInputState === 'requestingPermission' ? (
                        <ActivityIndicator color={theme.primary} size="small" />
                      ) : (
                        <Ionicons name={appIcons.voice} size={20} color={theme.primary} />
                      )}
                    </Pressable>
                  </View>
                  {voiceInputState === 'transcribing' || voiceInputState === 'requestingPermission' ? (
                    <Text
                      accessibilityLiveRegion="polite"
                      style={[styles.mealVoiceInlineStatus, { color: theme.primary }]}>
                      {voiceInputState === 'transcribing' ? t('mealVoice.transcribing') : 'Preparing microphone...'}
                    </Text>
                  ) : null}
                  {voiceInputState === 'recording' ? (
                    <View style={[styles.mealVoiceRecordingBar, { backgroundColor: theme.dangerSoft }]}>
                      <View style={styles.mealVoiceRecordingTopRow}>
                        <View style={styles.mealVoiceRecordingInfo} accessibilityLiveRegion="polite">
                          <View style={[styles.mealVoiceRecordingDot, { backgroundColor: theme.danger }]} />
                          <Text style={[styles.mealVoiceRecordingText, { color: theme.danger }]}>
                            Recording {formatVoiceDuration(voiceDurationMs)}
                          </Text>
                        </View>
                        <View
                          accessibilityElementsHidden
                          importantForAccessibility="no"
                          style={styles.mealVoiceLevelMeter}>
                          {voiceLevelBars.map((height, index) => (
                            <View
                              key={`voice-level-${index}`}
                              style={[
                                styles.mealVoiceLevelBar,
                                {
                                  backgroundColor: theme.danger,
                                  height,
                                  opacity: 0.38 + Math.min(0.5, voiceLevel),
                                },
                              ]}
                            />
                          ))}
                        </View>
                      </View>
                      <View style={styles.mealVoiceRecordingActions}>
                        <Pressable
                          accessibilityLabel="Cancel voice recording"
                          accessibilityRole="button"
                          onPress={() => void handleCancelVoiceRecording()}
                          style={({ pressed }) => [
                            styles.mealVoiceActionButton,
                            { backgroundColor: 'transparent' },
                            pressed && styles.buttonPressed,
                          ]}>
                          <Text style={[styles.mealVoiceActionText, { color: theme.mutedText }]}>
                            {t('mealVoice.cancel')}
                          </Text>
                        </Pressable>
                        <Pressable
                          accessibilityLabel="Stop voice recording"
                          accessibilityRole="button"
                          onPress={() => void handleStopVoiceRecording()}
                          style={({ pressed }) => [
                            styles.mealVoiceStopButton,
                            { backgroundColor: theme.danger },
                            pressed && styles.buttonPressed,
                          ]}>
                          <Text style={styles.mealVoiceStopText}>Stop</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}
                </View>

                <View style={styles.buildMealHelperChips}>
                  {['+ portions', '+ sauces', '+ drinks', '+ cooking method'].map((label) => (
                      <View key={label} style={[styles.buildMealHelperChip, { backgroundColor: theme.chipBackground }]}>
                        <Text style={[styles.buildMealHelperChipText, { color: theme.mutedText }]}>{label}</Text>
                      </View>
                  ))}
                </View>

                {!hasEnoughTokens ? (
                  <View style={[styles.buildMealTokenNotice, { backgroundColor: theme.warning + '12' }]}>
                    <Text style={[styles.buildMealTokenText, { color: theme.warning }]}>{t('ai.notEnoughTokens')}</Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => router.push({ pathname: '/settings', params: { panel: 'tokens' } })}
                      style={({ pressed }) => [
                        styles.buildMealTokenButton,
                        { backgroundColor: theme.actionFill },
                        pressed && styles.buttonPressed,
                      ]}>
                      <Text style={styles.buildMealTokenButtonText}>{t('settings.tokens')}</Text>
                    </Pressable>
                  </View>
                ) : null}

                <View style={styles.buildMealActions}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={!canGenerate}
                    onPress={handleGenerateAiMeal}
                    style={({ pressed }) => [
                      styles.buildMealGenerateButton,
                      { backgroundColor: canGenerate ? theme.actionFill : theme.chipBackground, shadowColor: theme.primary },
                      pressed && canGenerate ? styles.buttonPressed : null,
                    ]}>
                    <Ionicons name={appIcons.ai} size={18} color={canGenerate ? '#FFFFFF' : theme.mutedText} />
                    <Text style={[styles.buildMealGenerateText, { color: canGenerate ? '#FFFFFF' : theme.mutedText }]}>
                      {isGeneratingAiAutofill
                        ? t('ai.creatingEstimate')
                        : aiDescription.trim().length < 5
                          ? 'Describe your meal first'
                          : t('ai.generateIngredients')}
                    </Text>
                  </Pressable>
                  <View style={styles.buildMealOrRow}>
                    <View style={[styles.buildMealOrLine, { backgroundColor: theme.cardBorder }]} />
                    <Text style={[styles.buildMealOrText, { color: theme.mutedText }]}>or</Text>
                    <View style={[styles.buildMealOrLine, { backgroundColor: theme.cardBorder }]} />
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    onPress={openMealBuilderManually}
                    style={({ pressed }) => [
                      styles.buildMealManualButton,
                      { backgroundColor: theme.card, borderColor: theme.cardBorder },
                      pressed && styles.buttonPressed,
                    ]}>
                    <Ionicons name={appIcons.edit} size={18} color={theme.primary} />
                    <Text style={[styles.buildMealManualText, { color: theme.primary }]}>{t('ai.buildManually')}</Text>
                  </Pressable>
                </View>

                <View style={styles.buildMealExamples}>
                  <Text style={[styles.buildMealExamplesTitle, { color: theme.text }]}>Try describing</Text>
                  {[
                    '2 eggs, toast, and coffee',
                    'Chicken bowl with rice and avocado',
                    'Greek yogurt with banana and honey',
                  ].map((example) => (
                    <View key={example} style={styles.buildMealExampleRow}>
                      <View style={[styles.buildMealExampleDot, { backgroundColor: theme.actionFill }]} />
                      <Text style={[styles.buildMealExampleText, { color: theme.mutedText }]}>{example}</Text>
                    </View>
                  ))}
                </View>

              </ScrollView>
            </View>
          </Screen>
        </KeyboardAvoidingView>
      );
    }

    return (
      <KeyboardAvoidingView
        behavior={Platform.select({ ios: 'padding', android: undefined })}
        style={styles.keyboardView}>
        <Screen scroll={false} tint={theme.purple}>
          <View style={styles.scanProductScreen}>
            <View style={styles.scanFixedHeader}>
              <View style={styles.scanHeaderTopRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setActiveMode('find')}
                  style={({ pressed }) => [styles.scanBackButton, pressed && styles.buttonPressed]}>
                  <Ionicons name={appIcons.chevronBack} size={16} color={theme.primary} />
                  <Text style={[styles.scanBackText, { color: theme.primary }]}>{t('common.back')}</Text>
                </Pressable>
                <TokenPill />
              </View>
              <View style={styles.scanHeaderTextBlock}>
                <Text style={[styles.scanHeaderTitle, { color: theme.text }]}>{t('add.addCustom')}</Text>
                <Text style={[styles.scanHeaderSubtitle, { color: theme.mutedText }]}>
                  Create a reusable food and save it locally.
                </Text>
              </View>
            </View>
            <ScrollView
              contentContainerStyle={styles.buildMealAiScrollContent}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              <View style={styles.buildMealIntroRow}>
                <View style={[styles.buildMealIntroIcon, { backgroundColor: theme.primary + '18' }]}>
                  <Ionicons name={appIcons.ai} size={16} color={theme.primary} />
                </View>
                <View style={styles.buildMealIntroCopy}>
                  <Text style={[styles.buildMealIntroTitle, { color: theme.text }]}>AI food builder</Text>
                  <Text style={[styles.buildMealIntroSubtitle, { color: theme.mutedText }]}>
                    Tell us what you ate and we will draft nutrition values you can review before saving.
                  </Text>
                </View>
              </View>

              <View style={[styles.mealComposerPanel, { backgroundColor: theme.card, shadowColor: theme.shadow }]}>
                <Text style={[styles.mealComposerLabel, { color: theme.text }]}>What did you eat?</Text>
                <TextInput
                  ref={aiDescriptionInputRef}
                  multiline
                  onChangeText={setAiDescription}
                  placeholder={placeholder}
                  placeholderTextColor={theme.mutedText}
                  style={[styles.mealComposerInput, aiFoodResult && styles.mealComposerInputCompact, { color: theme.text }]}
                  textAlignVertical="top"
                  value={aiDescription}
                />
                <View style={styles.mealComposerFooter}>
                  <View style={[styles.mealComposerPill, { backgroundColor: theme.primary + '10' }]}>
                    <Ionicons name={appIcons.confirmed} size={15} color={theme.primary} />
                    <Text style={[styles.mealComposerPillText, { color: theme.mutedText }]}>
                      Editable before saving
                    </Text>
                  </View>
                  <Text style={[styles.mealComposerCount, { color: theme.mutedText }]}>{aiDescription.length}/500</Text>
                </View>
              </View>

              <Text style={[styles.customAiComposerHint, { color: theme.mutedText }]}>Include portions for better results.</Text>

              {!hasEnoughTokens ? (
                <View style={[styles.buildMealTokenNotice, { backgroundColor: theme.warning + '12' }]}>
                  <Text style={[styles.buildMealTokenText, { color: theme.warning }]}>{t('ai.notEnoughTokens')}</Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/settings', params: { panel: 'tokens' } })}
                    style={({ pressed }) => [
                      styles.buildMealTokenButton,
                      { backgroundColor: theme.actionFill },
                      pressed && styles.buttonPressed,
                    ]}>
                    <Text style={styles.buildMealTokenButtonText}>{t('settings.tokens')}</Text>
                  </Pressable>
                </View>
              ) : null}

              <View style={styles.buildMealActions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={!canGenerate}
                  onPress={handleGenerateAiFood}
                  style={({ pressed }) => [
                    styles.buildMealGenerateButton,
                    {
                      backgroundColor: canGenerate ? theme.actionFill : theme.chipBackground,
                      shadowColor: theme.primary,
                    },
                    pressed && canGenerate ? styles.buttonPressed : null,
                  ]}>
                  <Ionicons name={appIcons.ai} size={18} color={canGenerate ? '#FFFFFF' : theme.mutedText} />
                  <Text style={[styles.buildMealGenerateText, { color: canGenerate ? '#FFFFFF' : theme.mutedText }]}>
                    {isGeneratingAiAutofill
                      ? t('ai.creatingEstimate')
                      : aiDescription.trim().length < 5
                        ? 'Describe your food first'
                        : t('ai.generateFood')}
                  </Text>
                </Pressable>

                <View style={styles.buildMealOrRow}>
                  <View style={[styles.buildMealOrLine, { backgroundColor: theme.cardBorder }]} />
                  <Text style={[styles.buildMealOrText, { color: theme.mutedText }]}>or</Text>
                  <View style={[styles.buildMealOrLine, { backgroundColor: theme.cardBorder }]} />
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={openCustomFoodManually}
                  style={({ pressed }) => [
                    styles.buildMealManualButton,
                    { backgroundColor: theme.card, borderColor: theme.cardBorder },
                    pressed && styles.buttonPressed,
                  ]}>
                  <Ionicons name={appIcons.edit} size={18} color={theme.primary} />
                  <Text style={[styles.buildMealManualText, { color: theme.primary }]}>{t('ai.addManually')}</Text>
                </Pressable>
              </View>

              {!aiFoodResult ? (
                <View style={styles.buildMealExamples}>
                  <Text style={[styles.buildMealExamplesTitle, { color: theme.text }]}>Try examples</Text>
                  {['Greek yogurt with banana', 'Chicken sandwich with salad', 'Rice bowl with tuna'].map((example) => (
                    <View key={example} style={styles.buildMealExampleRow}>
                      <View style={[styles.buildMealExampleDot, { backgroundColor: theme.actionFill }]} />
                      <Text style={[styles.buildMealExampleText, { color: theme.mutedText }]}>{example}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {aiFoodResult ? (
                <View style={[styles.aiFoodResultPanel, { backgroundColor: theme.card, shadowColor: theme.shadow }]}>
                  <View style={styles.aiFoodResultBadgeRow}>
                    <View style={[styles.aiFoodResultBadge, { backgroundColor: theme.primary + '12' }]}>
                      <Ionicons name={appIcons.ai} size={13} color={theme.primary} />
                      <Text style={[styles.aiFoodResultBadgeText, { color: theme.primary }]}>AI estimate</Text>
                    </View>
                    {foodProviderName ? (
                      <View style={[styles.aiFoodProviderPill, { backgroundColor: theme.chipBackground }]}>
                        <Text style={[styles.aiFoodProviderText, { color: aiFoodResult.isDemo ? theme.warning : theme.primary }]}>
                          {foodProviderName}
                        </Text>
                      </View>
                    ) : providerLabel ? (
                      <View style={[styles.aiFoodProviderPill, { backgroundColor: theme.chipBackground }]}>
                        <Text style={[styles.aiFoodProviderText, { color: theme.primary }]}>{providerLabel}</Text>
                      </View>
                    ) : null}
                    {confidenceLabel ? (
                      <View style={[styles.aiFoodConfidencePill, { backgroundColor: theme.chipBackground }]}>
                        <Text style={[styles.aiFoodConfidenceText, { color: theme.mutedText }]}>{confidenceLabel}</Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.aiFoodResultMain}>
                    <View style={styles.aiFoodNameBlock}>
                      <Text style={[styles.aiFoodResultName, { color: theme.text }]}>{foodPrimaryName}</Text>
                      {foodSecondaryName ? (
                        <Text style={[styles.aiFoodResultAltName, { color: theme.mutedText }]}>{foodSecondaryName}</Text>
                      ) : null}
                      <Text style={[styles.aiFoodServingText, { color: theme.mutedText }]}>Per {aiFoodResult.servingSize}</Text>
                    </View>
                    <View style={[styles.aiFoodCaloriesBadge, { backgroundColor: theme.primary + '12' }]}>
                      <Text style={[styles.aiFoodCaloriesValue, { color: theme.primary }]}>{aiFoodResult.calories}</Text>
                      <Text style={[styles.aiFoodCaloriesLabel, { color: theme.primary }]}>cal</Text>
                    </View>
                  </View>

                  <View style={styles.aiFoodMacroRow}>
                    {[
                      { label: 'P', value: `${aiFoodResult.protein}g` },
                      { label: 'C', value: `${aiFoodResult.carbs}g` },
                      { label: 'F', value: `${aiFoodResult.fat}g` },
                    ].map((macro) => (
                      <View key={macro.label} style={[styles.aiFoodMacroPill, { backgroundColor: theme.chipBackground }]}>
                        <Text style={[styles.aiFoodMacroLabel, { color: theme.mutedText }]}>{macro.label}</Text>
                        <Text style={[styles.aiFoodMacroValue, { color: theme.text }]}>{macro.value}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={[styles.aiFoodReviewNote, { backgroundColor: theme.primary + '0D' }]}>
                    <Ionicons name={appIcons.edit} size={15} color={theme.primary} />
                    <Text style={[styles.aiFoodReviewNoteText, { color: theme.mutedText }]}>
                      Review and adjust before saving.
                    </Text>
                  </View>

                  <View style={styles.aiFoodResultActions}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => applyAiFoodEstimate(aiFoodResult)}
                      style={({ pressed }) => [
                        styles.aiFoodUseButton,
                        { backgroundColor: theme.actionFill, shadowColor: theme.actionFill },
                        pressed && styles.buttonPressed,
                      ]}>
                      <Ionicons name={appIcons.confirmed} size={18} color="#FFFFFF" />
                      <Text style={styles.aiFoodUseButtonText}>Use this estimate</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleEditAiFoodDescription}
                      style={({ pressed }) => [
                        styles.aiFoodEditButton,
                        { backgroundColor: theme.card, borderColor: theme.cardBorder },
                        pressed && styles.buttonPressed,
                      ]}>
                      <Ionicons name={appIcons.pencil} size={17} color={theme.text} />
                      <Text style={[styles.aiFoodEditButtonText, { color: theme.text }]}>{t('meal.editDescription')}</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {aiFoodResult ? (
            <View style={[styles.card, surfaceStyle, styles.hiddenLegacyResult]}>
              <Text style={[styles.resultsTitle, textStyle]}>{t('ai.reviewBeforeSaving')}</Text>
              {providerLabel ? (
                <View style={[styles.aiProviderBadge, { backgroundColor: theme.chipBackground }]}>
                  <Text style={[styles.aiProviderBadgeText, { color: aiFoodResult.isDemo ? theme.warning : theme.primary }]}>
                    {providerLabel}
                  </Text>
                </View>
              ) : null}
              <Text style={[styles.foodResultMeta, mutedTextStyle]}>
                Review this editable estimate before saving. Confidence: {aiFoodResult.confidence}
              </Text>
              {isMeal && aiMealResult ? (
                <View style={styles.aiResultList}>
                  <Text style={[styles.foodResultName, textStyle]}>{aiMealResult.mealName}</Text>
                  {aiMealResult.ingredients.map((ingredient) => (
                    <View key={`${ingredient.name}-${ingredient.quantityValue}`} style={[styles.ingredientRow, softSurfaceStyle]}>
                      <FoodThumbnail name={ingredient.name} size={30} />
                      <View style={styles.flexField}>
                        <Text style={[styles.foodResultName, textStyle]}>
                          {ingredient.name} · {ingredient.quantityValue}
                          {ingredient.unit}
                        </Text>
                        <Text style={[styles.foodResultMeta, mutedTextStyle]}>
                          {ingredient.calories} cal · P {ingredient.protein}g / C {ingredient.carbs}g / F {ingredient.fat}g
                        </Text>
                      </View>
                    </View>
                  ))}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => applyAiMealEstimate(aiMealResult)}
                    style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}>
                    <Text style={styles.buttonText}>Use this estimate</Text>
                  </Pressable>
                </View>
              ) : aiFoodResult ? (
                <View style={styles.aiResultList}>
                  <Text style={[styles.foodResultName, textStyle]}>{aiFoodResult.name}</Text>
                  <Text style={[styles.foodResultMeta, mutedTextStyle]}>
                    {aiFoodResult.servingSize} · {aiFoodResult.calories} cal · P {aiFoodResult.protein}g / C {aiFoodResult.carbs}g / F {aiFoodResult.fat}g
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => applyAiFoodEstimate(aiFoodResult)}
                    style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}>
                    <Text style={styles.buttonText}>Use this estimate</Text>
                  </Pressable>
                </View>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={handleEditAiFoodDescription}
                style={({ pressed }) => [styles.secondaryButton, { backgroundColor: theme.primarySoft }, pressed && styles.buttonPressed]}>
                <Text style={[styles.secondaryButtonText, { color: theme.primary }]}>{t('meal.editDescription')}</Text>
              </Pressable>
            </View>
          ) : null}
            </ScrollView>
          </View>
        </Screen>
      </KeyboardAvoidingView>
    );
  }

  function handleEditAiMealDescription() {
    setActiveMode('mealAi');
    setTimeout(() => {
      aiDescriptionInputRef.current?.focus();
    }, 50);
  }

  function createIngredientEditDraft(ingredient: EditableMealIngredient): IngredientEditDraft {
    return {
      baseline: ingredient,
      fields: {
        name: ingredient.name,
        quantity: formatDraftNumber(ingredient.quantity),
        unit: ingredient.unit,
        calories: formatDraftNumber(ingredient.calories),
        protein: formatDraftNumber(ingredient.protein),
        carbs: formatDraftNumber(ingredient.carbs),
        fat: formatDraftNumber(ingredient.fat),
        sugar: formatDraftNumber(ingredient.sugar),
        salt: formatDraftNumber(ingredient.salt),
        saturatedFat: formatDraftNumber(ingredient.saturatedFat),
        fiber: formatDraftNumber(ingredient.fiber),
      },
      touched: {},
    };
  }

  function handleEditMealIngredient(ingredient: EditableMealIngredient) {
    setIngredientEditDraft(createIngredientEditDraft(ingredient));
  }

  function handleCancelMealIngredientEdit() {
    setIngredientEditDraft(null);
  }

  function scaleDraftNutritionField(
    baseline: EditableMealIngredient,
    field: EditableNutritionField,
    factor: number,
  ) {
    const baselineValue = baseline[field];

    if (baselineValue === null || baselineValue === undefined) {
      return '';
    }

    const nextValue = field === 'calories'
      ? Math.round(baselineValue * factor)
      : round(baselineValue * factor);

    return String(nextValue);
  }

  function handleMealIngredientEditField(field: keyof IngredientEditDraft['fields'], value: string) {
    setIngredientEditDraft((currentDraft) => {
      if (!currentDraft) {
        return currentDraft;
      }

      const nextFields = { ...currentDraft.fields, [field]: value };
      const nextTouched = { ...currentDraft.touched };

      if (field === 'quantity') {
        const nextQuantity = parseDraftNumber(value);
        const baselineQuantity = currentDraft.baseline.quantity;

        if (nextQuantity !== null && nextQuantity > 0 && baselineQuantity > 0) {
          const scaleFactor = nextQuantity / baselineQuantity;
          (['calories', 'protein', 'carbs', 'fat', 'sugar', 'salt', 'saturatedFat', 'fiber'] as EditableNutritionField[])
            .forEach((nutritionField) => {
              if (!nextTouched[nutritionField]) {
                nextFields[nutritionField] = scaleDraftNutritionField(
                  currentDraft.baseline,
                  nutritionField,
                  scaleFactor,
                );
              }
            });
        }
      } else if (
        field === 'calories' ||
        field === 'protein' ||
        field === 'carbs' ||
        field === 'fat' ||
        field === 'sugar' ||
        field === 'salt' ||
        field === 'saturatedFat' ||
        field === 'fiber'
      ) {
        nextTouched[field] = true;
      }

      return { ...currentDraft, fields: nextFields, touched: nextTouched };
    });
  }

  function getIngredientEditValidation(fields: IngredientEditDraft['fields']) {
    const name = fields.name.trim();
    const quantity = parseDraftNumber(fields.quantity);
    const calories = parseDraftNumber(fields.calories);
    const protein = parseDraftNumber(fields.protein);
    const carbs = parseDraftNumber(fields.carbs);
    const fat = parseDraftNumber(fields.fat);
    const optionalFields = [fields.sugar, fields.salt, fields.saturatedFat, fields.fiber];

    if (!name) {
      return 'Ingredient name is required.';
    }

    if (quantity === null || quantity <= 0) {
      return 'Quantity must be greater than 0.';
    }

    if (
      calories === null ||
      calories < 0 ||
      protein === null ||
      protein < 0 ||
      carbs === null ||
      carbs < 0 ||
      fat === null ||
      fat < 0
    ) {
      return 'Calories and macros must be valid non-negative numbers.';
    }

    const hasInvalidOptionalField = optionalFields.some((fieldValue) => {
      if (!fieldValue.trim()) {
        return false;
      }

      const parsed = parseDraftNumber(fieldValue);
      return parsed === null || parsed < 0;
    });

    return hasInvalidOptionalField ? 'Optional nutrition values must be valid non-negative numbers.' : null;
  }

  function handleSaveMealIngredientEdit() {
    if (!ingredientEditDraft) {
      return;
    }

    const validationError = getIngredientEditValidation(ingredientEditDraft.fields);

    if (validationError) {
      showToast({ title: 'Check ingredient', message: validationError, type: 'warning' });
      return;
    }

    const fields = ingredientEditDraft.fields;
    const nextIngredient: EditableMealIngredient = {
      id: ingredientEditDraft.baseline.id,
      name: fields.name.trim(),
      quantity: round(parseDraftNumber(fields.quantity) ?? ingredientEditDraft.baseline.quantity),
      unit: fields.unit.trim() || ingredientEditDraft.baseline.unit || 'serving',
      calories: Math.round(parseDraftNumber(fields.calories) ?? ingredientEditDraft.baseline.calories),
      protein: round(parseDraftNumber(fields.protein) ?? ingredientEditDraft.baseline.protein),
      carbs: round(parseDraftNumber(fields.carbs) ?? ingredientEditDraft.baseline.carbs),
      fat: round(parseDraftNumber(fields.fat) ?? ingredientEditDraft.baseline.fat),
      sugar: fields.sugar.trim() ? round(parseDraftNumber(fields.sugar) ?? 0) : ingredientEditDraft.baseline.sugar,
      salt: fields.salt.trim() ? round(parseDraftNumber(fields.salt) ?? 0) : ingredientEditDraft.baseline.salt,
      saturatedFat: fields.saturatedFat.trim()
        ? round(parseDraftNumber(fields.saturatedFat) ?? 0)
        : ingredientEditDraft.baseline.saturatedFat,
      fiber: fields.fiber.trim() ? round(parseDraftNumber(fields.fiber) ?? 0) : ingredientEditDraft.baseline.fiber,
    };

    setEditableMealDraft((currentDraft) =>
      currentDraft
        ? {
            ...currentDraft,
            ingredients: currentDraft.ingredients.map((ingredient) =>
              ingredient.id === nextIngredient.id ? nextIngredient : ingredient,
            ),
          }
        : currentDraft,
    );
    setIngredientEditDraft(null);
  }

  function handleDeleteMealIngredient(ingredient: EditableMealIngredient) {
    Alert.alert('Remove ingredient?', 'This will update the meal nutrition totals.', [
      { style: 'cancel', text: 'Cancel' },
      {
        style: 'destructive',
        text: 'Remove',
        onPress: () => {
          setIngredientEditDraft((currentDraft) =>
            currentDraft?.baseline.id === ingredient.id ? null : currentDraft,
          );
          setEditableMealDraft((currentDraft) =>
            currentDraft
              ? {
                  ...currentDraft,
                  ingredients: currentDraft.ingredients.filter((item) => item.id !== ingredient.id),
                }
              : currentDraft,
          );
        },
      },
    ]);
  }

  function getIngredientFieldError(field: keyof IngredientEditDraft['fields'], value: string) {
    const trimmedValue = value.trim();

    if (field === 'name') {
      return trimmedValue ? null : 'Name is required';
    }

    if (field === 'quantity') {
      const parsed = parseDraftNumber(value);
      return parsed !== null && parsed > 0 ? null : 'Quantity must be greater than 0';
    }

    if (field === 'unit') {
      return null;
    }

    if (!trimmedValue && (field === 'sugar' || field === 'salt' || field === 'saturatedFat' || field === 'fiber')) {
      return null;
    }

    const parsed = parseDraftNumber(value);
    return parsed !== null && parsed >= 0 ? null : 'Enter a valid number';
  }

  function renderIngredientEditField({
    field,
    label,
    unit,
    keyboardType = 'default',
    helper,
  }: {
    field: keyof IngredientEditDraft['fields'];
    label: string;
    unit?: string;
    keyboardType?: 'default' | 'decimal-pad';
    helper?: string;
  }) {
    if (!ingredientEditDraft) {
      return null;
    }

    const value = ingredientEditDraft.fields[field];
    const error = getIngredientFieldError(field, value);
    const showError = Boolean(error && (value.trim() || field === 'name' || field === 'quantity'));

    return (
      <View style={styles.ingredientSheetField}>
        <View style={styles.ingredientSheetLabelRow}>
          <Text style={[styles.ingredientSheetLabel, { color: theme.mutedText }]}>{label}</Text>
          {unit ? <Text style={[styles.ingredientSheetUnit, { color: theme.textTertiary }]}>{unit}</Text> : null}
        </View>
        <TextInput
          keyboardType={keyboardType}
          onChangeText={(nextValue) => handleMealIngredientEditField(field, nextValue)}
          placeholder={label}
          placeholderTextColor={theme.textTertiary}
          style={[
            styles.ingredientSheetInput,
            {
              backgroundColor: theme.inputBackground,
              borderColor: showError ? theme.danger : theme.cardBorder,
              color: theme.text,
            },
          ]}
          value={value}
        />
        {helper ? (
          <Text style={[styles.ingredientSheetHelper, { color: theme.textTertiary }]}>{helper}</Text>
        ) : showError ? (
          <Text style={[styles.ingredientSheetHelper, { color: theme.danger }]}>{error}</Text>
        ) : null}
      </View>
    );
  }

  function renderIngredientEditorSheet() {
    const draft = ingredientEditDraft;

    return (
      <Modal
        animationType="slide"
        onRequestClose={handleCancelMealIngredientEdit}
        transparent
        visible={Boolean(draft)}>
        <KeyboardAvoidingView
          behavior={Platform.select({ ios: 'padding', android: undefined })}
          style={styles.ingredientSheetOverlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel ingredient editing"
            onPress={handleCancelMealIngredientEdit}
            style={styles.ingredientSheetBackdrop}
          />
          {draft ? (
            <View style={[styles.ingredientSheet, { backgroundColor: theme.card }]}>
              <View style={styles.ingredientSheetHandle} />
              <View style={styles.ingredientSheetHeader}>
                <View style={styles.ingredientSheetHeaderText}>
                  <Text style={[styles.ingredientSheetTitle, { color: theme.text }]}>{t('meal.edit')}</Text>
                  <Text style={[styles.ingredientSheetSubtitle, { color: theme.mutedText }]}>
                    {t('meal.editHint')}
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel={t('common.close')}
                  accessibilityRole="button"
                  onPress={handleCancelMealIngredientEdit}
                  style={({ pressed }) => [
                    styles.ingredientSheetCloseButton,
                    { backgroundColor: theme.chipBackground },
                    pressed && styles.buttonPressed,
                  ]}>
                  <Ionicons name={appIcons.close} size={20} color={theme.text} />
                </Pressable>
              </View>

              <ScrollView
                contentContainerStyle={styles.ingredientSheetContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                <View style={styles.ingredientSheetSection}>
                  <Text style={[styles.ingredientSheetSectionTitle, { color: theme.text }]}>{t('meal.ingredient')}</Text>
                  {renderIngredientEditField({ field: 'name', label: t('add.foodName') })}
                </View>

                <View style={styles.ingredientSheetSection}>
                  <Text style={[styles.ingredientSheetSectionTitle, { color: theme.text }]}>{t('food.serving')}</Text>
                  <View style={styles.ingredientSheetGrid}>
                    {renderIngredientEditField({
                      field: 'quantity',
                      label: t('add.quantity'),
                      keyboardType: 'decimal-pad',
                      helper: t('meal.scale'),
                    })}
                    {renderIngredientEditField({ field: 'unit', label: t('add.unit') })}
                  </View>
                </View>

                <View style={styles.ingredientSheetSection}>
                  <Text style={[styles.ingredientSheetSectionTitle, { color: theme.text }]}>{t('food.nutrition')}</Text>
                  <View style={styles.ingredientSheetGrid}>
                    {renderIngredientEditField({ field: 'calories', label: t('nutrition.calories'), keyboardType: 'decimal-pad' })}
                    {renderIngredientEditField({ field: 'protein', label: t('today.protein'), unit: 'g', keyboardType: 'decimal-pad' })}
                    {renderIngredientEditField({ field: 'carbs', label: t('today.carbs'), unit: 'g', keyboardType: 'decimal-pad' })}
                    {renderIngredientEditField({ field: 'fat', label: t('today.fat'), unit: 'g', keyboardType: 'decimal-pad' })}
                    {draft.fields.sugar.trim()
                      ? renderIngredientEditField({ field: 'sugar', label: t('nutrition.sugar'), unit: 'g', keyboardType: 'decimal-pad' })
                      : null}
                    {draft.fields.salt.trim()
                      ? renderIngredientEditField({ field: 'salt', label: t('nutrition.salt'), unit: 'g', keyboardType: 'decimal-pad' })
                      : null}
                    {draft.fields.saturatedFat.trim()
                      ? renderIngredientEditField({
                          field: 'saturatedFat',
                          label: t('nutrition.saturatedFat'),
                          unit: 'g',
                          keyboardType: 'decimal-pad',
                        })
                      : null}
                    {draft.fields.fiber.trim()
                      ? renderIngredientEditField({ field: 'fiber', label: t('dailyDetail.fiber'), unit: 'g', keyboardType: 'decimal-pad' })
                      : null}
                  </View>
                </View>
              </ScrollView>

              <View style={[styles.ingredientSheetActions, { borderTopColor: theme.cardBorder }]}>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleCancelMealIngredientEdit}
                  style={({ pressed }) => [
                    styles.ingredientSheetActionButton,
                    { backgroundColor: theme.chipBackground },
                    pressed && styles.buttonPressed,
                  ]}>
                  <Text style={[styles.ingredientSheetSecondaryText, { color: theme.text }]}>{t('common.cancel')}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleSaveMealIngredientEdit}
                  style={({ pressed }) => [
                    styles.ingredientSheetActionButton,
                    { backgroundColor: theme.actionFill },
                    pressed && styles.buttonPressed,
                  ]}>
                  <Text style={styles.ingredientSheetPrimaryText}>{t('add.saveChanges')}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </Modal>
    );
  }

  function renderMealAiReviewScreen() {
    const draft = editableMealDraft;

    if (!draft) {
      return renderAiAutofillScreen('meal');
    }

    const providerLabel = getAiProviderLabel(aiMealResult);
    const confidence = draft.confidence ?? aiMealResult?.confidence ?? 'low';
    const confidenceLabel = `${confidence.charAt(0).toUpperCase()}${confidence.slice(1)} confidence`;
    const hasIngredients = draft.ingredients.length > 0;

    return (
      <KeyboardAvoidingView
        behavior={Platform.select({ ios: 'padding', android: undefined })}
        style={styles.keyboardView}>
        <Screen scroll={false} tint={theme.warning}>
          <View style={styles.scanProductScreen}>
            <View style={styles.scanFixedHeader}>
              <View style={styles.scanHeaderTopRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleEditAiMealDescription}
                  style={({ pressed }) => [styles.scanBackButton, pressed && styles.buttonPressed]}>
                  <Ionicons name={appIcons.chevronBack} size={16} color={theme.primary} />
                  <Text style={[styles.scanBackText, { color: theme.primary }]}>{t('common.back')}</Text>
                </Pressable>
                <TokenPill />
              </View>
              <View style={styles.scanHeaderTextBlock}>
                <Text style={[styles.scanHeaderTitle, { color: theme.text }]}>{t('meal.review')}</Text>
                <Text style={[styles.scanHeaderSubtitle, { color: theme.mutedText }]}>
                  {t('meal.reviewHint')}
                </Text>
              </View>
            </View>

            <ScrollView
              contentContainerStyle={styles.mealReviewScrollContent}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              <View style={[styles.mealReviewSummaryCard, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
                <View style={styles.mealReviewBadgeRow}>
                  <View style={[styles.mealReviewBadge, { backgroundColor: theme.primarySoft }]}>
                    <Text style={[styles.mealReviewBadgeText, { color: theme.primary }]}>AI estimate</Text>
                  </View>
                  {providerLabel ? (
                    <View style={[styles.mealReviewBadge, { backgroundColor: theme.primarySoft }]}>
                      <Text style={[styles.mealReviewBadgeText, { color: theme.primary }]}>{providerLabel}</Text>
                    </View>
                  ) : null}
                  <View style={[styles.mealReviewBadge, { backgroundColor: theme.chipBackground }]}>
                    <Text style={[styles.mealReviewBadgeText, { color: theme.mutedText }]}>{confidenceLabel}</Text>
                  </View>
                </View>

                <Text style={[styles.mealReviewTitle, { color: theme.text }]}>{draft.title}</Text>
                <Text style={[styles.mealReviewDescription, { color: theme.mutedText }]} numberOfLines={2}>
                  {draft.description || aiDescription}
                </Text>

                <View style={styles.mealReviewTotalsRow}>
                  <View style={[styles.mealReviewTotalPill, { backgroundColor: theme.primarySoft }]}>
                    <Text style={[styles.mealReviewTotalValue, { color: theme.text }]}>{editableMealTotals.calories}</Text>
                    <Text style={[styles.mealReviewTotalLabel, { color: theme.mutedText }]}>cal</Text>
                  </View>
                  <View style={[styles.mealReviewTotalPill, { backgroundColor: theme.primarySoft }]}>
                    <Text style={[styles.mealReviewTotalValue, { color: theme.text }]}>{editableMealTotals.protein}g</Text>
                    <Text style={[styles.mealReviewTotalLabel, { color: theme.mutedText }]}>protein</Text>
                  </View>
                  <View style={[styles.mealReviewTotalPill, { backgroundColor: theme.warningSoft }]}>
                    <Text style={[styles.mealReviewTotalValue, { color: theme.text }]}>{editableMealTotals.carbs}g</Text>
                    <Text style={[styles.mealReviewTotalLabel, { color: theme.mutedText }]}>carbs</Text>
                  </View>
                  <View style={[styles.mealReviewTotalPill, { backgroundColor: theme.chipBackground }]}>
                    <Text style={[styles.mealReviewTotalValue, { color: theme.text }]}>{editableMealTotals.fat}g</Text>
                    <Text style={[styles.mealReviewTotalLabel, { color: theme.mutedText }]}>fat</Text>
                  </View>
                </View>
              </View>

              <View style={styles.mealReviewSection}>
                <Text style={[styles.mealReviewSectionTitle, { color: theme.text }]}>{t('meal.ingredients')}</Text>
                <Text style={[styles.mealReviewSectionHint, { color: theme.mutedText }]}>
                  Edit quantities or nutrition values before saving.
                </Text>
                <View style={styles.mealReviewIngredientList}>
                  {draft.ingredients.map((ingredient) => {
                    return (
                      <View
                        key={ingredient.id}
                        style={[
                          styles.mealReviewIngredientCard,
                          {
                            backgroundColor: theme.card,
                            borderColor: theme.cardBorder,
                          },
                        ]}>
                        <View style={styles.mealReviewIngredientRow}>
                          <FoodThumbnail name={ingredient.name} size={30} />
                          <View style={styles.mealReviewIngredientMain}>
                            <Text style={[styles.mealReviewIngredientName, { color: theme.text }]}>
                              {ingredient.name}
                            </Text>
                            <Text style={[styles.mealReviewIngredientMeta, { color: theme.mutedText }]}>
                              {ingredient.quantity}
                              {ingredient.unit} · {ingredient.calories} cal
                            </Text>
                            <Text style={[styles.mealReviewIngredientMacros, { color: theme.mutedText }]}>
                              P {ingredient.protein}g · C {ingredient.carbs}g · F {ingredient.fat}g
                            </Text>
                          </View>
                          <View style={styles.mealReviewIngredientActions}>
                            <Pressable
                              accessibilityLabel={`Edit ${ingredient.name}`}
                              accessibilityRole="button"
                              onPress={() => handleEditMealIngredient(ingredient)}
                              style={({ pressed }) => [
                                styles.mealReviewIconButton,
                                { backgroundColor: theme.primarySoft },
                                pressed && styles.buttonPressed,
                              ]}>
                              <Ionicons name={appIcons.edit} size={18} color={theme.primary} />
                            </Pressable>
                            <Pressable
                              accessibilityLabel={`Delete ${ingredient.name}`}
                              accessibilityRole="button"
                              onPress={() => handleDeleteMealIngredient(ingredient)}
                              style={({ pressed }) => [
                                styles.mealReviewIconButton,
                                { backgroundColor: theme.dangerSoft },
                                pressed && styles.buttonPressed,
                              ]}>
                              <Ionicons name={appIcons.deleteItem} size={18} color={theme.danger} />
                            </Pressable>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                  {!hasIngredients ? (
                    <View style={[styles.mealReviewEmptyState, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
                      <Text style={[styles.mealReviewIngredientName, { color: theme.text }]}>No ingredients left</Text>
                      <Text style={[styles.mealReviewIngredientMeta, { color: theme.mutedText }]}>
                        Go back and edit the description or build the meal manually.
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              <View style={styles.mealReviewActions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={!hasIngredients || isSaving}
                  onPress={() => void handleSaveEditableMealDraft()}
                  style={({ pressed }) => [
                    styles.buildMealGenerateButton,
                    { backgroundColor: theme.actionFill, shadowColor: theme.actionFill },
                    (!hasIngredients || isSaving) && styles.buttonDisabled,
                    pressed && hasIngredients && !isSaving ? styles.buttonPressed : null,
                  ]}>
                  <Ionicons name={appIcons.confirmed} size={18} color="#FFFFFF" />
                  <Text style={[styles.buildMealGenerateText, { color: '#FFFFFF' }]}>
                    {isSaving ? t('common.saving') : t('meal.save')}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleEditAiMealDescription}
                  style={({ pressed }) => [
                    styles.buildMealManualButton,
                    { backgroundColor: theme.card, borderColor: theme.cardBorder },
                    pressed && styles.buttonPressed,
                  ]}>
                  <Ionicons name={appIcons.edit} size={18} color={theme.primary} />
                  <Text style={[styles.buildMealManualText, { color: theme.primary }]}>{t('meal.editDescription')}</Text>
                </Pressable>
              </View>
            </ScrollView>
            {renderIngredientEditorSheet()}
          </View>
        </Screen>
      </KeyboardAvoidingView>
    );
  }

  if (activeMode === 'mealAi') {
    return renderAiAutofillScreen('meal');
  }

  if (activeMode === 'mealAiReview') {
    return renderMealAiReviewScreen();
  }

  if (activeMode === 'customAi' && !detailsOpen) {
    return renderAiAutofillScreen('food');
  }

  if (activeMode === 'mealPhoto') {
    const previewing = !!mealPhotoUri && !mealPhotoEstimateVisible;
    const canEstimate = canSpendTokens(MEAL_PHOTO_TOKEN_COST);
    const photoActions = [
      { source: 'camera', icon: appIcons.camera, label: t('scanMeal.retakePhoto') },
      { source: 'library', icon: appIcons.photo, label: t('scanMeal.pickAnother') },
    ] as const;
    return (
      <KeyboardAvoidingView
        behavior={Platform.select({ ios: 'padding', android: undefined })}
        style={styles.keyboardView}>
        <Screen scroll={false} tint={theme.success}>
          <View style={styles.scanProductScreen}>
            <View style={styles.scanFixedHeader}>
              <View style={styles.scanHeaderTopRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setActiveMode('find')}
                  style={({ pressed }) => [styles.scanBackButton, pressed && styles.buttonPressed]}>
                  <Ionicons name={appIcons.chevronBack} size={16} color={theme.primary} />
                  <Text style={[styles.scanBackText, { color: theme.primary }]}>{t('common.back')}</Text>
                </Pressable>
                <TokenPill />
              </View>
              <View style={styles.scanHeaderTextBlock}>
                <Text style={[styles.scanHeaderTitle, { color: theme.text }]}>{t('add.scanMeal')}</Text>
                {!mealPhotoUri && (
                  <Text style={[styles.scanHeaderSubtitle, { color: theme.mutedText }]}>
                    {t('scanMeal.headerSubtitle')}
                  </Text>
                )}
              </View>
            </View>

            <ScrollView
              key={previewing ? 'preview' : mealPhotoUri ? 'estimate' : 'picker'}
              contentContainerStyle={styles.scanMealScrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {!mealPhotoUri ? (
                <>
                  <View
                    style={[
                      styles.scanMealHeroPanel,
                      {
                        backgroundColor: theme.card,
                        borderColor: theme.cardBorder,
                        shadowColor: theme.shadow,
                      },
                    ]}>
                    <AppIllustration name="leaves" size={112} style={{ position: 'absolute', right: -4, top: -8, opacity: 0.28 }} />
                    <View style={[styles.scanMealHeroIcon, { backgroundColor: theme.successSoft }]}>
                      <Ionicons name={appIcons.camera} size={27} color={theme.successDark} />
                    </View>
                    <View style={styles.scanMealHeroText}>
                      <Text style={[styles.scanMealHeroTitle, { color: theme.text }]}>
                        {t('scanMeal.estimateTitle')}
                      </Text>
                      <Text style={[styles.scanMealHeroDescription, { color: theme.mutedText }]}>
                        {t('scanMeal.estimateSubtitle')}
                      </Text>
                    </View>
                    <View style={styles.scanMealBadgeRow}>
                      {[
                        t('scanMeal.calories'),
                        t('scanMeal.macros'),
                        t('scanMeal.portionEstimate'),
                      ].map((label) => (
                        <View key={label} style={[styles.scanMealBadge, { backgroundColor: theme.successSoft }]}>
                          <Text style={[styles.scanMealBadgeText, { color: theme.successDark }]}>{label}</Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  <View style={styles.scanMealActionGroup}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => selectMealPhoto('camera')}
                      style={({ pressed }) => [
                        styles.scanMealPrimaryButton,
                        { backgroundColor: theme.actionFill, shadowColor: theme.actionFill },
                        pressed && styles.buttonPressed,
                      ]}>
                      <Ionicons name={appIcons.camera} size={20} color="#FFFFFF" />
                      <Text style={styles.scanMealPrimaryText}>{t('scanMeal.takePhoto')}</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => selectMealPhoto('library')}
                      style={({ pressed }) => [
                        styles.scanMealSecondaryButton,
                        { backgroundColor: theme.card, borderColor: theme.cardBorder },
                        pressed && styles.buttonPressed,
                      ]}>
                      <Ionicons name={appIcons.photo} size={20} color={theme.primary} />
                      <Text style={[styles.scanMealSecondaryText, { color: theme.text }]}>{t('scanMeal.pickImage')}</Text>
                    </Pressable>
                  </View>

                  <View style={styles.scanMealTipsSection}>
                    <View style={styles.scanMealTipsHeader}>
                      <Text style={[styles.scanMealTipsTitle, { color: theme.text }]}>{t('scanMeal.tipsTitle')}</Text>
                      <Text style={[styles.scanMealTipsNote, { color: theme.mutedText }]}>{t('scanMeal.aiEstimateNote')}</Text>
                    </View>
                    <View style={[styles.scanMealTipsPanel, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
                      {[
                        ['sunny-outline', t('scanMeal.goodLighting'), t('scanMeal.goodLightingSubtitle')],
                        ['scan-outline', t('scanMeal.showWholePlate'), t('scanMeal.showWholePlateSubtitle')],
                        ['phone-portrait-outline', t('scanMeal.avoidBlurry'), t('scanMeal.avoidBlurrySubtitle')],
                        ['eye-outline', t('scanMeal.photoFromAbove'), t('scanMeal.photoFromAboveSubtitle')],
                      ].map(([icon, label, subtitle]) => (
                        <View key={label} style={styles.scanMealTipRow}>
                          <View style={[styles.scanMealTipIcon, { backgroundColor: theme.successSoft }]}>
                            <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={14} color={theme.success} />
                          </View>
                          <View style={styles.scanMealTipTextBlock}>
                            <Text style={[styles.scanMealTipText, { color: theme.text }]}>{label}</Text>
                            <Text style={[styles.scanMealTipSubtext, { color: theme.mutedText }]}>{subtitle}</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                </>
              ) : null}

              {mealPhotoUri && previewing ? (
                <View style={styles.photoReview}>
                  <View style={[styles.photoFrame, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
                    <View>
                      <Image
                        source={{ uri: mealPhotoUri }}
                        resizeMode="contain"
                        style={[styles.mealPhotoPreviewImage, { maxHeight: Math.max(175, windowHeight * 0.39) }]}
                      />
                      <Pressable
                        accessibilityLabel={t('common.cancel')}
                        accessibilityRole="button"
                        disabled={isEstimatingMealPhoto}
                        onPress={resetMealPhotoFlow}
                        style={({ pressed }) => [styles.photoClear, pressed && styles.buttonPressed]}>
                        <Ionicons name={appIcons.close} size={20} color="#FFFFFF" />
                      </Pressable>
                    </View>
                    <View style={styles.photoTools}>
                      {photoActions.map(({ source, icon, label }) => (
                        <Pressable
                          key={source}
                          accessibilityRole="button"
                          disabled={isEstimatingMealPhoto}
                          onPress={() => selectMealPhoto(source)}
                          style={({ pressed }) => [
                            styles.photoTool,
                            source === 'library' && { borderStartWidth: 1, borderStartColor: theme.cardBorder },
                            (pressed || isEstimatingMealPhoto) && styles.disabledAction,
                          ]}>
                          <Ionicons name={icon} size={19} color={theme.primary} />
                          <Text style={[styles.photoToolLabel, { color: theme.primary }]}>{label}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>

                  {mealPhotoEstimateError && (
                    <View accessibilityRole="alert" style={[styles.mealPhotoLoadingPanel, { backgroundColor: theme.warningSoft, borderColor: theme.cardBorder }]}>
                      <Ionicons name={appIcons.error} size={22} color={theme.warning} />
                      <View style={styles.mealPhotoPreviewText}>
                        <Text style={[styles.noticeTitle, textStyle]}>{t('scanMeal.estimateFailedTitle')}</Text>
                        <Text style={[styles.noticeText, mutedTextStyle]}>{mealPhotoEstimateError}</Text>
                      </View>
                    </View>
                  )}

                  <View style={styles.photoDecision}>
                    <View style={styles.photoNote}>
                      <Ionicons name={appIcons.information} size={18} color={theme.primary} />
                      <Text style={[styles.photoNoteText, mutedTextStyle]}>
                        {isEstimatingMealPhoto ? t('scanMeal.thisCanTakeSeconds') : t('scanMeal.aiEstimateNote')}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ busy: isEstimatingMealPhoto }}
                      accessibilityLabel={isEstimatingMealPhoto ? t('scanMeal.estimatingMeal') : t('scanMeal.estimateWithAi')}
                      disabled={isEstimatingMealPhoto || !canEstimate}
                      onPress={handleEstimateMealPhoto}
                      style={({ pressed }) => [
                        styles.photoEstimateButton,
                        { backgroundColor: theme.actionFill },
                        !canEstimate && !isEstimatingMealPhoto && styles.disabledAction,
                        pressed && styles.buttonPressed,
                      ]}>
                      {isEstimatingMealPhoto ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name={appIcons.ai} size={21} color="#FFFFFF" />}
                      <Text style={[styles.scanMealPrimaryText, styles.photoFlexibleText]}>
                        {isEstimatingMealPhoto ? t('scanMeal.estimatingMeal') : t('scanMeal.estimateWithAi').split('·')[0].trim()}
                      </Text>
                      {!isEstimatingMealPhoto && (
                        <View style={styles.photoCost}>
                          <StarCoin size={20} />
                          <Text style={styles.photoPrice}>{t('today.tokens', { count: MEAL_PHOTO_TOKEN_COST })}</Text>
                        </View>
                      )}
                    </Pressable>
                    {!canEstimate && !isEstimatingMealPhoto && (
                      <Pressable accessibilityRole="button" onPress={openTokensPanel} style={styles.recipeSave}>
                        <Text style={[styles.photoToolLabel, { color: theme.primary }]}>{t('scanMeal.notEnoughTokens')}</Text>
                        <Ionicons name={appIcons.chevronForward} size={16} color={theme.primary} />
                      </Pressable>
                    )}
                    <Pressable
                      accessibilityRole="button"
                      disabled={isEstimatingMealPhoto}
                      onPress={openMealBuilderManually}
                      style={({ pressed }) => [
                        styles.scanMealSecondaryButton,
                        { backgroundColor: theme.card, borderColor: theme.cardBorder },
                        (pressed || isEstimatingMealPhoto) && styles.disabledAction,
                      ]}>
                      <Ionicons name={appIcons.edit} size={18} color={theme.primary} />
                      <Text style={[styles.photoToolLabel, { color: theme.primary }]}>{t('ai.buildManually')}</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {mealPhotoUri && mealPhotoEstimateVisible && mealPhotoAiEstimate ? (
                <View style={styles.estimateStack}>
                  <View style={[styles.ingredientEditor, softSurfaceStyle]}>
                    {renderMealLabelSelector()}
                  </View>
                  <MealPhotoEstimateCard
                    canSave={(mealPhotoAiEstimate.items?.length ?? 0) > 0}
                    estimate={mealPhotoAiEstimate}
                    imageUri={mealPhotoUri}
                    onCancel={resetMealPhotoFlow}
                    onEdit={() => setMealPhotoEstimateVisible(false)}
                    onEstimateChange={setMealPhotoAiEstimate}
                    onGetTokens={() => router.push({ pathname: '/settings', params: { panel: 'tokens' } })}
                    onRetake={resetMealPhotoFlow}
                    onSave={handleSaveMealPhotoEstimate}
                  />
                </View>
              ) : null}
            </ScrollView>
          </View>
        </Screen>
      </KeyboardAvoidingView>
    );
  }

  if (activeMode === 'scan') {
    return (
      <ScanProductScreen
        onBack={() => {
          setPendingScannedFood(null);
          setIncompleteScannedProduct(null);
          setNetworkErrorBarcode(null);
          setActiveMode('find');
        }}
        onDismissReview={handleDismissReviewedProduct}
        onAddReviewedProduct={handleAddReviewedProduct}
        onAddScannedProductManually={handleAddScannedProductManually}
        onCompleteScannedProduct={handleCompleteScannedProduct}
        onParseNutritionFactsText={handleParseNutritionFactsText}
        incompleteProduct={incompleteScannedProduct}
        networkErrorBarcode={networkErrorBarcode}
        nutritionFactsBarcode={nutritionFactsBarcode}
        nutritionFactsImageUri={nutritionFactsImageUri}
        nutritionFactsText={nutritionFactsText}
        nutritionFactsOcrMessage={nutritionFactsOcrMessage}
        nutritionFactsStep={nutritionFactsStep}
        nutritionFactsError={nutritionFactsError}
        isExtractingNutritionText={isExtractingNutritionText}
        isSavingNutritionProduct={isSavingNutritionProduct}
        nutritionServingBasis={nutritionServingBasis}
        nutritionProductName={nutritionProductName}
        nutritionCalories={nutritionCalories}
        nutritionProtein={nutritionProtein}
        nutritionCarbs={nutritionCarbs}
        nutritionFat={nutritionFat}
        nutritionSugar={nutritionSugar}
        nutritionSalt={nutritionSalt}
        nutritionSaturatedFat={nutritionSaturatedFat}
        onLookupBarcode={handleBarcodeScanned}
        onInternetLookup={handleInternetProductLookup}
        restoredFallback={scanFallbackRestore}
        onFallbackRestored={() => setScanFallbackRestore(null)}
        pendingFood={pendingScannedFood}
        onBeginNutritionFactsScan={beginNutritionFactsScan}
        onBackToNutritionPaste={() => setNutritionFactsStep('manualPaste')}
        onNutritionLabelImageSelected={handleNutritionLabelImageSelected}
        onPickNutritionFactsFromGallery={pickNutritionFactsFromGallery}
        onCancelNutritionFacts={resetNutritionFactsFlow}
        onFillNutritionFactsManually={handleFillNutritionFactsManually}
        onSaveNutritionFactsProduct={handleSaveNutritionFactsProduct}
        parsedNutritionFacts={parsedNutritionFacts}
        setNutritionCalories={setNutritionCalories}
        setNutritionCarbs={setNutritionCarbs}
        setNutritionFactsText={setNutritionFactsText}
        setNutritionFat={setNutritionFat}
        setNutritionProductName={setEditedName}
        isSuggestedName={editedName === undefined}
        setNutritionProtein={setNutritionProtein}
        setNutritionServingBasis={setNutritionServingBasis}
        setNutritionSalt={setNutritionSalt}
        setNutritionSaturatedFat={setNutritionSaturatedFat}
        setNutritionSugar={setNutritionSugar}
        onInsufficientTokens={showNotEnoughTokensAlert}
      />
    );
  }

  if (activeMode === 'meal') {
    const nameWarning = mealNameTouched || mealIngredients.length ? mealNameError : null;
    const panel = { backgroundColor: theme.card, borderColor: theme.cardBorder };
    const macros = [
      { label: t('nutrition.protein'), grams: mealTotals.protein, color: theme.today.accentBlue },
      { label: t('nutrition.carbs'), grams: mealTotals.carbs, color: theme.success },
      { label: t('nutrition.fat'), grams: mealTotals.fat, color: theme.warning },
    ];
    return (
      <KeyboardAvoidingView
        behavior={Platform.select({ ios: 'padding', android: undefined })}
        style={styles.keyboardView}>
        <Screen tint={theme.warning}>
          <View style={styles.recipeTop}>
            <View style={styles.scanHeaderTopRow}>
              <Pressable accessibilityRole="button" onPress={() => setActiveMode('find')} style={styles.scanBackButton}>
                <Ionicons name={appIcons.chevronBack} size={17} color={theme.primary} />
                <Text style={[styles.scanBackText, { color: theme.primary }]}>{t('common.back')}</Text>
              </Pressable>
              <TokenPill />
            </View>
            <Text style={[styles.scanHeaderTitle, textStyle]}>{t('today.prepareMeal')}</Text>
          </View>

          <View style={[styles.recipePanel, panel]}>
            <Text style={[styles.label, mutedTextStyle]}>{t('scanMeal.name')}</Text>
            <View style={[styles.recipeName, { borderBottomColor: nameWarning ? theme.danger : theme.cardBorder }]}>
              <TextInput
                accessibilityLabel={t('scanMeal.name')}
                autoCapitalize="words"
                onBlur={() => setMealNameTouched(true)}
                onChangeText={setMealName}
                placeholder="Chicken rice bowl"
                placeholderTextColor={theme.mutedText}
                returnKeyType="done"
                selectionColor={theme.primary}
                style={[styles.recipeNameInput, textStyle]}
                value={mealName}
              />
              <Ionicons name={appIcons.pencil} size={17} color={theme.primary} />
            </View>
            <FieldError message={nameWarning} />
            <View style={styles.recipeStats} accessibilityLiveRegion="polite">
              <View style={styles.recipeMetric}>
                <Text style={[styles.recipeEnergy, { color: theme.primary }]}>{Math.round(mealTotals.calories)}</Text>
                <Text style={[styles.recipeMeta, mutedTextStyle]}>kcal</Text>
              </View>
              {macros.map(({ label, grams, color }) => (
                <View key={label} style={styles.recipeMetric}>
                  <Text style={[styles.recipeNumber, textStyle]}>{round(grams)} g</Text>
                  <View style={styles.recipeCaption}>
                    <View style={[styles.recipeDot, { backgroundColor: color }]} />
                    <Text style={[styles.recipeMeta, mutedTextStyle]}>{label}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.recipeSection}>
            <View style={styles.recipeHeading}>
              <Text style={[styles.recipeTitle, textStyle]}>{t('meal.ingredients')}</Text>
              {mealIngredients.length > 0 && <Text style={[styles.recipeCount, { backgroundColor: theme.primarySoft, color: theme.primary }]}>{mealIngredients.length}</Text>}
              {!selectedIngredient && !manualIngredientOpen && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    Keyboard.dismiss();
                    setManualIngredientOpen(true);
                  }}
                  style={({ pressed }) => [
                    styles.manualIngredientButton,
                    { backgroundColor: theme.primarySoft },
                    pressed && styles.buttonPressed,
                  ]}>
                  <Ionicons name={appIcons.add} size={17} color={theme.primary} />
                  <Text style={[styles.manualIngredientText, { color: theme.primary }]}>{t('ai.addManually')}</Text>
                </Pressable>
              )}
            </View>
            {manualIngredientOpen && (
              <ManualIngredientEditor
                initialName={ingredientSearch.trim()}
                ingredient={editingIngredientIndex === null ? undefined : mealIngredients[editingIngredientIndex]}
                onSave={commitIngredient}
                onCancel={() => {
                  Keyboard.dismiss();
                  setManualIngredientOpen(false);
                  setEditingIngredientIndex(null);
                }}
              />
            )}
            {!selectedIngredient && !manualIngredientOpen && (
              <>
                <View style={[styles.recipeSearch, panel]}>
                  <Ionicons name={appIcons.searchOutline} size={20} color={theme.primary} />
                  <TextInput
                    accessibilityLabel={t('meal.search')}
                    onChangeText={setIngredientSearch}
                    placeholder={t('meal.search')}
                    placeholderTextColor={theme.mutedText}
                    style={[styles.recipeSearchInput, textStyle]}
                    value={ingredientSearch}
                  />
                  {ingredientSearch.length > 0 && (
                    <Pressable accessibilityRole="button" accessibilityLabel={t('food.clearSearch')} onPress={() => setIngredientSearch('')} style={styles.recipeIcon}>
                      <Ionicons name={appIcons.closeCircle} size={20} color={theme.mutedText} />
                    </Pressable>
                  )}
                </View>
                {ingredientSearch.trim() ? (
                  <View style={[styles.recipeList, panel]}>
                    {ingredientResults.length ? ingredientResults.map(renderIngredientSearchResult)
                      : <Text style={[styles.recipeEmpty, mutedTextStyle]}>{t('add.noFoodFound')}</Text>}
                  </View>
                ) : (
                  <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.recipeShortcuts}>
                    {quickIngredients.map(food => (
                      <Pressable accessibilityRole="button" key={getFoodKey(food)}
                        onPress={() => openIngredientDetails(food)}
                        style={({ pressed }) => [styles.recipeShortcut, panel, pressed && styles.buttonPressed]}>
                        <FoodThumbnail name={food.name} category={food.category} source={food.source} size={30} />
                        <Text numberOfLines={1} style={[styles.recipeShortcutLabel, textStyle]}>{food.name}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                )}
              </>
            )}

            {selectedIngredient ? (
              <View style={[styles.recipeEditor, panel]}>
                <View style={styles.foodResultHeader}>
                  <FoodThumbnail name={selectedIngredient.name} source={selectedIngredient.source} size={36} />
                  <Text style={[styles.recipeItemName, textStyle, { flex: 1 }]}>{selectedIngredient.name}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('common.cancel')} onPress={resetIngredientForm} style={styles.recipeIcon}>
                    <Ionicons name={appIcons.close} size={20} color={theme.mutedText} />
                  </Pressable>
                </View>
                {ingredientServingPresets.length > 0 ? (
                  <View style={styles.presets}>
                    {ingredientServingPresets.map((preset) => {
                      const isSelected =
                        toNumber(ingredientQuantity) === preset.quantity &&
                        ingredientUnit === preset.unit;

                      return (
                        <Pressable
                          accessibilityRole="button"
                          key={`${preset.label}-${preset.quantity}-${preset.unit}`}
                          onPress={() => handleIngredientPreset(preset)}
                          style={({ pressed }) => [
                            styles.presetButton,
                            { backgroundColor: isSelected ? theme.actionFill : theme.primarySoft },
                            pressed && styles.buttonPressed,
                          ]}>
                          <Text
                            style={[
                              styles.presetButtonText,
                              { color: isSelected ? '#FFFFFF' : theme.primary },
                            ]}>
                            {preset.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                <View style={styles.rowFields}>
                  <View style={[styles.field, styles.flexField]}>
                    <Text style={[styles.label, textStyle]}>{t('add.quantity')}</Text>
                    <TextInput
                      inputMode="decimal"
                      keyboardType="decimal-pad"
                      onChangeText={handleIngredientQuantityChange}
                      placeholder="100"
                      placeholderTextColor="#9A9FA6"
                      style={[styles.input, inputStyle, ingredientErrors.quantity && styles.inputError]}
                      value={ingredientQuantity}
                    />
                    <FieldError message={ingredientErrors.quantity} />
                  </View>
                  <View style={[styles.field, styles.unitField]}>
                    <Text style={[styles.label, textStyle]}>{t('add.unit')}</Text>
                    <TextInput
                      autoCapitalize="none"
                      onChangeText={setIngredientUnit}
                      placeholder="g"
                      placeholderTextColor="#9A9FA6"
                      style={[styles.input, inputStyle, ingredientErrors.unit && styles.inputError]}
                      value={ingredientUnit}
                    />
                    <FieldError message={ingredientErrors.unit} />
                  </View>
                </View>

                <View style={styles.field}>
                  <Text style={[styles.label, textStyle]}>{t('nutrition.calories')}</Text>
                  <TextInput
                    inputMode="numeric"
                    keyboardType="number-pad"
                    onChangeText={handleIngredientCaloriesChange}
                    placeholder="250"
                    placeholderTextColor="#9A9FA6"
                    style={[styles.input, inputStyle, ingredientErrors.calories && styles.inputError]}
                    value={ingredientCalories}
                  />
                  <FieldError message={ingredientErrors.calories} />
                </View>

                <Text style={[styles.macroSummary, { color: theme.primary }]}>
                  P {round(toNumber(ingredientProtein))}g / C {round(toNumber(ingredientCarbs))}g / F{' '}
                  {round(toNumber(ingredientFat))}g
                </Text>
                <FieldError
                  message={
                    ingredientErrors.protein ?? ingredientErrors.carbs ?? ingredientErrors.fat
                  }
                />

                <Pressable
                  accessibilityRole="button"
                  disabled={!hasValidIngredient}
                  onPress={handleAddIngredient}
                  style={({ pressed }) => [
                    styles.button, { backgroundColor: theme.actionFill },
                    !hasValidIngredient && styles.buttonDisabled,
                    pressed && hasValidIngredient ? styles.buttonPressed : null,
                  ]}>
                  <Text style={styles.buttonText}>
                    {editingIngredientIndex === null ? t('meal.add') : t('common.save')}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          {!selectedIngredient && !manualIngredientOpen && !ingredientSearch.trim() && (
            <>
              {mealIngredients.length > 0 && (
                <View style={[styles.recipeList, panel]}>
                  {mealIngredients.map((ingredient, index) => (
                    <View key={index} style={[styles.recipeLine, { borderColor: theme.cardBorder }]}>
                      <FoodThumbnail name={ingredient.name} size={36} />
                      <View style={styles.flexField}>
                        <Text style={[styles.recipeItemName, textStyle]}>{ingredient.name}</Text>
                        <Text style={[styles.recipeMeta, mutedTextStyle]}>{ingredient.quantity} {ingredient.unit} · {ingredient.calories} kcal</Text>
                      </View>
                      <Pressable accessibilityRole="button" accessibilityLabel={t('common.edit') + ' ' + ingredient.name}
                        onPress={() => handleEditIngredient(ingredient, index)} style={styles.recipeIcon}>
                        <Ionicons name={appIcons.pencil} color={theme.primary} size={18} />
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel={t('common.remove') + ' ' + ingredient.name}
                        onPress={() => handleRemoveIngredient(index)} style={styles.recipeIcon}>
                        <Ionicons name={appIcons.deleteItem} color={theme.danger} size={18} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
              {renderMealLabelSelector()}
              <View style={styles.recipeSection}>
                <Pressable accessibilityRole="button" disabled={!hasValidMeal || isSaving} onPress={handleAddMealToToday}
                  style={({ pressed }) => [styles.button, { backgroundColor: hasValidMeal ? theme.actionFill : theme.chipBackground }, pressed && styles.buttonPressed]}>
                  <Text style={[styles.buttonText, { color: hasValidMeal ? '#FFFFFF' : theme.mutedText }]}>{t('scanMeal.saveToToday')}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={!hasValidMeal || isSaving} onPress={handleSaveMealTemplate}
                  style={({ pressed }) => [styles.recipeSave, pressed && styles.buttonPressed]}>
                  <Ionicons name={appIcons.saveFavorite} size={17} color={hasValidMeal ? theme.primary : theme.mutedText} />
                  <Text style={[styles.secondaryButtonText, { color: hasValidMeal ? theme.primary : theme.mutedText }]}>{t('meal.save')}</Text>
                </Pressable>
              </View>
            </>
          )}
        </Screen>
      </KeyboardAvoidingView>
    );
  }

  if (detailsOpen && activeMode === 'customAi' && manualMode) {
    const panel = { backgroundColor: theme.card, borderColor: theme.cardBorder };
    const nutrients = [
      ['calories', t('nutrition.calories'), calories, handleCaloriesChange, 'kcal'],
      ['protein', t('nutrition.protein'), protein, setProtein, 'g'],
      ['carbs', t('nutrition.carbs'), carbs, setCarbs, 'g'],
      ['fat', t('nutrition.fat'), fat, setFat, 'g'],
    ] as const;
    const canSave = hasValidCustomFood && !isSaving;

    return (
      <KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', android: undefined })} style={styles.keyboardView}>
        <Screen tint={theme.purple}>
          <View style={styles.recipeTop}>
            <View style={styles.scanHeaderTopRow}>
              <Pressable accessibilityRole="button" onPress={closeDetails} style={styles.scanBackButton}>
                <Ionicons name={appIcons.chevronBack} size={17} color={theme.primary} />
                <Text style={[styles.scanBackText, { color: theme.primary }]}>{t('common.back')}</Text>
              </Pressable>
              <TokenPill />
            </View>
            <Text style={[styles.scanHeaderTitle, textStyle]}>{t('add.addCustom')}</Text>
          </View>

          <View style={styles.recipeSection}>
            <View style={[styles.customIdentity, panel, visibleError('name') && { borderColor: theme.danger }]}>
              {name.trim() ? (
                <FoodThumbnail name={name.trim()} size={44} />
              ) : (
                <View style={[styles.customGlyph, { backgroundColor: theme.primarySoft }]}>
                  <Ionicons name={appIcons.edit} size={23} color={theme.primary} />
                </View>
              )}
              <TextInput
                accessibilityLabel={t('add.foodName')}
                autoCapitalize="words"
                onBlur={() => markVisited('name')}
                onChangeText={setName}
                placeholder={t('add.foodName')}
                placeholderTextColor={theme.mutedText}
                selectionColor={theme.primary}
                style={[styles.recipeNameInput, textStyle]}
                value={name}
              />
            </View>
            <FieldError message={visibleError('name')} />
          </View>

          <View style={styles.recipeSection}>
            <Text style={[styles.nutritionSectionTitle, textStyle]}>{t('food.serving')}</Text>
            <View style={[styles.customServing, panel]}>
              <TextInput
                accessibilityLabel={t('add.quantity')}
                inputMode="decimal"
                keyboardType="decimal-pad"
                selectTextOnFocus
                onBlur={() => markVisited('quantity')}
                onChangeText={value => handleQuantityChange(value.replace(',', '.'))}
                placeholder="100"
                placeholderTextColor={theme.mutedText}
                style={[styles.customAmount, textStyle]}
                value={quantity}
              />
              <TextInput
                accessibilityLabel={t('add.unit')}
                autoCapitalize="none"
                selectTextOnFocus
                onBlur={() => markVisited('unit')}
                onChangeText={setUnit}
                placeholder={t('add.unit')}
                placeholderTextColor={theme.mutedText}
                style={[styles.customUnit, { color: theme.primary, borderStartColor: theme.cardBorder }]}
                value={unit}
              />
            </View>
            <FieldError message={visibleError('quantity') ?? visibleError('unit')} />
            {!!unit.trim() && (
              <View style={styles.customPresets}>
                {servingPresets.filter(preset =>
                  (unit.trim().toLowerCase() === 'g' ? [50, 100, 150, 200, 250] : [1, 2, 3]).includes(preset.quantity)
                ).map(preset => {
                  const active = toNumber(quantity) === preset.quantity;
                  return (
                    <Pressable
                      key={preset.label}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={preset.quantity + ' ' + preset.unit}
                      onPress={() => {
                        if (active) return;
                        // Do not populate blank nutrients with fictitious zeros.
                        if (!foodErrors.quantity && nutrients.every(([field]) => !foodErrors[field])) handleServingPreset(preset);
                        else setQuantity(String(preset.quantity));
                      }}
                      style={({ pressed }) => [
                        styles.customPreset,
                        { backgroundColor: active ? theme.actionFill : theme.card, borderColor: active ? theme.actionFill : theme.cardBorder },
                        pressed && styles.buttonPressed,
                      ]}>
                      <Text style={[styles.customPresetText, { color: active ? '#FFFFFF' : theme.primary }]}>{preset.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          <View style={styles.recipeSection}>
            <View style={styles.nutritionHeadingRow}>
              <Text style={[styles.nutritionSectionTitle, textStyle]}>{t('scanProduct.nutritionFacts')}</Text>
              {!!quantity.trim() && !!unit.trim() && (
                <Text style={[styles.customBasis, { color: theme.primary }]}>{quantity} {unit.trim()}</Text>
              )}
            </View>
            <View style={styles.nutritionGrid}>
              {nutrients.map(([field, label, value, update, suffix]) => (
                <NutritionFactsField key={field} mode="customAi" label={label} unit={suffix}
                  value={value} error={visibleError(field)} onBlur={() => markVisited(field)}
                  onChangeText={text => update(text.replace(',', '.'))} />
              ))}
            </View>
          </View>

          {renderMealLabelSelector()}

          <View style={styles.recipeSection}>
            <Pressable accessibilityRole="button" disabled={!canSave} onPress={handleSave}
              style={({ pressed }) => [styles.button, { backgroundColor: canSave ? theme.actionFill : theme.chipBackground }, pressed && styles.buttonPressed]}>
              <Text style={[styles.buttonText, { color: canSave ? '#FFFFFF' : theme.mutedText }]}>
                {isSaving ? t('common.saving') : t('scanMeal.saveToToday')}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={!canSave} onPress={handleSaveCustomFood}
              style={({ pressed }) => [styles.recipeSave, pressed && styles.buttonPressed]}>
              <Ionicons name={appIcons.saveFavorite} size={17} color={canSave ? theme.primary : theme.mutedText} />
              <Text style={[styles.secondaryButtonText, { color: canSave ? theme.primary : theme.mutedText }]}>{t('add.saveToMyFoods')}</Text>
            </Pressable>
          </View>
        </Screen>
      </KeyboardAvoidingView>
    );
  }

  if (detailsOpen) {
    return (
      <KeyboardAvoidingView
        behavior={Platform.select({ ios: 'padding', android: undefined })}
        style={styles.keyboardView}>
        <Screen tint={activeMode === 'customAi' ? theme.purple : undefined}>
          <View style={styles.detailsHeader}>
            <Pressable
              accessibilityRole="button"
              onPress={closeDetails}
              style={({ pressed }) => [
                styles.closeButton,
                { backgroundColor: theme.card },
                pressed && styles.buttonPressed,
              ]}>
              <Text style={[styles.closeButtonText, { color: theme.primary }]}>{isEditing ? t('common.cancel') : t('common.back')}</Text>
            </Pressable>
          </View>

          <View style={[styles.card, surfaceStyle]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <FoodThumbnail
                name={name}
                category={selectedFood?.category}
                source={editingEntry?.source ?? (manualBarcode ? 'barcode' : selectedFood?.source)}
                size={44}
              />
              <Text style={[styles.title, textStyle, { flexShrink: 1 }]}>
                {manualReviewSource === 'aiFoodEstimate' ? t('food.reviewName') : manualMode ? t('add.addCustom') : name}
              </Text>
            </View>
            {!manualMode && selectedFood ? (
              <Text style={[styles.subtitle, mutedTextStyle]}>
                {selectedFood.baseCalories} cal · base serving {selectedFood.baseQuantity}
                {selectedFood.unit}
              </Text>
            ) : manualReviewSource === 'aiFoodEstimate' ? (
              <Text style={[styles.subtitle, mutedTextStyle]}>
                Check and adjust the estimate before saving.
              </Text>
            ) : (
              <Text style={[styles.subtitle, mutedTextStyle]}>{t('food.localHint')}</Text>
            )}

            <View style={styles.field}>
              <Text style={[styles.label, textStyle]}>{t('add.foodName')}</Text>
              <TextInput
                autoCapitalize="words"
                onBlur={() => markVisited('name')}
                onChangeText={setName}
                placeholder="Food name"
                placeholderTextColor="#9A9FA6"
                style={[styles.input, inputStyle, visibleError('name') && styles.inputError]}
                value={name}
              />
              <FieldError message={visibleError('name')} />
            </View>

            {servingPresets.length > 0 ? (
              <View style={styles.field}>
                <Text style={[styles.label, textStyle]}>{t('add.servings')}</Text>
                <View style={styles.presets}>
                  {servingPresets.map((preset) => {
                    const isSelected = toNumber(quantity) === preset.quantity && unit === preset.unit;

                    return (
                      <Pressable
                        accessibilityRole="button"
                        key={`${preset.label}-${preset.quantity}-${preset.unit}`}
                        onPress={() => handleServingPreset(preset)}
                        style={({ pressed }) => [
                          styles.presetButton,
                          activeMode === 'customAi'
                            ? { backgroundColor: isSelected ? theme.actionFill : theme.primarySoft }
                            : isSelected && styles.presetButtonSelected,
                          pressed && styles.buttonPressed,
                        ]}>
                        <Text
                          style={[
                            styles.presetButtonText,
                            activeMode === 'customAi'
                              ? { color: isSelected ? '#FFFFFF' : theme.primary }
                              : isSelected && styles.presetButtonTextSelected,
                          ]}>
                          {preset.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View style={styles.rowFields}>
              <View style={[styles.field, styles.flexField]}>
                <Text style={[styles.label, textStyle]}>{t('add.quantity')}</Text>
                <TextInput
                  inputMode="decimal"
                  keyboardType="decimal-pad"
                  onBlur={() => markVisited('quantity')}
                  onChangeText={handleQuantityChange}
                  placeholder="100"
                  placeholderTextColor="#9A9FA6"
                  style={[
                    styles.input,
                    inputStyle,
                    visibleError('quantity') && styles.inputError,
                  ]}
                  value={quantity}
                />
                <FieldError message={visibleError('quantity')} />
              </View>
              <View style={[styles.field, styles.unitField]}>
                <Text style={[styles.label, textStyle]}>{t('add.unit')}</Text>
                <TextInput
                  autoCapitalize="none"
                  onBlur={() => markVisited('unit')}
                  onChangeText={setUnit}
                  placeholder="g"
                  placeholderTextColor="#9A9FA6"
                  style={[
                    styles.input,
                    inputStyle,
                    visibleError('unit') && styles.inputError,
                  ]}
                  value={unit}
                />
                <FieldError message={visibleError('unit')} />
              </View>
            </View>

            <View style={styles.field}>
                <Text style={[styles.label, textStyle]}>{t('add.calories')}</Text>
              <TextInput
                inputMode="numeric"
                keyboardType="number-pad"
                onBlur={() => markVisited('calories')}
                onChangeText={handleCaloriesChange}
                placeholder="250"
                placeholderTextColor="#9A9FA6"
                style={[
                  styles.input,
                  inputStyle,
                  visibleError('calories') && styles.inputError,
                ]}
                value={calories}
              />
              <FieldError message={visibleError('calories')} />
            </View>

            <View style={styles.macroGrid}>
              <View style={styles.macroField}>
                <Text style={[styles.label, textStyle]}>{t('nutrition.protein')}</Text>
                <TextInput
                  inputMode="decimal"
                  keyboardType="decimal-pad"
                  onBlur={() => markVisited('protein')}
                  onChangeText={setProtein}
                  placeholder="0"
                  placeholderTextColor="#9A9FA6"
                  style={[
                    styles.input,
                    inputStyle,
                    visibleError('protein') && styles.inputError,
                  ]}
                  value={protein}
                />
                <FieldError message={visibleError('protein')} />
              </View>
              <View style={styles.macroField}>
                <Text style={[styles.label, textStyle]}>{t('nutrition.carbs')}</Text>
                <TextInput
                  inputMode="decimal"
                  keyboardType="decimal-pad"
                  onBlur={() => markVisited('carbs')}
                  onChangeText={setCarbs}
                  placeholder="0"
                  placeholderTextColor="#9A9FA6"
                  style={[
                    styles.input,
                    inputStyle,
                    visibleError('carbs') && styles.inputError,
                  ]}
                  value={carbs}
                />
                <FieldError message={visibleError('carbs')} />
              </View>
              <View style={styles.macroField}>
                <Text style={[styles.label, textStyle]}>{t('nutrition.fat')}</Text>
                <TextInput
                  inputMode="decimal"
                  keyboardType="decimal-pad"
                  onBlur={() => markVisited('fat')}
                  onChangeText={setFat}
                  placeholder="0"
                  placeholderTextColor="#9A9FA6"
                  style={[
                    styles.input,
                    inputStyle,
                    visibleError('fat') && styles.inputError,
                  ]}
                  value={fat}
                />
                <FieldError message={visibleError('fat')} />
              </View>
            </View>

            {manualReviewSource === 'aiFoodEstimate' || sugar || salt || saturatedFat ? (
              <View style={styles.macroGrid}>
                {manualReviewSource === 'aiFoodEstimate' || sugar ? (
                  <View style={styles.macroField}>
                    <Text style={[styles.label, textStyle]}>{t('nutrition.sugar')}</Text>
                    <TextInput
                      inputMode="decimal"
                      keyboardType="decimal-pad"
                      onChangeText={setSugar}
                      placeholder="0"
                      placeholderTextColor="#9A9FA6"
                      style={[styles.input, inputStyle]}
                      value={sugar}
                    />
                  </View>
                ) : null}
                {manualReviewSource === 'aiFoodEstimate' || salt ? (
                  <View style={styles.macroField}>
                    <Text style={[styles.label, textStyle]}>{t('nutrition.salt')}</Text>
                    <TextInput
                      inputMode="decimal"
                      keyboardType="decimal-pad"
                      onChangeText={setSalt}
                      placeholder="0"
                      placeholderTextColor="#9A9FA6"
                      style={[styles.input, inputStyle]}
                      value={salt}
                    />
                  </View>
                ) : null}
                {manualReviewSource === 'aiFoodEstimate' || saturatedFat ? (
                  <View style={styles.macroField}>
                    <Text style={[styles.label, textStyle]}>{t('nutrition.saturatedFat')}</Text>
                    <TextInput
                      inputMode="decimal"
                      keyboardType="decimal-pad"
                      onChangeText={setSaturatedFat}
                      placeholder="0"
                      placeholderTextColor="#9A9FA6"
                      style={[styles.input, inputStyle]}
                      value={saturatedFat}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}

            <Text style={styles.macroSummary}>
              P {round(toNumber(protein))}g / C {round(toNumber(carbs))}g / F{' '}
              {round(toNumber(fat))}g
            </Text>

            {renderMealLabelSelector()}

            {manualMode ? (
              <Pressable
                accessibilityRole="button"
                disabled={!hasValidCustomFood}
                onPress={handleSaveCustomFood}
                style={({ pressed }) => [
                  styles.secondaryButton, { backgroundColor: theme.primarySoft },
                  !hasValidCustomFood && styles.buttonDisabled,
                  pressed && hasValidCustomFood ? styles.buttonPressed : null,
                ]}>
                <Text style={[styles.secondaryButtonText, { color: theme.primary }]}>{t('add.saveToMyFoods')}</Text>
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              disabled={!hasValidFood || isSaving}
              onPress={handleSave}
              style={({ pressed }) => [
                styles.button,
                activeMode === 'customAi' && { backgroundColor: theme.actionFill },
                (!hasValidFood || isSaving) && styles.buttonDisabled,
                pressed && hasValidFood ? styles.buttonPressed : null,
              ]}>
                <Text style={styles.buttonText}>
                {isSaving ? t('common.saving') : isEditing ? t('add.saveChanges') : t('add.saveFood')}
              </Text>
            </Pressable>
          </View>
        </Screen>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.select({ ios: 'padding', android: undefined })}
      style={styles.keyboardView}>
      <Screen scroll={false}>
        <FlatList
          contentContainerStyle={styles.listContent}
          data={previewFoods}
          keyExtractor={getFoodKey}
          keyboardDismissMode="none"
          keyboardShouldPersistTaps="always"
          style={styles.list}
          renderItem={renderPremiumFoodResult}
          ListHeaderComponent={
            <View style={styles.addHubStack}>
              <View
                style={[
                  styles.addIntroCard,
                  {
                    backgroundColor: theme.isDark ? theme.card : theme.today.cardBase,
                    borderColor: theme.isDark ? theme.cardBorder : '#F1E4D3',
                    shadowColor: theme.shadow,
                  },
                ]}>
                <AppIllustration name="leaves" size={104} style={[styles.addSprig, { opacity: theme.isDark ? 0.32 : 0.75 }]} />
                <View style={styles.addHubTitleGroup}>
                  <Text style={[styles.addHeroTitle, { color: theme.text }]}>{t('add.title')}</Text>
                  <Text style={[styles.addHeroSubtitle, { color: theme.mutedText }]}>{t('add.subtitle')}</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => openSearchSheet('All', true)}
                  style={({ pressed }) => [
                    styles.searchLauncher,
                    {
                      backgroundColor: theme.inputBackground,
                      borderColor: theme.isDark ? theme.cardBorder : '#EFE1D1',
                      shadowColor: theme.shadow,
                    },
                    pressed && styles.buttonPressed,
                  ]}>
                  <Ionicons color={theme.mutedText} name={appIcons.search} size={19} />
                  <Text style={[styles.searchLauncherText, { color: theme.mutedText }]}>
                    {t('add.searchPlaceholder')}
                  </Text>
                </Pressable>
              </View>
              <View style={styles.categorySection}>
                <ScrollView
                  horizontal
                  contentContainerStyle={styles.categoryRow}
                  keyboardShouldPersistTaps="always"
                  showsHorizontalScrollIndicator={false}>
                  {categories.map((category) => {
                    const isSelected = category === selectedCategory;

                    return (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        key={category}
                        onPress={() => openSearchSheet(category)}
                        style={({ pressed }) => [
                          styles.categoryButton,
                          {
                            backgroundColor: theme.card,
                            borderColor: theme.cardBorder,
                            shadowColor: theme.shadow,
                          },
                          isSelected && { backgroundColor: theme.actionFill, borderColor: theme.actionFill },
                          pressed && styles.buttonPressed,
                        ]}>
                        <CategoryIcon category={category} color={isSelected ? '#FFFFFF' : theme.success} />
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.categoryButtonText,
                            { color: isSelected ? '#FFFFFF' : theme.mutedText },
                          ]}>
                          {category}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View
                style={[
                  styles.addSectionCard,
                  {
                    backgroundColor: 'transparent',
                    borderWidth: 0,
                    elevation: 0,
                    shadowColor: theme.shadow,
                    shadowOpacity: 0,
                  },
                ]}>
                <Text style={[styles.resultsTitle, textStyle]}>{t('add.scanOptions')}</Text>
                <View style={styles.primaryScanGrid}>
                  <AddQuickActionCard
                    artwork="basket-outline"
                    accentColor={theme.today.accentBlue}
                    delay={0}
                    icon={appIcons.barcode}
                    onPress={() => {
                      Keyboard.dismiss();
                      setActiveMode('scan');
                    }}
                    style={styles.quickActionGridCard}
                    subtitle={t('today.tokens', { count: BARCODE_SCAN_COST })}
                    title={t('add.scanProduct')}
                  />
                  <AddQuickActionCard
                    artwork="food-outline"
                    accentColor={theme.success}
                    delay={70}
                    icon={appIcons.camera}
                    onPress={() => {
                      Keyboard.dismiss();
                      setActiveMode('mealPhoto');
                    }}
                    style={styles.quickActionGridCard}
                    subtitle={t('add.photoEstimate')}
                    title={t('add.scanMeal')}
                  />
                  <AddQuickActionCard
                    artwork="pot-steam-outline"
                    accentColor={theme.warning}
                    delay={140}
                    icon={appIcons.meal}
                    onPress={() => {
                      Keyboard.dismiss();
                      openMealAiFlow();
                    }}
                    style={styles.quickActionGridCard}
                    subtitle={t('ai.recipeBuilder')}
                    title={t('add.buildMeal')}
                  />
                  <AddQuickActionCard
                    artwork="notebook-plus-outline"
                    accentColor={theme.purple}
                    delay={210}
                    icon={appIcons.edit}
                    onPress={() => {
                      Keyboard.dismiss();
                      openCustomAiFlow();
                    }}
                    style={styles.quickActionGridCard}
                    subtitle={t('ai.createYourOwn')}
                    title={t('add.addCustom')}
                  />
                </View>
              </View>

              <View style={styles.categoryBlock}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.resultsTitle, textStyle]}>{t('add.recentlyLogged')}</Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => openSearchSheet()}
                    style={({ pressed }) => [styles.viewAllButton, pressed && styles.buttonPressed]}>
                    <Text style={[styles.viewAllText, { color: theme.success }]}>{t('add.viewAll')}</Text>
                    <Ionicons color={theme.success} name={appIcons.chevronForward} size={16} />
                  </Pressable>
                </View>
              </View>
            </View>
          }
        />
        <SearchFoodBottomSheet
          focusSearch={focusSearch}
          categories={categories}
          getFoodKey={getFoodKey}
          isFavorite={(food) => pinnedFoodKeys.includes(getFoodKey(food))}
          onClose={() => closeSearchSheet({ clearSearch: true })}
          onSelectFood={handleSelectFoodFromSearch}
          onToggleFavorite={(food) => togglePinnedFood(getFoodKey(food))}
          results={visibleFoods}
          searchQuery={search}
          selectedCategory={selectedCategory}
          setSearchQuery={setSearch}
          setSelectedCategory={setSelectedCategory}
          title={selectedCategory === 'All' ? t('add.searchFood') : selectedCategory}
          visible={searchSheetVisible}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}

function MealPhotoChoiceGroup({
  label,
  onSelect,
  options,
  selectedValue,
}: {
  label: string;
  onSelect: (value: string) => void;
  options: Array<[string, string]>;
  selectedValue: string;
}) {
  const theme = useAppTheme();

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      <View style={styles.presets}>
        {options.map(([value, optionLabel]) => {
          const isSelected = selectedValue === value;

          return (
            <Pressable
              accessibilityRole="button"
              key={value}
              onPress={() => onSelect(value)}
              style={({ pressed }) => [
                styles.presetButton,
                { backgroundColor: isSelected ? theme.actionFill : theme.chipBackground },
                pressed && styles.buttonPressed,
              ]}>
              <Text
                style={[
                  styles.presetButtonText,
                  { color: isSelected ? '#FFFFFF' : theme.text },
                ]}>
                {optionLabel}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ManualIngredientEditor({ initialName, ingredient, onSave, onCancel }: {
  initialName: string;
  ingredient?: MealIngredient;
  onSave: (ingredient: MealIngredient) => void;
  onCancel: () => void;
}) {
  const theme = addScreenTheme(useAppTheme(), 'meal');
  const { t } = useLanguage();
  const [values, setValues] = useState(() => ({
    name: ingredient?.name ?? initialName,
    quantity: String(ingredient?.quantity ?? 100),
    unit: ingredient?.unit ?? 'g',
    calories: String(ingredient?.calories ?? ''),
    protein: String(ingredient?.protein ?? ''),
    carbs: String(ingredient?.carbs ?? ''),
    fat: String(ingredient?.fat ?? ''),
  }));
  type Field = keyof typeof values;
  const [visited, setVisited] = useState<Partial<Record<Field, boolean>>>({});
  const errors = getFoodFormErrors(values);
  const valid = !hasErrors(errors) && round(toNumber(values.quantity)) > 0;
  const update = (field: Field, value: string) =>
    setValues(current => ({ ...current, [field]: value }));
  const visit = (field: Field) => setVisited(current => ({ ...current, [field]: true }));
  const nutrients = [
    ['calories', t('nutrition.calories'), 'kcal'],
    ['protein', t('nutrition.protein'), 'g'],
    ['carbs', t('nutrition.carbs'), 'g'],
    ['fat', t('nutrition.fat'), 'g'],
  ] as const;

  function save() {
    if (!valid) return;
    const quantity = round(toNumber(values.quantity));
    const calories = Math.round(toNumber(values.calories));
    const protein = round(toNumber(values.protein));
    const carbs = round(toNumber(values.carbs));
    const fat = round(toNumber(values.fat));
    onSave({
      foodId: ingredient?.foodId ?? `custom:manual-${Date.now()}`,
      name: values.name.trim(), unit: values.unit.trim(), quantity, calories, protein, carbs, fat,
      baseQuantity: quantity, baseCalories: calories, baseProtein: protein, baseCarbs: carbs, baseFat: fat,
    });
  }

  return (
    <View style={[styles.recipeEditor, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
      <View style={styles.foodResultHeader}>
        <FoodThumbnail name={values.name} size={34} />
        <TextInput
          accessibilityLabel={t('meal.ingredient')}
          placeholder={t('add.foodName')}
          placeholderTextColor={theme.mutedText}
          autoCapitalize="words"
          value={values.name}
          onChangeText={value => update('name', value)}
          onBlur={() => visit('name')}
          style={[styles.recipeNameInput, { color: theme.text }]}
        />
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.cancel')} onPress={onCancel} style={styles.recipeIcon}>
          <Ionicons name={appIcons.close} size={20} color={theme.mutedText} />
        </Pressable>
      </View>
      <FieldError message={visited.name ? errors.name : null} />
      <View style={styles.rowFields}>
        {(['quantity', 'unit'] as const).map(field => (
          <View key={field} style={[styles.field, field === 'unit' ? styles.unitField : styles.flexField]}>
            <Text style={[styles.label, { color: theme.text }]}>{t('add.' + field)}</Text>
            <TextInput
              accessibilityLabel={t('add.' + field)}
              inputMode={field === 'quantity' ? 'decimal' : 'text'}
              autoCapitalize="none"
              selectTextOnFocus
              value={values[field]}
              onChangeText={value => update(field, field === 'quantity' ? value.replace(',', '.') : value)}
              onBlur={() => visit(field)}
              style={[styles.input, { color: theme.text, backgroundColor: theme.card, borderColor: theme.cardBorder }]}
            />
            <FieldError message={visited[field] ? errors[field] : null} />
          </View>
        ))}
      </View>
      <View style={styles.nutritionHeadingRow}>
        <Text style={[styles.label, { color: theme.text }]}>{t('scanProduct.nutritionFacts')}</Text>
        <Text style={[styles.customBasis, { color: theme.primary }]}>{values.quantity} {values.unit}</Text>
      </View>
      <View style={styles.nutritionGrid}>
        {nutrients.map(([field, label, unit]) => (
          <NutritionFactsField key={field} mode="meal" label={label} unit={unit}
            value={values[field]} error={visited[field] ? errors[field] : null}
            onChangeText={value => update(field, value.replace(',', '.'))} onBlur={() => visit(field)} />
        ))}
      </View>
      <Pressable accessibilityRole="button" disabled={!valid} onPress={save}
        style={({ pressed }) => [styles.button, { backgroundColor: valid ? theme.actionFill : theme.chipBackground }, pressed && styles.buttonPressed]}>
        <Text style={[styles.buttonText, { color: valid ? '#FFFFFF' : theme.mutedText }]}>
          {ingredient ? t('common.save') : t('meal.add')}
        </Text>
      </Pressable>
    </View>
  );
}

function NutritionFactsField({
  mode = 'scan',
  onBlur,
  error,
  label,
  onChangeText,
  required,
  unit,
  value,
  variant = 'half',
}: {
  mode?: 'scan' | 'customAi' | 'meal';
  onBlur?: () => void;
  error?: string | null;
  label: string;
  onChangeText: (value: string) => void;
  required?: boolean;
  unit?: string;
  value: string;
  variant?: 'full' | 'half';
}) {
  const theme = addScreenTheme(useAppTheme(), mode);
  const { t } = useLanguage();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.nutritionField, variant === 'full' ? styles.nutritionFieldFull : styles.nutritionFieldHalf]}>
      <Text style={[styles.nutritionInputLabel, { color: theme.text }]}>
        {label}{required && <Text style={{ color: theme.primary }}> *</Text>}
      </Text>
      <View style={[styles.nutritionInputRow, {
        backgroundColor: error ? theme.warningSoft : theme.card,
        borderColor: error ? theme.warning : focused ? theme.primary : theme.cardBorder,
      }]}>
        <TextInput
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); onBlur?.(); }}
          selectionColor={theme.primary}
          inputMode="decimal"
          keyboardType="decimal-pad"
          onChangeText={onChangeText}
          placeholder={mode === 'customAi' && unit === 'kcal' ? '250' : '0'}
          accessibilityLabel={required ? [label, t('food.required'), unit].join(' ') : [label, unit].join(' ')}
          placeholderTextColor={theme.mutedText}
          style={[styles.nutritionReviewInput, { color: theme.text }]}
          value={value}
        />
        {unit ? <Text style={[styles.nutritionUnitText, { color: theme.mutedText }]}>{unit}</Text> : null}
      </View>
      {mode !== 'scan' && <FieldError message={error} />}
    </View>
  );
}

type ScanProductScreenProps = {
  onAddReviewedProduct: (amount: number) => void;
  onAddScannedProductManually: (barcode: string) => void;
  onBack: () => void;
  onCompleteScannedProduct: (product: IncompleteScannedProduct) => void;
  onDismissReview: () => void;
  onInternetLookup: (barcode: string) => Promise<'found' | 'not_found' | 'error'>;
  onParseNutritionFactsText: () => void;
  onLookupBarcode: (barcode: string) => Promise<BarcodeLookupStatus>;
  restoredFallback: ScanFallbackRestore | null;
  onFallbackRestored: () => void;
  incompleteProduct: IncompleteScannedProduct | null;
  networkErrorBarcode: string | null;
  nutritionFactsBarcode: string | null;
  nutritionFactsImageUri: string | null;
  nutritionFactsText: string;
  nutritionFactsOcrMessage: string | null;
  nutritionFactsStep: NutritionFactsStep;
  nutritionFactsError: string | null;
  isExtractingNutritionText: boolean;
  isSavingNutritionProduct: boolean;
  nutritionServingBasis: NutritionServingBasis;
  nutritionProductName: string;
  nutritionCalories: string;
  nutritionProtein: string;
  nutritionCarbs: string;
  nutritionFat: string;
  nutritionSugar: string;
  nutritionSalt: string;
  nutritionSaturatedFat: string;
  onBeginNutritionFactsScan: (barcode: string) => void;
  onBackToNutritionPaste: () => void;
  onCancelNutritionFacts: () => void;
  onFillNutritionFactsManually: () => void;
  onNutritionLabelImageSelected: (imageUri: string) => Promise<void>;
  onPickNutritionFactsFromGallery: (barcode: string) => Promise<void>;
  onSaveNutritionFactsProduct: () => void;
  parsedNutritionFacts: ParsedNutritionFacts | null;
  pendingFood: FoodDefinition | null;
  setNutritionCalories: (value: string) => void;
  setNutritionCarbs: (value: string) => void;
  setNutritionFactsText: (value: string) => void;
  setNutritionFat: (value: string) => void;
  isSuggestedName: boolean;
  setNutritionProductName: (value: string) => void;
  setNutritionProtein: (value: string) => void;
  setNutritionServingBasis: (value: NutritionServingBasis) => void;
  setNutritionSalt: (value: string) => void;
  setNutritionSaturatedFat: (value: string) => void;
  setNutritionSugar: (value: string) => void;
  onInsufficientTokens: () => void;
};

function ScanProductScreen({
  onAddReviewedProduct,
  onAddScannedProductManually,
  onBack,
  onCompleteScannedProduct,
  onDismissReview,
  onInternetLookup,
  onParseNutritionFactsText,
  onLookupBarcode,
  restoredFallback,
  onFallbackRestored,
  incompleteProduct,
  networkErrorBarcode,
  nutritionFactsBarcode,
  nutritionFactsImageUri,
  nutritionFactsText,
  nutritionFactsOcrMessage,
  nutritionFactsStep,
  nutritionFactsError,
  isExtractingNutritionText,
  isSavingNutritionProduct,
  nutritionServingBasis,
  nutritionProductName,
  nutritionCalories,
  nutritionProtein,
  nutritionCarbs,
  nutritionFat,
  nutritionSugar,
  nutritionSalt,
  nutritionSaturatedFat,
  onBeginNutritionFactsScan,
  onBackToNutritionPaste,
  onCancelNutritionFacts,
  onFillNutritionFactsManually,
  onNutritionLabelImageSelected,
  onPickNutritionFactsFromGallery,
  onSaveNutritionFactsProduct,
  parsedNutritionFacts,
  pendingFood,
  setNutritionCalories,
  setNutritionCarbs,
  setNutritionFactsText,
  setNutritionFat,
  isSuggestedName,
  setNutritionProductName,
  setNutritionProtein,
  setNutritionServingBasis,
  setNutritionSalt,
  setNutritionSaturatedFat,
  setNutritionSugar,
  onInsufficientTokens,
}: ScanProductScreenProps) {
  const theme = addScreenTheme(useAppTheme(), 'scan');
  const { t } = useLanguage();
  const [permission, requestPermission] = useCameraPermissions();
  const { canSpendTokens, spendTokens, walletReady } = useTokens();
  const isFocused = useIsFocused();
  const scanLocked = useRef(false);
  const [portion, setPortion] = useState<string | null>(null);
  const basis = pendingFood?.baseQuantity ?? (nutritionServingBasis === 'serving' ? 1 : 100);
  const portionUnit = pendingFood?.unit ?? (nutritionServingBasis === '100ml' ? 'ml' : nutritionServingBasis === 'serving' ? 'serving' : 'g');
  const portionText = portion ?? String(basis);
  const amount = parseReviewNumber(portionText);
  const validPortion = amount !== null && amount > 0 && /^\d{1,6}(?:[.,]\d)?$/.test(portionText.trim());
  const baseCalories = pendingFood?.baseCalories ?? parseReviewNumber(nutritionCalories);
  const nameInput = useRef<TextInput>(null);
  const cameraRef = useRef<CameraView>(null);
  const [currentStep, setCurrentStep] = useState<ScanProductStep>('barcodeScanner');
  const [previousStep, setPreviousStep] = useState<ScanProductStep | null>(null);
  const [fallbackContext, setFallbackContext] = useState<BarcodeFallbackContext | null>(null);
  const [scanMode, setScanMode] = useState<ScanMode>('barcode');
  const [scannedValue, setScannedValue] = useState<string | null>(null);
  const [notFoundValue, setNotFoundValue] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [isInternetLookingUp, setIsInternetLookingUp] = useState(false);
  const [onlineLookupMessage, setOnlineLookupMessage] = useState<string | null>(null);
  const [isCapturingNutritionLabel, setIsCapturingNutritionLabel] = useState(false);
  const [cameraPreviewLayout, setCameraPreviewLayout] = useState<LayoutRect | null>(null);
  const [nutritionFrameLayout, setNutritionFrameLayout] = useState<LayoutRect | null>(null);
  const nutritionReviewMissingFields = [
    !nutritionProductName.trim() ? 'product name' : null,
    !nutritionFactsBarcode ? 'barcode' : null,
    !isReviewNumberInRange(nutritionCalories, 0, 1000) ? 'calories' : null,
    !isReviewNumberInRange(nutritionProtein, 0, 100) ? 'protein' : null,
    !isReviewNumberInRange(nutritionCarbs, 0, 100) ? 'carbs' : null,
    !isReviewNumberInRange(nutritionFat, 0, 100) ? 'fat' : null,
  ].filter((field): field is string => Boolean(field));
  const isNutritionReviewSaveEnabled =
    nutritionFactsStep === 'review' &&
    nutritionReviewMissingFields.length === 0 &&
    validPortion &&
    !isSavingNutritionProduct;
  const hasEnoughNutritionTextToParse = nutritionFactsText.trim().length >= 5;
  const hasCapturedNutritionImage = Boolean(nutritionFactsImageUri);
  const unresolvedScannedBarcode =
    currentStep === 'barcodeFallback' &&
    scannedValue &&
    !pendingFood &&
    !incompleteProduct &&
    !networkErrorBarcode &&
    !notFoundValue &&
    !nutritionFactsBarcode &&
    !isLookingUp
      ? scannedValue
      : null;
  const barcodeFallbackValue = notFoundValue ?? unresolvedScannedBarcode;
  const isBarcodeScannerStep = currentStep === 'barcodeScanner';
  const isBarcodeFallbackStep = currentStep === 'barcodeFallback';
  const isNutritionFactsScannerStep = currentStep === 'nutritionFactsScanner';
  const isNutritionReviewStep = currentStep === 'nutritionReview';
  const shouldShowBarcodeFallback =
    isBarcodeFallbackStep &&
    Boolean(barcodeFallbackValue) &&
    fallbackContext?.type !== 'incompleteProduct' &&
    !pendingFood &&
    !incompleteProduct &&
    !networkErrorBarcode &&
    !isLookingUp;
  const incompleteFallbackProduct =
    incompleteProduct ?? (fallbackContext?.type === 'incompleteProduct' ? fallbackContext.product : null);
  const shouldShowIncompleteFallback = isBarcodeFallbackStep && Boolean(incompleteFallbackProduct) && !isLookingUp;
  const shouldShowNetworkFallback =
    isBarcodeFallbackStep &&
    fallbackContext?.type !== 'incompleteProduct' &&
    Boolean(networkErrorBarcode) &&
    !isLookingUp;
  const shouldShowNutritionReviewSection =
    isNutritionReviewStep &&
    Boolean(nutritionFactsBarcode) &&
    hasCapturedNutritionImage &&
    nutritionFactsStep === 'review';
  const shouldShowNutritionFallbackSection =
    isNutritionReviewStep &&
    Boolean(nutritionFactsBarcode) &&
    hasCapturedNutritionImage &&
    nutritionFactsStep !== 'review';
  const shouldShowNutritionReadSection = shouldShowNutritionReviewSection || shouldShowNutritionFallbackSection;
  const shouldShowCamera = isBarcodeScannerStep || isNutritionFactsScannerStep;
  const shouldShowBarcodeCamera = isBarcodeScannerStep;
  const shouldShowNutritionFactsCamera = isNutritionFactsScannerStep;
  const servingInput = (
    <TextInput
      accessibilityLabel={t(pendingFood ? 'scanProduct.portion' : 'nutrition.servingBasis') + ' (' + portionUnit + ')'}
      keyboardType="decimal-pad"
      inputMode="decimal"
      selectTextOnFocus
      value={portionText}
      onChangeText={setPortion}
      style={[styles.portionValue, { color: theme.primary, backgroundColor: theme.primarySoft }]}
    />
  );
  const servingCalories = validPortion && baseCalories !== null && basis > 0 ? (
    <Text style={[styles.portionLabel, { color: theme.primary }]}>
      {Math.round(baseCalories * amount / basis)} kcal
    </Text>
  ) : null;
  const servingError = !validPortion && (
    <Text style={{ color: theme.danger }}>{t('scanProduct.invalidPortion')}</Text>
  );
  const factsBasis = nutritionServingBasis === '100g' ? t('nutrition.per100g')
    : nutritionServingBasis === '100ml' ? t('nutrition.per100ml') : t('nutrition.perServing');

  const scanProductHeader = (() => {
    if (isBarcodeScannerStep) {
      return {
        title: t('scanProduct.title'),
        subtitle: t('scanProduct.scanCost', { count: BARCODE_SCAN_COST }),
      };
    }

    if (isBarcodeFallbackStep) {
      if (fallbackContext?.type === 'incompleteProduct' || incompleteFallbackProduct) {
        return {
          title: 'Product needs details',
          subtitle: 'We found the product, but nutrition values are missing or invalid.',
        };
      }

      return {
        title: t('scanProduct.productNotFound'),
        subtitle: 'Choose another way to add this product.',
      };
    }

    if (isNutritionFactsScannerStep) {
      return {
        title: t('scanProduct.scanNutritionFacts'),
        subtitle: 'Place the nutrition table inside the frame.',
      };
    }

    if (shouldShowNutritionFallbackSection) {
      return {
        title: 'Read nutrition label',
        subtitle: 'Try again or add the values manually.',
      };
    }

    if (isNutritionReviewStep) {
      return {
        title: t('scanProduct.reviewNutrition'),
        subtitle: pendingFood ? t('meal.scale') : t('scanProduct.checkValuesBeforeSaving'),
      };
    }

    return {
      title: t('scanProduct.title'),
      subtitle: t('scanProduct.scanCost', { count: BARCODE_SCAN_COST }),
    };
  })();

  useEffect(() => {
    if (!restoredFallback) {
      return;
    }

    setScanMode('barcode');
    setScannedValue(restoredFallback.barcode);
    setNotFoundValue(restoredFallback.barcode);
    setIsLookingUp(false);
    setIsInternetLookingUp(false);
    setOnlineLookupMessage(null);
    setCurrentStep('barcodeFallback');
    onFallbackRestored();
  }, [onFallbackRestored, restoredFallback]);

  useEffect(() => {
    if (nutritionFactsBarcode && hasCapturedNutritionImage) {
      setCurrentStep('nutritionReview');
      setScanMode('nutritionLabel');
      return;
    }

    if (currentStep === 'nutritionFactsScanner') {
      setScanMode('nutritionLabel');
      return;
    }

    if (pendingFood) {
      setFallbackContext(null);
      setPreviousStep(null);
      setCurrentStep('nutritionReview');
      setScanMode('barcode');
      return;
    }

    if (incompleteProduct) {
      setFallbackContext({ type: 'incompleteProduct', product: incompleteProduct });
      setPreviousStep(null);
      setCurrentStep('barcodeFallback');
      setScanMode('barcode');
      return;
    }

    if (networkErrorBarcode) {
      setFallbackContext({ type: 'notFound', barcode: networkErrorBarcode });
      setPreviousStep(null);
      setCurrentStep('barcodeFallback');
      setScanMode('barcode');
      return;
    }

    if (
      currentStep === 'barcodeFallback' &&
      !isLookingUp &&
      !barcodeFallbackValue &&
      !incompleteProduct &&
      !networkErrorBarcode
    ) {
      setCurrentStep('barcodeScanner');
      setScanMode('barcode');
      setScannedValue(null);
      return;
    }

    if (
      currentStep === 'nutritionReview' &&
      !isLookingUp &&
      !pendingFood &&
      !(nutritionFactsBarcode && hasCapturedNutritionImage)
    ) {
      setCurrentStep('barcodeScanner');
      setScanMode('barcode');
      setScannedValue(null);
    }
  }, [
    barcodeFallbackValue,
    currentStep,
    hasCapturedNutritionImage,
    incompleteProduct,
    isLookingUp,
    networkErrorBarcode,
    nutritionFactsBarcode,
    pendingFood,
  ]);

  async function handleBarcodeScanned(result: BarcodeScanningResult) {
    const barcode = result.data.trim();
    if (!barcode || !isFocused || !walletReady || scanLocked.current || scannedValue || isLookingUp) return;

    // Lock synchronously before awaiting the wallet. Camera callbacks can arrive in bursts.
    scanLocked.current = true;
    if (!canSpendTokens(BARCODE_SCAN_COST)) {
      onBack();
      onInsufficientTokens();
      return;
    }
    setIsLookingUp(true);
    const paid = await spendTokens(BARCODE_SCAN_COST, 'scan_food');
    if (!paid) {
      setIsLookingUp(false);
      onBack();
      Alert.alert(t('settings.walletUnavailable'));
      return;
    }

    setScannedValue(barcode);
    setNotFoundValue(null);
    setOnlineLookupMessage(null);

    try {
      const status = await onLookupBarcode(barcode);

      if (status === 'found') {
        setFallbackContext(null);
        setPreviousStep(null);
        setCurrentStep('nutritionReview');
      } else {
        if (status === 'not_found') {
          setNotFoundValue(barcode);
          setFallbackContext({ type: 'notFound', barcode });
        }
        setCurrentStep('barcodeFallback');
      }
    } catch {
      setNotFoundValue(barcode);
      setFallbackContext({ type: 'notFound', barcode });
      setCurrentStep('barcodeFallback');
    } finally {
      setIsLookingUp(false);
    }
  }

  function resetBarcodeScanState() {
    scanLocked.current = false;
    setPortion(null);
    setCurrentStep('barcodeScanner');
    setPreviousStep(null);
    setFallbackContext(null);
    setScanMode('barcode');
    setScannedValue(null);
    setNotFoundValue(null);
    setIsLookingUp(false);
    setIsInternetLookingUp(false);
    setOnlineLookupMessage(null);
    onDismissReview();
    onCancelNutritionFacts();
  }

  function handleScanAgain() {
    resetBarcodeScanState();
  }

  function handleStartNutritionFactsScan(barcode: string) {
    setPreviousStep(currentStep);
    setCurrentStep('nutritionFactsScanner');
    setScanMode('nutritionLabel');
    setIsLookingUp(false);
    setIsInternetLookingUp(false);
    setOnlineLookupMessage(null);
    onBeginNutritionFactsScan(barcode);
  }

  function getImageSize(imageUri: string) {
    return new Promise<{ width: number; height: number }>((resolve, reject) => {
      Image.getSize(
        imageUri,
        (width, height) => resolve({ width, height }),
        (error) => reject(error),
      );
    });
  }

  async function handleCaptureNutritionLabel() {
    if (!cameraRef.current || isCapturingNutritionLabel) {
      return;
    }

    setIsCapturingNutritionLabel(true);

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        skipProcessing: true,
      });

      if (!photo?.uri) {
        throw new Error('Could not capture nutrition label image.');
      }

      let imageUri = photo.uri;

      try {
        const photoSize =
          photo.width && photo.height
            ? { width: photo.width, height: photo.height }
            : await getImageSize(photo.uri);

        if (!cameraPreviewLayout || !nutritionFrameLayout) {
          throw new Error('Nutrition crop layout is not ready.');
        }

        imageUri = await cropCameraImageToFrame({
          imageUri: photo.uri,
          imageWidth: photoSize.width,
          imageHeight: photoSize.height,
          previewWidth: cameraPreviewLayout.width,
          previewHeight: cameraPreviewLayout.height,
          frameX: nutritionFrameLayout.x,
          frameY: nutritionFrameLayout.y,
          frameWidth: nutritionFrameLayout.width,
          frameHeight: nutritionFrameLayout.height,
        });
      } catch (error) {
        console.error('Nutrition label crop failed', error);
      }

      await onNutritionLabelImageSelected(imageUri);
    } catch (error) {
      console.error('Nutrition label capture failed', error);
      Alert.alert('Could not capture label', 'Try again or pick a label from your gallery.');
    } finally {
      setIsCapturingNutritionLabel(false);
    }
  }

  function handleBackToBarcodeScan() {
    if (previousStep === 'barcodeFallback' && fallbackContext) {
      setCurrentStep('barcodeFallback');
      setPreviousStep(null);
      setScanMode('barcode');
      onCancelNutritionFacts();
      return;
    }

    onCancelNutritionFacts();
    onBack();
  }

  function handleNotNow() {
    onBack();
  }

  function handleScanProductBack() {
    if (isLookingUp) return;
    if (currentStep === 'nutritionFactsScanner' && previousStep === 'barcodeFallback' && fallbackContext) {
      setCurrentStep('barcodeFallback');
      setPreviousStep(null);
      setScanMode('barcode');
      onCancelNutritionFacts();
      return;
    }

    onCancelNutritionFacts();
    onBack();
  }

  async function handleTryAgain() {
    const barcode = networkErrorBarcode ?? scannedValue;

    if (!barcode) {
      handleScanAgain();
      return;
    }

    setIsLookingUp(true);
    setNotFoundValue(null);
    setOnlineLookupMessage(null);

    try {
      const status = await onLookupBarcode(barcode);

      if (status === 'found') {
        setFallbackContext(null);
        setPreviousStep(null);
        setCurrentStep('nutritionReview');
      } else {
        if (status === 'not_found') {
          setNotFoundValue(barcode);
          setFallbackContext({ type: 'notFound', barcode });
        }
        setCurrentStep('barcodeFallback');
      }
    } catch {
      setNotFoundValue(barcode);
      setFallbackContext({ type: 'notFound', barcode });
      setCurrentStep('barcodeFallback');
    } finally {
      setIsLookingUp(false);
    }
  }

  async function handleInternetLookup() {
    const barcode = notFoundValue ?? networkErrorBarcode ?? scannedValue;

    if (!barcode || isInternetLookingUp) {
      return;
    }

    setIsInternetLookingUp(true);
    setOnlineLookupMessage(null);

    try {
      const status = await onInternetLookup(barcode);

      if (status === 'found') {
        setNotFoundValue(null);
        setCurrentStep('nutritionReview');
      } else if (status === 'not_found') {
        setOnlineLookupMessage(t('barcode.productNotFoundOnline'));
      } else {
        setOnlineLookupMessage(t('barcode.lookupFailed'));
      }
    } finally {
      setIsInternetLookingUp(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.select({ ios: 'padding', android: undefined })}
      style={styles.keyboardView}>
      <Screen scroll={false} tint={theme.today.accentBlue}>
        <View style={styles.scanProductScreen}>
          <View style={styles.scanFixedHeader}>
            <View style={styles.scanHeaderTopRow}>
              <Pressable
                accessibilityRole="button"
                onPress={handleScanProductBack}
                style={({ pressed }) => [styles.scanBackButton, pressed && styles.buttonPressed]}>
                <Ionicons name={appIcons.chevronBack} size={16} color={theme.primary} />
                <Text style={[styles.scanBackText, { color: theme.primary }]}>{t('common.back')}</Text>
              </Pressable>
              <TokenPill />
            </View>
            <View style={styles.scanHeaderTextBlock}>
              <Text style={[styles.scanHeaderTitle, { color: theme.text }]}>{scanProductHeader.title}</Text>
              <Text style={[styles.scanHeaderSubtitle, { color: theme.mutedText }]}>
                {scanProductHeader.subtitle}
              </Text>
            </View>
          </View>

          <ScrollView
            contentContainerStyle={styles.scanProductScrollContent}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>

          {!shouldShowCamera ? null : !permission ? (
            <Text style={[styles.foodResultMeta, { color: theme.mutedText }]}>{t('scanProduct.checkingPermission')}</Text>
          ) : !permission.granted ? (
            <View style={[styles.manualPrompt, { backgroundColor: theme.cardAlt }]}>
              <Text style={[styles.manualPromptText, { color: theme.text }]}>{t('scanProduct.cameraPermissionRequired')}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={requestPermission}
                style={({ pressed }) => [styles.manualButton, { backgroundColor: theme.actionFill }, pressed && styles.buttonPressed]}>
                <Text style={styles.manualButtonText}>{t('scanProduct.allowCamera')}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View
                onLayout={(event) => setCameraPreviewLayout(event.nativeEvent.layout)}
                style={[styles.cameraContainer, { shadowColor: theme.shadow }]}>
                <CameraView
                  ref={cameraRef}
                  barcodeScannerSettings={{
                    barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'],
                  }}
                  onBarcodeScanned={
                    isFocused && walletReady && shouldShowBarcodeCamera && !scannedValue ? handleBarcodeScanned : undefined
                  }
                  style={styles.camera}
                />
                <View style={styles.cameraDimOverlay} />
                {shouldShowBarcodeCamera ? (
                  <View style={styles.barcodeCameraOverlay}>
                    <View style={styles.barcodeFrame}>
                      <View style={[styles.barcodeFrameCorner, styles.barcodeCornerTopLeft]} />
                      <View style={[styles.barcodeFrameCorner, styles.barcodeCornerTopRight]} />
                      <View style={[styles.barcodeFrameCorner, styles.barcodeCornerBottomLeft]} />
                      <View style={[styles.barcodeFrameCorner, styles.barcodeCornerBottomRight]} />
                      <View style={styles.barcodePill}>
                        <Ionicons name={appIcons.barcode} size={15} color="#FFFFFF" />
                        <Text style={styles.barcodePillText}>Barcode</Text>
                      </View>
                    </View>
                    <Text style={styles.barcodeHelperText}>Place the barcode inside the frame</Text>
                  </View>
                ) : null}
                {shouldShowNutritionFactsCamera ? (
                  <View style={styles.nutritionCameraOverlay}>
                    <View
                      onLayout={(event) => setNutritionFrameLayout(event.nativeEvent.layout)}
                      style={styles.nutritionFrame}>
                      <View style={[styles.frameCorner, styles.frameCornerTopLeft]} />
                      <View style={[styles.frameCorner, styles.frameCornerTopRight]} />
                      <View style={[styles.frameCorner, styles.frameCornerBottomLeft]} />
                      <View style={[styles.frameCorner, styles.frameCornerBottomRight]} />
                      <View style={styles.nutritionFramePill}>
                        <Ionicons name={appIcons.document} size={14} color="#FFFFFF" />
                        <Text style={styles.nutritionFrameText}>{t('scanProduct.nutritionFacts')}</Text>
                      </View>
                    </View>
                  </View>
                ) : null}
              </View>

              {shouldShowNutritionFactsCamera ? (
                <View style={styles.captureLabelSection}>
                  <View style={styles.captureInstructionRow}>
                    <View style={[styles.captureInstructionIcon, { backgroundColor: theme.primary + '18' }]}>
                      <Ionicons name={appIcons.ai} size={15} color={theme.primary} />
                    </View>
                    <Text style={[styles.captureInstructionText, { color: theme.mutedText }]}>
                      {t('scanProduct.labelFrameTip')}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    disabled={isCapturingNutritionLabel || isExtractingNutritionText}
                    onPress={handleCaptureNutritionLabel}
                    style={({ pressed }) => [
                      styles.capturePrimaryButton,
                      { backgroundColor: theme.actionFill, shadowColor: theme.actionFill },
                      (isCapturingNutritionLabel || isExtractingNutritionText) && styles.buttonDisabled,
                      pressed && styles.buttonPressed,
                    ]}>
                    <Ionicons name={appIcons.camera} size={18} color="#FFFFFF" />
                    <Text style={styles.capturePrimaryButtonText}>
                      {isCapturingNutritionLabel || isExtractingNutritionText
                        ? t('scanProduct.readingNutritionLabel')
                        : t('scanProduct.captureNutritionLabel')}
                    </Text>
                  </Pressable>
                  <View style={styles.captureSecondaryRow}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        const barcode = nutritionFactsBarcode ?? notFoundValue ?? incompleteProduct?.barcode;

                        if (barcode) {
                          void onPickNutritionFactsFromGallery(barcode);
                        }
                      }}
                      style={({ pressed }) => [
                        styles.captureSecondaryButton,
                        { backgroundColor: theme.cardAlt },
                        pressed && styles.buttonPressed,
                      ]}>
                      <Text style={[styles.captureSecondaryText, { color: theme.text }]}>
                        {t('scanProduct.pickLabelFromGallery')}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleBackToBarcodeScan}
                      style={({ pressed }) => [
                        styles.captureSecondaryButton,
                        { backgroundColor: theme.cardAlt },
                        pressed && styles.buttonPressed,
                      ]}>
                      <Text style={[styles.captureSecondaryText, { color: theme.text }]}>
                        {t('scanProduct.backToBarcode')}
                      </Text>
                    </Pressable>
                  </View>
                  <View style={[styles.captureTipsRow, { backgroundColor: theme.primary + '0F' }]}>
                    {[
                      ['sunny-outline', 'Good lighting'],
                      ['resize-outline', 'Keep text flat'],
                      ['eye-off-outline', 'Avoid glare'],
                    ].map(([icon, label]) => (
                      <View key={label} style={styles.captureTipChip}>
                        <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={13} color={theme.primary} />
                        <Text style={[styles.captureTipText, { color: theme.text }]}>{label}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </>
          )}

          {isLookingUp ? (
            <View style={[styles.manualPrompt, { backgroundColor: theme.cardAlt }]}>
              <Text style={[styles.manualPromptText, { color: theme.text }]}>{t('scanProduct.lookingUpProduct')}</Text>
              <Text style={[styles.foodResultMeta, { color: theme.mutedText }]}>{t('scanProduct.checkingCacheAndOff')}</Text>
            </View>
          ) : null}

          {isNutritionReviewStep && pendingFood && !isLookingUp ? (
            <>
              <View style={[styles.portionControl, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
                <Text style={[styles.portionLabel, { color: theme.text }]}>{t('scanProduct.portion')}</Text>
                <View style={[styles.portionInput, { backgroundColor: theme.primarySoft }]}>
                  {servingInput}
                  <Text style={{ color: theme.primary }}>{portionUnit}</Text>
                </View>
                {servingCalories}
                {servingError}
              </View>
              <ProductRatingCard
                food={pendingFood}
                onAddToToday={() => {
                  if (validPortion) onAddReviewedProduct(amount);
                  else Alert.alert(t('scanProduct.invalidPortion'));
                }}
                onDismiss={handleNotNow}
              />
            </>
          ) : null}

          {shouldShowIncompleteFallback && incompleteFallbackProduct ? (
            <View style={[styles.scanFallbackPanel, { backgroundColor: theme.primarySoft }]}>
              <View style={styles.scanFallbackHeaderRow}>
                <View style={[styles.scanFallbackIcon, { backgroundColor: theme.primary + '1F' }]}>
                  <Ionicons name={appIcons.confirmed} size={22} color={theme.primary} />
                </View>
                <View style={styles.scanFallbackTextBlock}>
                  <Text style={[styles.scanFallbackBadge, { color: theme.primary }]}>PRODUCT FOUND</Text>
                </View>
              </View>
              <Text style={[styles.scanFallbackProductName, { color: theme.text }]}>
                {incompleteFallbackProduct.name}
                {incompleteFallbackProduct.brand ? ` - ${incompleteFallbackProduct.brand}` : ''}
              </Text>
              <View style={[styles.scanBarcodePill, { backgroundColor: theme.cardAlt }]}>
                <Ionicons name={appIcons.barcode} size={14} color={theme.mutedText} />
                <Text style={[styles.scanBarcodePillText, { color: theme.mutedText }]}>
                  {t('scanProduct.barcode', { barcode: incompleteFallbackProduct.barcode })}
                </Text>
              </View>
              <View style={[styles.scanFallbackReason, { backgroundColor: theme.background }]}>
                <Text style={[styles.scanFallbackReasonTitle, { color: theme.text }]}>
                  Some nutrition data is missing.
                </Text>
                <Text style={[styles.scanFallbackReasonText, { color: theme.mutedText }]}>
                  {incompleteFallbackProduct.validation.reason}
                </Text>
              </View>
              <Text style={[styles.scanFallbackSubtitle, { color: theme.mutedText }]}>
                We found this product, but nutrition values are missing or invalid.
              </Text>
              <View style={styles.scanFallbackActions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={nutritionFactsStep === 'loading' || isExtractingNutritionText}
                  onPress={() => handleStartNutritionFactsScan(incompleteFallbackProduct.barcode)}
                  style={({ pressed }) => [
                    styles.scanPrimaryAction,
                    { backgroundColor: theme.actionFill, shadowColor: theme.actionFill },
                    (nutritionFactsStep === 'loading' || isExtractingNutritionText) && styles.buttonDisabled,
                    pressed && styles.buttonPressed,
                  ]}>
                  <Ionicons name={appIcons.document} size={18} color="#FFFFFF" />
                  <Text style={styles.scanPrimaryActionText}>{t('scanProduct.scanNutritionFacts')}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onCompleteScannedProduct(incompleteFallbackProduct)}
                  style={({ pressed }) => [
                    styles.scanSecondaryAction,
                    { backgroundColor: theme.cardAlt },
                    pressed && styles.buttonPressed,
                  ]}>
                  <Ionicons name={appIcons.edit} size={17} color={theme.text} />
                  <Text style={[styles.scanSecondaryActionText, { color: theme.text }]}>
                    {t('scanProduct.addManually')}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleScanAgain}
                  style={({ pressed }) => [styles.scanTertiaryAction, pressed && styles.buttonPressed]}>
                  <Ionicons name={appIcons.retry} size={17} color={theme.primary} />
                  <Text style={[styles.scanTertiaryActionText, { color: theme.primary }]}>
                    {t('scanProduct.scanAgain')}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {shouldShowNetworkFallback && networkErrorBarcode ? (
            <View style={[styles.scanFallbackPanel, { backgroundColor: theme.isDark ? '#261E16' : '#FFF8EA' }]}>
              <View style={styles.scanFallbackHeaderRow}>
                <View style={[styles.scanFallbackIcon, { backgroundColor: theme.warning + '22' }]}>
                  <Ionicons name={appIcons.error} size={22} color={theme.warning} />
                </View>
                <View style={styles.scanFallbackTextBlock}>
                  <Text style={[styles.scanFallbackBadge, { color: theme.warning }]}>LOOKUP ISSUE</Text>
                </View>
              </View>
              <Text style={[styles.scanFallbackSubtitle, { color: theme.mutedText }]}>
                We could not match this barcode in the local food database.
              </Text>
              <View style={[styles.scanBarcodePill, { backgroundColor: theme.cardAlt }]}>
                <Ionicons name={appIcons.barcode} size={14} color={theme.mutedText} />
                <Text style={[styles.scanBarcodePillText, { color: theme.mutedText }]}>
                  {t('scanProduct.barcode', { barcode: networkErrorBarcode })}
                </Text>
              </View>
              {onlineLookupMessage ? (
                <Text style={[styles.scanFallbackReasonText, { color: theme.warning }]}>{onlineLookupMessage}</Text>
              ) : null}
              <View style={styles.scanFallbackActions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={nutritionFactsStep === 'loading' || isExtractingNutritionText}
                  onPress={() => handleStartNutritionFactsScan(networkErrorBarcode)}
                  style={({ pressed }) => [
                    styles.scanPrimaryAction,
                    { backgroundColor: theme.actionFill, shadowColor: theme.actionFill },
                    (nutritionFactsStep === 'loading' || isExtractingNutritionText) && styles.buttonDisabled,
                    pressed && styles.buttonPressed,
                  ]}>
                  <Ionicons name={appIcons.document} size={18} color="#FFFFFF" />
                  <Text style={styles.scanPrimaryActionText}>{t('scanProduct.scanNutritionFacts')}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onAddScannedProductManually(networkErrorBarcode)}
                  style={({ pressed }) => [
                    styles.scanSecondaryAction,
                    { backgroundColor: theme.cardAlt },
                    pressed && styles.buttonPressed,
                  ]}>
                  <Ionicons name={appIcons.edit} size={17} color={theme.text} />
                  <Text style={[styles.scanSecondaryActionText, { color: theme.text }]}>
                    {t('scanProduct.addManually')}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleScanAgain}
                  style={({ pressed }) => [styles.scanTertiaryAction, pressed && styles.buttonPressed]}>
                  <Ionicons name={appIcons.retry} size={17} color={theme.primary} />
                  <Text style={[styles.scanTertiaryActionText, { color: theme.primary }]}>
                    {t('scanProduct.scanAgain')}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {shouldShowBarcodeFallback && barcodeFallbackValue ? (
            <View style={[styles.scanFallbackPanel, { backgroundColor: theme.isDark ? '#261E16' : '#FFF8EA' }]}>
              <View style={styles.scanFallbackHeaderRow}>
                <View style={[styles.scanFallbackIcon, { backgroundColor: theme.warning + '22' }]}>
                  <Ionicons name={appIcons.searchOutline} size={22} color={theme.warning} />
                </View>
                <View style={styles.scanFallbackTextBlock}>
                  <Text style={[styles.scanFallbackBadge, { color: theme.warning }]}>NOT IN DATABASE</Text>
                </View>
              </View>
              <Text style={[styles.scanFallbackSubtitle, { color: theme.mutedText }]}>
                We could not match this barcode in the local food database.
              </Text>
              <View style={[styles.scanBarcodePill, { backgroundColor: theme.cardAlt }]}>
                <Ionicons name={appIcons.barcode} size={14} color={theme.mutedText} />
                <Text style={[styles.scanBarcodePillText, { color: theme.mutedText }]}>
                  {t('scanProduct.barcode', { barcode: barcodeFallbackValue })}
                </Text>
              </View>
              {onlineLookupMessage ? (
                <Text style={[styles.scanFallbackReasonText, { color: theme.warning }]}>{onlineLookupMessage}</Text>
              ) : null}
              <View style={styles.scanFallbackActions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={nutritionFactsStep === 'loading' || isExtractingNutritionText}
                  onPress={() => handleStartNutritionFactsScan(barcodeFallbackValue)}
                  style={({ pressed }) => [
                    styles.scanPrimaryAction,
                    { backgroundColor: theme.actionFill, shadowColor: theme.actionFill },
                    (nutritionFactsStep === 'loading' || isExtractingNutritionText) && styles.buttonDisabled,
                    pressed && styles.buttonPressed,
                  ]}>
                  <Ionicons name={appIcons.document} size={18} color="#FFFFFF" />
                  <Text style={styles.scanPrimaryActionText}>
                    {nutritionFactsStep === 'loading' || isExtractingNutritionText
                      ? 'Reading nutrition label...'
                      : t('scanProduct.scanNutritionFacts')}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onAddScannedProductManually(barcodeFallbackValue)}
                  style={({ pressed }) => [
                    styles.scanSecondaryAction,
                    { backgroundColor: theme.cardAlt },
                    pressed && styles.buttonPressed,
                  ]}>
                  <Ionicons name={appIcons.edit} size={17} color={theme.text} />
                  <Text style={[styles.scanSecondaryActionText, { color: theme.text }]}>
                    {t('scanProduct.addManually')}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleScanAgain}
                  style={({ pressed }) => [styles.scanTertiaryAction, pressed && styles.buttonPressed]}>
                  <Ionicons name={appIcons.retry} size={17} color={theme.primary} />
                  <Text style={[styles.scanTertiaryActionText, { color: theme.primary }]}>
                    {t('scanProduct.scanAgain')}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {shouldShowNutritionReadSection && nutritionFactsBarcode ? (
            <View style={nutritionFactsStep === 'review' ? styles.nutritionFlow : styles.nutritionReadFlow}>
              {nutritionFactsStep === 'review' ? (
                <>
                  <View style={[styles.nutritionSummaryCard, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
                    {nutritionFactsImageUri ? (
                      <Image source={{ uri: nutritionFactsImageUri }} style={styles.nutritionThumbnail} />
                    ) : (
                      <Ionicons name={appIcons.barcode} size={32} color={theme.primary} />
                    )}
                    <View style={styles.nutritionSummaryText}>
                      {isSuggestedName && (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => nameInput.current?.focus()}
                          style={styles.nameSuggestion}>
                          <Ionicons name={appIcons.edit} size={14} color={theme.primary} />
                          <Text accessibilityLiveRegion="polite" style={[styles.nameSuggestionText, { color: theme.primary }]}>
                            {t('scanProduct.nameSuggestion')}
                          </Text>
                        </Pressable>
                      )}
                      <TextInput
                        ref={nameInput}
                        selectTextOnFocus={isSuggestedName}
                        onChangeText={setNutritionProductName}
                        placeholder={t('add.foodName')}
                        accessibilityLabel={t('add.foodName')}
                        accessibilityHint={isSuggestedName ? t('scanProduct.nameSuggestion') : undefined}
                        placeholderTextColor={theme.mutedText}
                        style={[styles.nutritionNameInput, { color: theme.text, borderColor: theme.cardBorder }]}
                        value={nutritionProductName}
                      />
                      <Text style={[styles.nutritionBarcodeText, { color: theme.mutedText }]}>{t('scanProduct.barcode', { barcode: nutritionFactsBarcode })}</Text>
                    </View>
                  </View>

                  {parsedNutritionFacts?.missingFields.length ? (
                    <Text style={[styles.nutritionInlineWarning, { color: theme.warning, backgroundColor: theme.warningSoft }]}>
                      {t('scanProduct.missing', { fields: parsedNutritionFacts.missingFields.join(', ') })}
                    </Text>
                  ) : null}

                  <View style={styles.nutritionSectionCard}>
                    <View style={styles.nutritionHeadingRow}>
                      <Text style={[styles.nutritionSectionTitle, { color: theme.text }]}>{t('nutrition.servingBasis')}</Text>
                      {servingCalories}
                    </View>
                    <View style={[styles.nutritionSegment, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
                      {servingInput}
                      {(['100g', '100ml', 'serving'] as NutritionServingBasis[]).map((basis) => {
                        const active = nutritionServingBasis === basis;
                        const label = basis === '100g' ? 'g' : basis === '100ml' ? 'ml' : t('food.serving');

                        return (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            key={basis}
                            onPress={() => {
                              if (!active && (basis === 'serving' || nutritionServingBasis === 'serving')) setPortion(null);
                              setNutritionServingBasis(basis);
                            }}
                            style={[styles.nutritionSegmentButton, basis === 'serving' && { flex: 1.7 }, active && { backgroundColor: theme.actionFill }]}>
                            <Text style={[styles.nutritionSegmentText, { color: active ? '#FFFFFF' : theme.mutedText }]}>
                              {label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    {servingError}
                  </View>

                  <View style={styles.nutritionValuesSection}>
                    <View style={styles.nutritionHeadingRow}>
                      <Text style={[styles.nutritionSectionTitle, { color: theme.text }]}>{t('scanProduct.nutritionFacts')} <Text style={[styles.nutritionSectionHint, { color: theme.mutedText }]}>{factsBasis}</Text></Text>
                      <Text style={[styles.nutritionSectionHint, { color: theme.primary }]}>* {t('food.required')}</Text>
                    </View>
                    <View style={styles.nutritionGrid}>
                      <NutritionFactsField
                        error={!isReviewNumberInRange(nutritionCalories, 0, 1000) ? 'Required' : null}
                        label={t('nutrition.calories')}
                        required
                        unit="kcal"
                        variant="full"
                        value={nutritionCalories}
                        onChangeText={setNutritionCalories}
                      />
                      <NutritionFactsField
                        error={!isReviewNumberInRange(nutritionProtein, 0, 100) ? 'Required' : null}
                        label={t('nutrition.protein')}
                        required
                        unit="g"
                        value={nutritionProtein}
                        onChangeText={setNutritionProtein}
                      />
                      <NutritionFactsField
                        error={!isReviewNumberInRange(nutritionCarbs, 0, 100) ? 'Required' : null}
                        label={t('nutrition.carbs')}
                        required
                        unit="g"
                        value={nutritionCarbs}
                        onChangeText={setNutritionCarbs}
                      />
                      <NutritionFactsField
                        error={!isReviewNumberInRange(nutritionFat, 0, 100) ? 'Required' : null}
                        label={t('nutrition.fat')}
                        required
                        unit="g"
                        value={nutritionFat}
                        onChangeText={setNutritionFat}
                      />
                      <NutritionFactsField label={t('nutrition.sugar')} unit="g" value={nutritionSugar} onChangeText={setNutritionSugar} />
                      <NutritionFactsField label={t('nutrition.salt')} unit="g" value={nutritionSalt} onChangeText={setNutritionSalt} />
                      <NutritionFactsField
                        label={t('nutrition.saturatedFat')}
                        unit="g"
                        value={nutritionSaturatedFat}
                        onChangeText={setNutritionSaturatedFat}
                      />
                    </View>
                  </View>

                  {nutritionReviewMissingFields.length > 0 ? (
                    <Text style={[styles.nutritionInlineWarning, { color: theme.warning, backgroundColor: theme.warningSoft }]}>
                      Complete required values: {nutritionReviewMissingFields.join(', ')}.
                    </Text>
                  ) : null}
                  <View style={styles.nutritionActionBar}>
                    <Pressable
                      accessibilityRole="button"
                      disabled={!isNutritionReviewSaveEnabled}
                      onPress={onSaveNutritionFactsProduct}
                      style={({ pressed }) => [
                        styles.nutritionPrimaryButton, { backgroundColor: theme.actionFill },
                        !isNutritionReviewSaveEnabled && styles.buttonDisabled,
                        pressed && styles.buttonPressed,
                      ]}>
                      <Text style={styles.nutritionPrimaryText}>
                        {isSavingNutritionProduct
                          ? t('common.saving')
                          : t('scanProduct.saveProduct')}
                      </Text>
                    </Pressable>
                    <View style={styles.nutritionSecondaryActions}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => handleStartNutritionFactsScan(nutritionFactsBarcode)}
                        style={({ pressed }) => [styles.nutritionGhostButton, { backgroundColor: theme.primarySoft }, styles.flexField, pressed && styles.buttonPressed]}>
                        <Text style={[styles.nutritionGhostText, { color: theme.primary }]}>{t('common.retake')}</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={handleScanProductBack}
                        style={({ pressed }) => [styles.nutritionGhostButton, { backgroundColor: theme.primarySoft }, styles.flexField, pressed && styles.buttonPressed]}>
                        <Text style={[styles.nutritionGhostText, { color: theme.primary }]}>{t('common.cancel')}</Text>
                      </Pressable>
                    </View>
                  </View>
                </>
              ) : (
                <>
                  <View style={[styles.nutritionImageCard, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
                    {nutritionFactsImageUri ? (
                      <Image source={{ uri: nutritionFactsImageUri }} style={styles.nutritionFactsImage} />
                    ) : null}
                    {nutritionFactsStep === 'loading' || isExtractingNutritionText ? (
                      <View style={styles.nutritionReadingPill}>
                        <Ionicons name={appIcons.ai} size={14} color="#FFFFFF" />
                        <Text style={styles.nutritionReadingText}>{t('scanProduct.readingNutritionLabel')}</Text>
                      </View>
                    ) : null}
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => handleStartNutritionFactsScan(nutritionFactsBarcode)}
                      style={styles.nutritionRetakePill}>
                      <Text style={styles.nutritionRetakeText}>{t('common.retake')}</Text>
                    </Pressable>
                  </View>

                  <View style={[styles.nutritionInfoNotice, { backgroundColor: theme.primarySoft }]}>
                    <View style={styles.nutritionInfoIcon}>
                      <Ionicons name={appIcons.info} size={18} color={theme.primary} />
                    </View>
                    <View style={styles.nutritionInfoTextBlock}>
                      <Text style={[styles.nutritionInfoTitle, { color: theme.text }]}>{t('scanProduct.completeManually')}</Text>
                      <Text style={[styles.nutritionInfoBody, { color: theme.mutedText }]}>
                        {nutritionFactsStep === 'loading'
                          ? 'We are extracting calories and macros from the captured label.'
                          : nutritionFactsOcrMessage ?? 'You can retake the label photo or add this food manually.'}
                      </Text>
                    </View>
                  </View>

                  {nutritionFactsStep !== 'loading' ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={!nutritionFactsImageUri || isExtractingNutritionText}
                      onPress={() => {
                        if (nutritionFactsImageUri) {
                          void onNutritionLabelImageSelected(nutritionFactsImageUri);
                        }
                      }}
                      style={({ pressed }) => [
                        styles.nutritionGhostButton, { backgroundColor: theme.primarySoft },
                        (!nutritionFactsImageUri || isExtractingNutritionText) && styles.buttonDisabled,
                        pressed && styles.buttonPressed,
                      ]}>
                      <Text style={[styles.nutritionGhostText, { color: theme.primary }]}>{t('common.retry')}</Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    accessibilityRole="button"
                    disabled={nutritionFactsStep === 'loading' || isExtractingNutritionText}
                    onPress={onFillNutritionFactsManually}
                    style={({ pressed }) => [
                      styles.nutritionPrimaryButton, { backgroundColor: theme.actionFill },
                      (nutritionFactsStep === 'loading' || isExtractingNutritionText) && styles.buttonDisabled,
                      pressed && styles.buttonPressed,
                    ]}>
                    <Text style={styles.nutritionPrimaryText}>{t('scanProduct.addManually')}</Text>
                  </Pressable>
                </>
              )}
            </View>
          ) : null}
          </ScrollView>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  customIdentity: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderWidth: 1, borderRadius: 18 },
  customGlyph: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  customServing: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, paddingVertical: 2 },
  customAmount: { flex: 1, minWidth: 0, minHeight: 44, paddingHorizontal: 15, fontSize: 17, fontWeight: '600' },
  customUnit: { width: 88, flexShrink: 0, minHeight: 44, borderStartWidth: 1, paddingHorizontal: 8, fontSize: 16, fontWeight: '600', textAlign: 'center' },
  customPresets: { flexDirection: 'row', gap: 6 },
  customPreset: { flex: 1, minHeight: 44, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  customPresetText: { fontSize: 13, fontWeight: '600' },
  customBasis: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  recipeTop: { gap: 4 },
  recipePanel: { borderRadius: 20, borderWidth: 1, padding: 16 },
  recipeName: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, gap: 10, paddingBottom: 6 },
  recipeNameInput: { flex: 1, minWidth: 0, padding: 0, minHeight: 44, fontSize: 19, fontWeight: '600' },
  recipeStats: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 14 },
  recipeMetric: { flex: 1, gap: 3 },
  recipeEnergy: { fontSize: 23, fontWeight: '800', fontVariant: ['tabular-nums'] },
  recipeNumber: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  recipeCaption: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  recipeDot: { width: 6, height: 6, borderRadius: 3 },
  recipeMeta: { fontSize: 12, lineHeight: 17, flexShrink: 1 },
  recipeSection: { gap: 10 },
  recipeHeading: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  manualIngredientButton: {
    marginStart: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4,
    minHeight: 44, paddingHorizontal: 12, borderRadius: 14,
  },
  manualIngredientText: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
  recipeTitle: { fontSize: 19, fontWeight: '700' },
  recipeCount: { fontSize: 13, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, overflow: 'hidden' },
  recipeSearch: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingStart: 14, paddingEnd: 4, borderRadius: 15, borderWidth: 1 },
  recipeSearchInput: { minHeight: 50, padding: 0, fontSize: 16, flex: 1, minWidth: 0 },
  recipeIcon: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  recipeShortcuts: { gap: 8 },
  recipeShortcut: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 15, borderWidth: 1, paddingStart: 7, paddingEnd: 12, minHeight: 46, maxWidth: 180 },
  recipeShortcutLabel: { flexShrink: 1, fontSize: 14, fontWeight: '600', textTransform: 'capitalize' },
  recipeLine: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  recipeList: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, overflow: 'hidden' },
  recipeItemName: { fontSize: 15, fontWeight: '600', textTransform: 'capitalize' },
  recipeEditor: { gap: 12, borderRadius: 16, borderWidth: 1, padding: 14 },
  recipeEmpty: { paddingVertical: 16, fontSize: 14 },
  recipeSave: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44 },

  keyboardView: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: 14,
    paddingBottom: 24,
  },
  searchHeader: {
    gap: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    padding: 20,
    shadowColor: '#1E1F24',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
  addHubStack: { gap: 16 },
  addIntroCard: {
    ...softShadow,
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: 24,
    gap: 12,
    padding: 16,
  },
  addSectionCard: {
    gap: 12,
    borderRadius: 0,
    backgroundColor: 'transparent',
    padding: 0,
    shadowColor: '#1E1F24',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  categoryBlock: {
    gap: 10,
    paddingTop: 2,
  },
  addHubHeader: {
    gap: 18,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    padding: 20,
    shadowColor: '#1E1F24',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 26,
    elevation: 3,
  },
  addHubTitleGroup: { paddingEnd: 68, gap: 4 },
  addHeroTitle: designTypography.screenTitle,
  addHeroSubtitle: designTypography.label,
  addSprig: { position: 'absolute', right: -4, top: -6 },
  addHubSearchInput: {
    minHeight: 56,
    borderRadius: 20,
    paddingHorizontal: 18,
    fontSize: 16,
    fontWeight: '800',
  },
  searchLauncher: {
    ...softShadow,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  searchLauncherText: { ...designTypography.body, flex: 1 },
  addHubSectionHeader: {
    marginBottom: -6,
  },
  primaryScanGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  quickActionGridCard: { flexBasis: '47%', flexGrow: 1, minWidth: 0 },
  aiDescriptionInput: {
    minHeight: 116,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  aiNote: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '800',
  },
  aiWarningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 12,
    padding: 12,
  },
  aiProviderBadge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  aiProviderBadgeText: {
    fontSize: 11,
    fontWeight: '900',
  },
  aiInlineButton: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  aiInlineButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  aiResultList: {
    gap: 10,
  },
  buildMealAiScrollContent: {
    gap: 18,
    paddingBottom: 32,
  },
  buildMealAiScrollContentCompact: {
    gap: 14,
  },
  buildMealCompactBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  buildMealCompactBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  buildMealIntroRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 2,
  },
  buildMealIntroIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  buildMealIntroCopy: {
    flex: 1,
    gap: 3,
  },
  buildMealIntroTitle: designTypography.sectionTitle,
  buildMealIntroSubtitle: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  mealComposerPanel: {
    ...softShadow,
    gap: 12,
    borderRadius: 20,
    padding: 16,
  },
  mealComposerLabel: {
    fontSize: 14,
    fontWeight: '900',
  },
  mealComposerInput: {
    minHeight: 132,
    padding: 0,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  mealVoiceButton: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 14,
  },
  mealVoiceButtonText: {
    fontSize: 13,
    fontWeight: '900',
  },
  mealVoiceIconButton: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  mealVoiceInlineStatus: {
    marginTop: -4,
    fontSize: 12,
    fontWeight: '900',
  },
  mealVoiceRecordingBar: {
    gap: 12,
    borderRadius: 18,
    padding: 12,
  },
  mealVoiceRecordingTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  mealVoiceRecordingInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mealVoiceRecordingDot: {
    width: 9,
    height: 9,
    borderRadius: 999,
  },
  mealVoiceRecordingText: {
    fontSize: 13,
    fontWeight: '900',
  },
  mealVoiceLevelMeter: {
    minWidth: 54,
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  mealVoiceLevelBar: {
    width: 5,
    borderRadius: 999,
  },
  mealVoiceRecordingActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  mealVoiceActionButton: {
    minHeight: 44,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 12,
  },
  mealVoiceActionText: {
    fontSize: 13,
    fontWeight: '900',
  },
  mealVoiceStopButton: {
    minHeight: 44,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 12,
  },
  mealVoiceStopText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  mealComposerInputCompact: {
    minHeight: 72,
  },
  mealComposerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  mealComposerMeta: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  mealComposerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  mealComposerPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  mealComposerCount: {
    fontSize: 12,
    fontWeight: '800',
  },
  customAiComposerHint: {
    marginTop: -8,
    paddingHorizontal: 2,
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 18,
  },
  buildMealHelperChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  buildMealHelperChip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  buildMealHelperChipText: {
    fontSize: 11,
    fontWeight: '900',
  },
  buildMealTokenNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: 16,
    padding: 12,
  },
  buildMealTokenText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '900',
  },
  buildMealTokenButton: {
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 12,
  },
  buildMealTokenButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  buildMealActions: {
    gap: 10,
  },
  buildMealGenerateButton: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 16,
    paddingHorizontal: 18,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 2,
  },
  buildMealGenerateText: {
    fontSize: 15,
    fontWeight: '900',
  },
  buildMealManualButton: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 18,
  },
  buildMealManualText: {
    fontSize: 15,
    fontWeight: '900',
  },
  buildMealOrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 2,
  },
  buildMealOrLine: {
    height: 1,
    flex: 1,
  },
  buildMealOrText: {
    fontSize: 12,
    fontWeight: '800',
  },
  buildMealExamples: {
    gap: 10,
    paddingTop: 4,
  },
  buildMealExamplesTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  buildMealExampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  buildMealExampleDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  buildMealExampleText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 18,
  },
  mealReviewScrollContent: {
    gap: 18,
    paddingBottom: 32,
  },
  mealReviewSummaryCard: { gap: 12, padding: 16, borderWidth: 1, borderRadius: 24 },
  mealReviewBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  mealReviewBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  mealReviewBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  mealReviewTitle: {
    fontSize: 24,
    fontWeight: '900',
    lineHeight: 29,
  },
  mealReviewDescription: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  mealReviewTotalsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  mealReviewTotalPill: {
    minWidth: '47%',
    flex: 1,
    borderRadius: 18,
    padding: 12,
  },
  mealReviewTotalValue: {
    fontSize: 18,
    fontWeight: '900',
  },
  mealReviewTotalLabel: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  mealReviewSection: {
    gap: 12,
  },
  mealReviewSectionTitle: designTypography.sectionTitle,
  mealReviewSectionHint: {
    marginTop: -7,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  mealReviewIngredientList: {
    gap: 10,
  },
  mealReviewIngredientCard: { gap: 8, padding: 12, borderWidth: 1, borderRadius: 16 },
  mealReviewIngredientMain: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  mealReviewIngredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mealReviewIngredientName: designTypography.bodyStrong,
  mealReviewIngredientMeta: {
    fontSize: 13,
    fontWeight: '800',
  },
  mealReviewIngredientMacros: {
    fontSize: 12,
    fontWeight: '800',
  },
  mealReviewIngredientActions: {
    flexDirection: 'row',
    gap: 8,
  },
  mealReviewIconButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  mealReviewEditForm: {
    gap: 10,
  },
  mealReviewEditGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  mealReviewEditInput: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '800',
  },
  mealReviewEditHalf: {
    minWidth: '47%',
    flex: 1,
  },
  mealReviewEditActions: {
    flexDirection: 'row',
    gap: 10,
  },
  mealReviewSmallButton: {
    minHeight: 42,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 12,
  },
  mealReviewSmallButtonText: {
    fontSize: 13,
    fontWeight: '900',
  },
  ingredientSheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  ingredientSheetBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20, 23, 20, 0.42)',
  },
  ingredientSheet: { ...softShadow, maxHeight: '85%', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 12 },
  ingredientSheetHandle: {
    alignSelf: 'center',
    width: 42,
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(104, 110, 103, 0.28)',
    marginBottom: 12,
  },
  ingredientSheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 14,
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  ingredientSheetHeaderText: {
    flex: 1,
    gap: 4,
  },
  ingredientSheetTitle: designTypography.sectionTitle,
  ingredientSheetSubtitle: designTypography.label,
  ingredientSheetCloseButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  ingredientSheetContent: {
    gap: 18,
    paddingHorizontal: 20,
    paddingBottom: 18,
  },
  ingredientSheetSection: {
    gap: 10,
  },
  ingredientSheetSectionTitle: {
    fontSize: 14,
    fontWeight: '900',
  },
  ingredientSheetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  ingredientSheetField: {
    flexGrow: 1,
    flexBasis: '47%',
    gap: 6,
    minWidth: 132,
  },
  ingredientSheetLabelRow: {
    minHeight: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  ingredientSheetLabel: {
    fontSize: 12,
    fontWeight: '900',
  },
  ingredientSheetUnit: {
    fontSize: 11,
    fontWeight: '900',
  },
  ingredientSheetInput: {
    minHeight: 54,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 13,
    fontSize: 15,
    fontWeight: '900',
  },
  ingredientSheetHelper: {
    minHeight: 16,
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 15,
  },
  ingredientSheetActions: {
    flexDirection: 'row',
    gap: 10,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 22,
  },
  ingredientSheetActionButton: {
    minHeight: 52,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  ingredientSheetSecondaryText: {
    fontSize: 14,
    fontWeight: '900',
  },
  ingredientSheetPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  mealReviewEmptyState: {
    gap: 6,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
  },
  mealReviewActions: {
    gap: 10,
  },
  aiFoodResultPanel: {
    gap: 16,
    borderRadius: 24,
    padding: 16,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.06,
    shadowRadius: 22,
    elevation: 2,
  },
  aiFoodResultBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  aiFoodResultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  aiFoodResultBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  aiFoodProviderPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  aiFoodProviderText: {
    fontSize: 11,
    fontWeight: '900',
  },
  aiFoodConfidencePill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  aiFoodConfidenceText: {
    fontSize: 11,
    fontWeight: '900',
  },
  aiFoodResultMain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  aiFoodNameBlock: {
    flex: 1,
    gap: 3,
    minWidth: 0,
  },
  aiFoodResultName: {
    fontSize: 24,
    fontWeight: '900',
    lineHeight: 30,
  },
  aiFoodResultAltName: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 19,
  },
  aiFoodServingText: {
    marginTop: 3,
    fontSize: 12,
    fontWeight: '900',
  },
  aiFoodCaloriesBadge: {
    minWidth: 82,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  aiFoodCaloriesValue: {
    fontSize: 28,
    fontWeight: '900',
    lineHeight: 32,
  },
  aiFoodCaloriesLabel: {
    fontSize: 12,
    fontWeight: '900',
  },
  aiFoodMacroRow: {
    flexDirection: 'row',
    gap: 8,
  },
  aiFoodMacroPill: {
    minHeight: 42,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    paddingHorizontal: 8,
  },
  aiFoodMacroLabel: {
    fontSize: 12,
    fontWeight: '900',
  },
  aiFoodMacroValue: {
    fontSize: 13,
    fontWeight: '900',
  },
  aiFoodReviewNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  aiFoodReviewNoteText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 18,
  },
  aiFoodResultActions: {
    gap: 10,
  },
  aiFoodUseButton: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 17,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 3,
  },
  aiFoodUseButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  aiFoodEditButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
  },
  aiFoodEditButtonText: {
    fontSize: 14,
    fontWeight: '900',
  },
  hiddenLegacyResult: {
    display: 'none',
  },
  secondaryActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryActionButton: {
    minHeight: 42,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  secondaryActionText: {
    fontSize: 14,
    fontWeight: '900',
  },
  searchDropdown: {
    maxHeight: 320,
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: 20,
    paddingVertical: 8,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  searchDropdownHeader: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 12,
  },
  searchDropdownTitle: {
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  dropdownClearButton: {
    minHeight: 30,
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 8,
  },
  dropdownClearText: {
    fontSize: 12,
    fontWeight: '900',
  },
  searchDropdownList: {
    maxHeight: 260,
  },
  dropdownResultRow: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dropdownFoodAvatar: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
  },
  dropdownFoodAvatarText: {
    fontSize: 19,
  },
  dropdownFoodMain: {
    flex: 1,
    gap: 3,
    minWidth: 0,
  },
  dropdownFoodName: {
    fontSize: 14,
    fontWeight: '900',
  },
  dropdownFoodMeta: {
    fontSize: 12,
    fontWeight: '700',
  },
  dropdownFoodTrailing: {
    alignItems: 'flex-end',
    minWidth: 42,
  },
  dropdownFoodCalories: {
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 19,
  },
  dropdownFoodCalLabel: {
    fontSize: 10,
    fontWeight: '900',
  },
  dropdownPinButton: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
  },
  dropdownPinText: {
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 18,
  },
  dropdownEmptyState: {
    gap: 10,
    alignItems: 'center',
    padding: 18,
  },
  dropdownEmptyTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  dropdownAddButton: {
    minHeight: 42,
    justifyContent: 'center',
    borderRadius: 14,
    paddingHorizontal: 16,
  },
  dropdownAddButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  modeHeader: { gap: 12, flexDirection: 'row', alignItems: 'center', padding: 16, borderWidth: 1, borderRadius: 20 },
  modeHeaderText: {
    flex: 1,
    gap: 3,
  },
  modeHeaderTitle: designTypography.screenTitle,
  modeHeaderSubtitle: designTypography.body,
  backToAddButton: {
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  backToAddText: {
    fontSize: 13,
    fontWeight: '900',
  },
  scanProductScreen: {
    flex: 1,
  },
  scanFixedHeader: { gap: 8, paddingBottom: 12 },
  scanHeaderTopRow: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  scanBackButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingEnd: 12 },
  scanBackText: {
    fontSize: 13,
    fontWeight: '900',
  },
  scanHeaderTextBlock: {
    gap: 5,
  },
  scanHeaderTitle: designTypography.screenTitle,
  scanHeaderSubtitle: designTypography.body,
  scanProductScrollContent: {
    gap: 18,
    paddingBottom: 32,
  },
  scanMealScrollContent: {
    gap: 18,
    paddingBottom: 36,
  },
  scanMealHeroPanel: { ...softShadow, overflow: 'hidden', gap: 12, borderWidth: 1, borderRadius: 24, padding: 16 },
  scanMealHeroAccent: {
    position: 'absolute',
    top: -38,
    right: -26,
    width: 142,
    height: 142,
    borderRadius: 71,
    opacity: 0.65,
  },
  scanMealHeroIcon: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  scanMealHeroText: {
    gap: 7,
  },
  scanMealHeroTitle: designTypography.sectionTitle,
  scanMealHeroDescription: designTypography.body,
  scanMealBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  scanMealBadge: {
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  scanMealBadgeText: {
    fontSize: 11,
    fontWeight: '900',
  },
  scanMealActionGroup: {
    gap: 12,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  scanMealPrimaryButton: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 16,
    paddingHorizontal: 18,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 3,
  },
  scanMealPrimaryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  disabledAction: {
    opacity: 0.52,
  },
  scanMealSecondaryButton: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 18,
  },
  scanMealSecondaryText: {
    fontSize: 15,
    fontWeight: '900',
  },
  photoReview: { gap: 16 },
  photoFrame: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  mealPhotoPreviewImage: { width: '100%', aspectRatio: 4 / 3, backgroundColor: '#12241D' },
  photoClear: {
    position: 'absolute', top: 10, end: 10, width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8, 23, 17, 0.72)',
  },
  photoTools: { flexDirection: 'row', paddingVertical: 5 },
  photoTool: {
    flex: 1, minHeight: 44, flexDirection: 'row', gap: 7, alignItems: 'center',
    justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 6,
  },
  photoToolLabel: { fontSize: 14, fontWeight: '600', flexShrink: 1, textAlign: 'center' },
  photoDecision: { gap: 10 },
  photoNote: { flexDirection: 'row', gap: 8, paddingHorizontal: 4, paddingBottom: 4 },
  photoNoteText: { flex: 1, fontSize: 14, lineHeight: 20 },
  photoEstimateButton: {
    minHeight: 56, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  photoFlexibleText: { flexShrink: 1, textAlign: 'center' },
  photoCost: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 16, gap: 4, padding: 4,
    paddingEnd: 9, backgroundColor: '#FFF3D6',
  },
  photoPrice: { fontWeight: '700', color: '#5E390D', fontSize: 12 },
  mealPhotoPreviewText: {
    flex: 1,
    gap: 5,
  },
  mealPhotoLoadingPanel: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
  },
  noticeTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  noticeText: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  scanMealTipsSection: {
    gap: 12,
  },
  scanMealTipsHeader: {
    gap: 4,
  },
  scanMealTipsTitle: {
    fontSize: 17,
    fontWeight: '900',
  },
  scanMealTipsNote: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  scanMealTipsPanel: {
    gap: 12,
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
  },
  scanMealTipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  scanMealTipIcon: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  scanMealTipTextBlock: {
    flex: 1,
    gap: 2,
  },
  scanMealTipText: {
    fontSize: 13,
    fontWeight: '900',
  },
  scanMealTipSubtext: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  modeSwitch: {
    flexDirection: 'row',
    gap: 8,
  },
  modeButton: {
    flex: 1,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#F1F3EF',
    paddingHorizontal: 12,
  },
  modeButtonActive: {
    backgroundColor: '#2563eb',
  },
  modeButtonText: {
    color: '#6B6F76',
    fontSize: 14,
    fontWeight: '900',
  },
  modeButtonTextActive: {
    color: '#FFFFFF',
  },
  card: { ...softShadow, gap: 16, borderRadius: 24, padding: 16 },
  title: designTypography.sectionTitle,
  subtitle: designTypography.label,
  mealNameCard: { gap: 4, padding: 12, borderRadius: 16 },
  mealNameTitle: {
    color: '#1E1F24',
    fontSize: 24,
    fontWeight: '900',
  },
  mealNameHint: {
    color: '#6B6F76',
    fontSize: 13,
    fontWeight: '800',
  },
  nameEditRow: {
    flexDirection: 'row',
    gap: 10,
  },
  nameEditInput: {
    flex: 1,
  },
  doneButton: {
    minWidth: 78,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#2563eb',
    paddingHorizontal: 12,
  },
  doneButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  field: {
    gap: 8,
  },
  label: designTypography.label,
  input: { ...designTypography.body, minHeight: 52, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16 },
  nutritionTextInput: {
    minHeight: 112,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  nutritionFactsImage: {
    width: '100%',
    height: 150,
    borderRadius: 18,
    backgroundColor: '#F3F4F6',
  },
  portionControl: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    flexWrap: 'wrap', padding: 10, gap: 8, borderWidth: 1, borderRadius: 14,
  },
  portionLabel: { fontSize: 14, fontWeight: '700' },
  portionInput: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, borderRadius: 10 },
  portionValue: { minHeight: 44, width: 78, borderRadius: 10, fontSize: 16, fontWeight: '700', textAlign: 'center', padding: 0 },
  nutritionFlow: { gap: 14, paddingBottom: 16 },
  nutritionReadFlow: {
    gap: 18,
    paddingBottom: 28,
  },
  nutritionFlowHeader: {
    gap: 8,
  },
  nutritionBackText: {
    alignSelf: 'flex-start',
    color: '#2563EB',
    fontSize: 14,
    fontWeight: '900',
  },
  nutritionFlowTitle: designTypography.screenTitle,
  nutritionFlowSubtitle: {
    color: '#6B7280',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  nutritionImageCard: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
  },
  nutritionRetakePill: {
    position: 'absolute',
    top: 16,
    right: 16,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  nutritionRetakeText: {
    color: '#2563EB',
    fontSize: 12,
    fontWeight: '900',
  },
  nutritionReadingPill: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(17,24,39,0.72)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  nutritionReadingText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  nutritionSectionCard: { gap: 6 },
  nutritionValuesSection: { gap: 8 },
  nutritionHeadingRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6,
  },
  nutritionSectionTitle: { fontSize: 16, lineHeight: 21, fontWeight: '700' },
  nutritionSectionHint: designTypography.caption,
  nutritionHelpText: {
    color: '#6B7280',
    fontSize: 13,
    fontWeight: '700',
  },
  nutritionInputLabel: designTypography.label,
  nutritionPasteInput: {
    minHeight: 150,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    color: '#111827',
    paddingHorizontal: 14,
    paddingTop: 14,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 21,
    textAlignVertical: 'top',
  },
  nutritionPrimaryButton: {
    minHeight: 56,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 3,
  },
  nutritionPrimaryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  nutritionTextButton: {
    color: '#2563EB',
    fontSize: 14,
    fontWeight: '900',
    textAlign: 'center',
  },
  nutritionSubtleNote: {
    color: '#6B7280',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 18,
  },
  nutritionInfoNotice: {
    flexDirection: 'row',
    gap: 12,
    borderRadius: 18,
    backgroundColor: '#ECF7F0',
    padding: 14,
  },
  nutritionInfoIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
  },
  nutritionInfoTextBlock: {
    flex: 1,
    gap: 3,
  },
  nutritionInfoTitle: {
    color: '#1F2937',
    fontSize: 14,
    fontWeight: '900',
  },
  nutritionInfoBody: designTypography.caption,
  nutritionSummaryCard: {
    flexDirection: 'row', gap: 12, alignItems: 'center',
    borderWidth: 1, borderRadius: 16, padding: 10,
  },
  nutritionThumbnail: { width: 60, height: 60, borderRadius: 10 },
  nutritionSummaryText: { flex: 1, gap: 3, minWidth: 0 },
  nameSuggestion: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 24 },
  nameSuggestionText: { flexShrink: 1, fontSize: 12, lineHeight: 16, fontWeight: '600' },
  nutritionNameInput: {
    minHeight: 44, borderBottomWidth: 1, padding: 0, fontSize: 16, fontWeight: '700',
  },
  nutritionBarcodeText: { fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
  nutritionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  nutritionField: { gap: 4, justifyContent: 'flex-end' },
  nutritionFieldFull: { width: '100%' },
  nutritionFieldHalf: { flexBasis: '46%', flexGrow: 1, minWidth: 112 },
  nutritionReviewInput: {
    fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'],
    minHeight: 44, minWidth: 0, flex: 1, padding: 0,
  },
  nutritionInputRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, borderRadius: 12, paddingHorizontal: 12,
  },
  nutritionUnitText: { fontSize: 13, fontWeight: '500' },
  nutritionInlineWarning: {
    borderRadius: 14,
    backgroundColor: '#FFF8EA',
    color: '#9A5A12',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 18,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  nutritionSegment: {
    flexDirection: 'row', gap: 2, borderWidth: 1, borderRadius: 14, padding: 3,
  },
  nutritionSegmentButton: {
    minHeight: 44, flex: 1, justifyContent: 'center', alignItems: 'center', borderRadius: 11, padding: 3,
  },
  nutritionSegmentText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  nutritionActionBar: { gap: 8 },
  nutritionSecondaryActions: {
    flexDirection: 'row',
    gap: 10,
  },
  nutritionGhostButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#F3F6F3',
    paddingHorizontal: 12,
  },
  nutritionGhostText: {
    color: '#374151',
    fontSize: 13,
    fontWeight: '900',
  },
  inputError: {
    borderColor: '#B95C3A',
    backgroundColor: '#FFF7F4',
  },
  errorText: {
    color: '#B95C3A',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 16,
  },
  categoryRow: { gap: 8, paddingEnd: 12 },
  categorySection: {
    zIndex: 1,
    position: 'relative',
    marginTop: 0,
  },
  detachedCategorySection: {
    display: 'none',
  },
  categoryMoreHint: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 30,
    height: 40,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: 2,
    pointerEvents: 'none',
  },
  categoryMoreHintText: {
    fontSize: 18,
    fontWeight: '900',
  },
  categoryButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 999,
    backgroundColor: '#F1F3EF',
    paddingHorizontal: 16,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 1,
  },
  categoryButtonSelected: {
    backgroundColor: '#2E7D57',
    borderColor: '#2E7D57',
  },
  categoryButtonText: {
    flexShrink: 1,
    color: '#6B6F76',
    fontSize: 14,
    fontWeight: '900',
  },
  categoryButtonTextSelected: {
    color: '#FFFFFF',
  },
  resultsTitle: { ...designTypography.label, textTransform: 'uppercase' },
  sectionHeaderRow: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  viewAllButton: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 999,
    paddingLeft: 10,
    paddingRight: 2,
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '900',
  },
  foodResult: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
    borderWidth: 1,
    borderColor: '#DADDD4',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  foodResultMain: {
    flex: 1,
    gap: 5,
    justifyContent: 'center',
    padding: 12,
  },
  foodResultPressed: {
    opacity: 0.8,
  },
  foodResultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  foodResultName: {
    flex: 1,
    color: '#1E1F24',
    fontSize: 16,
    fontWeight: '900',
  },
  foodResultCalories: {
    color: '#2E7D57',
    fontSize: 15,
    fontWeight: '900',
  },
  foodResultMeta: {
    color: '#6B6F76',
    fontSize: 13,
    lineHeight: 18,
  },
  pinButton: {
    minWidth: 72,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: '#DADDD4',
    backgroundColor: '#F1F3EF',
    paddingHorizontal: 8,
  },
  pinButtonActive: {
    backgroundColor: '#EFF6FF',
  },
  pinButtonPressed: {
    opacity: 0.78,
  },
  pinButtonText: {
    color: '#6B6F76',
    fontSize: 12,
    fontWeight: '900',
  },
  pinButtonTextActive: {
    color: '#2563eb',
  },
  manualPrompt: {
    gap: 10,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    padding: 16,
  },
  manualPromptText: {
    color: '#1E1F24',
    fontSize: 15,
    fontWeight: '900',
  },
  manualButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#2563eb',
  },
  manualButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  totalCard: {
    gap: 4,
    borderRadius: 8,
    backgroundColor: '#F7F7F2',
    padding: 14,
  },
  totalTitle: {
    color: '#1E1F24',
    fontSize: 26,
    fontWeight: '900',
  },
  camera: {
    height: 360,
    overflow: 'hidden',
    backgroundColor: '#1E1F24',
  },
  cameraContainer: {
    minHeight: 360,
    overflow: 'hidden',
    borderRadius: 24,
    backgroundColor: '#1E1F24',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 4,
  },
  cameraDimOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(3,10,8,0.24)',
    pointerEvents: 'none',
  },
  barcodeCameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    pointerEvents: 'none',
  },
  barcodeFrame: {
    width: '84%',
    height: 150,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.55)',
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.025)',
  },
  barcodeFrameCorner: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderColor: 'rgba(255,255,255,0.72)',
  },
  barcodeCornerTopLeft: {
    top: -1,
    left: -1,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderTopLeftRadius: 20,
  },
  barcodeCornerTopRight: {
    top: -1,
    right: -1,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderTopRightRadius: 20,
  },
  barcodeCornerBottomLeft: {
    bottom: -1,
    left: -1,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderBottomLeftRadius: 20,
  },
  barcodeCornerBottomRight: {
    right: -1,
    bottom: -1,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderBottomRightRadius: 20,
  },
  barcodePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  barcodePillText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  barcodeHelperText: {
    position: 'absolute',
    right: 24,
    bottom: 24,
    left: 24,
    color: 'rgba(255,255,255,0.88)',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    ...(Platform.OS === 'web'
      ? ({ textShadow: '0px 1px 3px rgba(0,0,0,0.45)' } as any)
      : {
          textShadowColor: 'rgba(0,0,0,0.45)',
          textShadowOffset: { width: 0, height: 1 },
          textShadowRadius: 3,
        }),
  },
  nutritionCameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
    pointerEvents: 'box-none',
  },
  nutritionFrame: {
    width: '88%',
    height: 198,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.38)',
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  frameCorner: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderColor: 'rgba(255,255,255,0.55)',
  },
  frameCornerTopLeft: {
    top: -1,
    left: -1,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderTopLeftRadius: 22,
  },
  frameCornerTopRight: {
    top: -1,
    right: -1,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderTopRightRadius: 22,
  },
  frameCornerBottomLeft: {
    bottom: -1,
    left: -1,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderBottomLeftRadius: 22,
  },
  frameCornerBottomRight: {
    right: -1,
    bottom: -1,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderBottomRightRadius: 22,
  },
  nutritionFramePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    overflow: 'hidden',
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.56)',
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  nutritionFrameText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  nutritionCameraTip: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    ...(Platform.OS === 'web'
      ? ({ textShadow: '0px 1px 3px rgba(0,0,0,0.5)' } as any)
      : {
          textShadowColor: 'rgba(0,0,0,0.5)',
          textShadowOffset: { width: 0, height: 1 },
          textShadowRadius: 3,
        }),
  },
  nutritionCameraActions: {
    gap: 8,
    marginTop: 12,
  },
  captureLabelSection: {
    gap: 14,
  },
  captureInstructionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 2,
  },
  captureInstructionIcon: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  captureInstructionText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  capturePrimaryButton: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 16,
    paddingHorizontal: 18,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 3,
  },
  capturePrimaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  captureSecondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  captureSecondaryButton: {
    minHeight: 44,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  captureSecondaryText: {
    fontSize: 12,
    fontWeight: '900',
    textAlign: 'center',
  },
  captureTipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    borderRadius: 18,
    padding: 10,
  },
  captureTipChip: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 8,
  },
  captureTipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  notFoundBox: {
    gap: 12,
    borderRadius: 8,
    backgroundColor: '#F8EDE9',
    padding: 14,
  },
  scanFallbackPanel: {
    gap: 14,
    borderRadius: 24,
    padding: 18,
  },
  scanFallbackHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  scanFallbackIcon: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  scanFallbackTextBlock: {
    flex: 1,
    gap: 3,
  },
  scanFallbackBadge: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  scanFallbackTitle: designTypography.sectionTitle,
  scanFallbackProductName: {
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 22,
  },
  scanFallbackSubtitle: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  nutritionReviewTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  nutritionReviewTitleBlock: {
    flex: 1,
    gap: 4,
  },
  scanBarcodePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  scanBarcodePillText: {
    fontSize: 12,
    fontWeight: '900',
  },
  scanFallbackReason: {
    gap: 4,
    borderRadius: 16,
    padding: 12,
  },
  scanFallbackReasonTitle: {
    fontSize: 14,
    fontWeight: '900',
  },
  scanFallbackReasonText: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  scanFallbackActions: {
    gap: 12,
    paddingTop: 2,
  },
  scanPrimaryAction: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 3,
  },
  scanPrimaryActionText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  scanSecondaryAction: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 15,
  },
  scanSecondaryActionText: {
    fontSize: 14,
    fontWeight: '900',
  },
  scanTertiaryAction: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 15,
  },
  scanTertiaryActionText: {
    fontSize: 14,
    fontWeight: '900',
  },
  ingredientResult: {
    gap: 5,
    borderWidth: 1,
    borderColor: '#DADDD4',
    borderRadius: 8,
    backgroundColor: '#FAFAF7',
    marginTop: 10,
    padding: 12,
  },
  ingredientEditor: {
    gap: 14,
    borderRadius: 8,
    backgroundColor: '#F7F7F2',
    padding: 12,
  },
  ingredientRow: {
    flexDirection: 'row',
    gap: 10,
    borderRadius: 8,
    backgroundColor: '#FAFAF7',
    padding: 12,
  },
  ingredientActions: {
    gap: 8,
    justifyContent: 'center',
  },
  smallAction: {
    minHeight: 32,
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#F1F3EF',
    paddingHorizontal: 10,
  },
  smallActionText: {
    color: '#2563eb',
    fontSize: 12,
    fontWeight: '900',
  },
  removeText: {
    color: '#B95C3A',
    fontSize: 12,
    fontWeight: '900',
  },
  detailsHeader: {
    alignItems: 'flex-start',
  },
  closeButton: { minHeight: 44, justifyContent: 'center', borderRadius: 16, paddingHorizontal: 12 },
  closeButtonText: {
    color: '#2563eb',
    fontSize: 14,
    fontWeight: '900',
  },
  rowFields: {
    flexDirection: 'row',
    gap: 12,
  },
  actionColumn: {
    gap: 10,
  },
  fullWidthButton: {
    width: '100%',
    minHeight: 48,
  },
  flexField: {
    flex: 1,
  },
  unitField: {
    width: 96,
  },
  estimateStack: {
    gap: 12,
  },
  mealLabelChips: {
    gap: 8,
    paddingRight: 8,
  },
  mealLabelChip: {
    minHeight: 36,
    maxWidth: 132,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
  },
  mealLabelChipText: {
    fontSize: 13,
    fontWeight: '900',
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetButton: {
    minHeight: 38,
    minWidth: 72,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#F1F3EF',
    paddingHorizontal: 12,
  },
  presetButtonSelected: {
    backgroundColor: '#2563eb',
  },
  presetButtonText: {
    color: '#3E4249',
    fontSize: 13,
    fontWeight: '900',
  },
  presetButtonTextSelected: {
    color: '#FFFFFF',
  },
  macroGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  macroField: {
    flex: 1,
    gap: 8,
  },
  macroSummary: {
    color: '#2E7D57',
    fontSize: 14,
    fontWeight: '900',
  },
  secondaryButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, padding: 12, flexShrink: 1 },
  secondaryButtonText: { ...designTypography.bodyStrong, textAlign: 'center' },
  button: { minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: designColors.primary, padding: 12 },
  buttonDisabled: {
    backgroundColor: '#AAB8AF',
  },
  buttonPressed: {
    opacity: 0.86,
  },
  buttonText: { ...designTypography.bodyStrong, color: '#FFFFFF', textAlign: 'center' },
});
