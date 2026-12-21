import { supabase } from '@/src/lib/supabase';
import type { NutritionProfile } from '@/src/utils/nutritionTargets';
import { importOwnGuestData, storageFor } from './accountStorage';
import { loadProfileId } from './sessionProfile';

import { normalizeName, savePlayerName } from './player';

export async function prepareAccount(userId: string, linked: string | null, proposedName?: unknown) {
  const store = storageFor(linked ? userId + '/' + linked : userId);
  if (!linked) await importOwnGuestData(userId);
  let local: NutritionProfile | null = null;
  try {
    local = JSON.parse((await store.getItem('nutritionProfile')) || 'null');
  } catch {
    // Recover from a damaged cache using the owner-scoped profile.
  }
  const cached = !!local?.targets?.calories && !!local.updatedAt;
  const cachedName = normalizeName(await store.getItem('playerName'));
  const id = await loadProfileId();
  if (!supabase || !id) {
    if (!linked && cached && cachedName) return { name: cachedName, complete: true };
    throw new Error('Profile unavailable');
  }
  const { data, error } = await supabase.from('profiles').select(
    'display_name,nutrition_goal,nutrition_style,age,sex,height_cm,weight_kg,activity_level,target_calories,target_protein,target_carbs,target_fat,nutrition_profile_updated_at'
  ).eq('id', id).single();
  if (error || !data) {
    if (!linked && cached && cachedName) return { name: cachedName, complete: true };
    throw new Error('Profile unavailable');
  }
  if (linked && !data.display_name) throw new Error('Linked player unavailable');
  let name = normalizeName(data.display_name);
  if (!linked && !name && normalizeName(proposedName)) name = await savePlayerName(userId, normalizeName(proposedName));
  if (name && name !== cachedName) await store.setItem('playerName', name);
  if (!data.nutrition_profile_updated_at || !data.target_calories) return { name, complete: false };
  if (cached && Date.parse(local!.updatedAt!) >= Date.parse(data.nutrition_profile_updated_at)) return { name, complete: true };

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
  return { name, complete: true };
}
