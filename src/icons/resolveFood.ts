import catalog from './foods.json';

export type FoodKey = keyof typeof catalog.foods;

function normalize(value: string) {
  return value.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u065f]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const aliases = new Map<string, FoodKey>();
let longest = 1;
for (const key of Object.keys(catalog.foods) as FoodKey[]) {
  for (const alias of catalog.foods[key].aliases) {
    const phrase = normalize(alias);
    aliases.set(phrase, key);
    longest = Math.max(longest, phrase.split(' ').length);
  }
}
const categories = new Map(Object.entries(catalog.categories)) as Map<string, FoodKey>;

// Prefer specific phrases like "peanut butter" over either individual ingredient.
export function resolveFood(name: string, category = ''): FoodKey {
  const words = normalize(name).replace(/^(?:with|without) oil /, '').split(' ');
  for (let length = Math.min(words.length, longest); length > 0; length--) {
    for (let i = 0; i <= words.length - length; i++) {
      const match = aliases.get(words.slice(i, i + length).join(' '));
      if (match) return match;
    }
  }
  return categories.get(normalize(category)) ?? 'meal';
}
