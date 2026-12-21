import { supabase } from '@/src/lib/supabase';
import type { NutritionProfile } from '@/src/utils/nutritionTargets';
import { importOwnGuestData, storageFor } from './accountStorage';
import { loadProfileId } from './sessionProfile';

export async function prepareAccount(userId: string) {
  const store = storageFor(userId);
  await importOwnGuestData(userId);
  let local: NutritionProfile | null = null;
  try {
    local = JSON.parse((await store.getItem('nutritionProfile')) || 'null');
  } catch {
    // Recover from a damaged cache using the owner-scoped profile.
  }
  const cached = !!local?.targets?.calories && !!local.updatedAt;
  const id = await loadProfileId();
  if (!supabase || !id) {
    if (cached) return true;
    throw new Error('Profile unavailable');
  }
  const { data, error } = await supabase.from('profiles').select(
    'nutrition_goal,nutrition_style,age,sex,height_cm,weight_kg,activity_level,target_calories,target_protein,target_carbs,target_fat,nutrition_profile_updated_at'
  ).eq('id', id).eq('auth_owner', userId).single();
  if (error || !data) {
    if (cached) return true;
    throw new Error('Profile unavailable');
  }
  if (!data.nutrition_profile_updated_at || !data.target_calories) return false;
  if (cached && Date.parse(local!.updatedAt!) >= Date.parse(data.nutrition_profile_updated_at)) return true;

  const macros = { protein: Number(data.target_protein), carbs: Number(data.target_carbs), fat: Number(data.target_fat) };
  const profile: NutritionProfile = {
    goal: data.nutrition_goal, style: data.nutrition_style, age: data.age ?? undefined,
    heightCm: data.height_cm ?? undefined, weightKg: data.weight_kg ?? undefined,
    sex: data.sex ?? undefined, activityLevel: data.activity_level ?? undefined,
    targets: { calories: Number(data.target_calories), ...macros, warnings: [], explanation: [] },
    updatedAt: data.nutrition_profile_updated_at,
  };
  await store.setItem('calorie-tracker.daily-goal', String(profile.targets!.calories));
  await store.setItem('calorie-tracker.macro-goals', JSON.stringify(macros));
  await store.setItem('nutritionProfile', JSON.stringify(profile));
  return true;
}
