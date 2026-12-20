import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import app from '../src/icons/app.json';
import catalog from '../src/icons/foods.json';
import foods from '../assets/data/foods.json';
import { resolveFood } from '../src/icons/resolveFood';

function glyphs(family: string) {
  const file = 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/' + family + '.json';
  return JSON.parse(readFileSync(file, 'utf8'));
}

const ion = glyphs('Ionicons');
const material = glyphs('MaterialCommunityIcons');
for (const icon of Object.values(app)) assert.ok(ion[icon], icon);
for (const [key, item] of Object.entries(catalog.foods)) {
  assert.ok(material[item.glyph], key);
  for (const alias of item.aliases) assert.equal(resolveFood(alias), key, alias);
}
for (const [category, key] of Object.entries(catalog.categories)) {
  assert.ok(key in catalog.foods);
  assert.equal(resolveFood('', category), key);
}
for (const { name, category } of foods) {
  assert.notEqual(resolveFood(name), 'meal', name);
  assert.equal(resolveFood(name), resolveFood(name, category), name);
}
for (const [label, key] of Object.entries({
  'Basmati rice (150 g)': 'rice', 'Riz blanc': 'rice', 'أرز مطبوخ': 'rice',
  'With oil chicken breast': 'chicken', 'Chicken salad': 'salad',
  'Peanut butter': 'peanutButter', 'Pineapple': 'pineapple', 'Eggplant': 'meal',
  'Licorice': 'meal', 'Unknown recipe': 'meal', '': 'meal',
})) assert.equal(resolveFood(label), key, label);
console.log('Icon tests passed for', foods.length, 'foods and', Object.keys(app).length, 'app controls.');
