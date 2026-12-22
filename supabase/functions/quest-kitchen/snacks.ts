// Match actual ingredients, independently of the recipe title and AI explanation.
// This is a conservative filter, not an allergen certification.
const clean = (s:string) => s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const split = (s:string='') => s.split(/[,;،、，\n/]+|\s+(?:and|et|und|y|e|&)\s+/iu).map(clean).filter(Boolean);
const aliases = [
  'peanut|peanuts|groundnut|groundnuts|arachide|arachides|cacahuete|cacahuetes|cacahuate|cacahuates|amendoim|erdnuss|erdnusse|فول سوداني|الفول السوداني|花生',
  'dairy|dairy products|milk products|produits laitiers|lacteos|laticinios|milchprodukte|الالبان|乳制品',
  'milk|lait|leche|leite|milch|حليب|牛奶',
  'yogurt|yoghurt|yaourt|yogur|iogurte|joghurt|زبادي|酸奶',
  'cheese|fromage|queso|queijo|kase|جبن|奶酪',
  'gluten|glutenes|غلوتين|جلوتين|麸质',
  'wheat|ble|trigo|weizen|قمح|小麦',
  'bread|pain|pan|pao|brot|خبز|面包',
  'egg|eggs|oeuf|oeufs|œuf|œufs|huevo|huevos|ovo|ovos|ei|eier|بيض|鸡蛋',
  'nuts|nut|tree nuts|fruits a coque|frutos secos|nusse|مكسرات|坚果',
  'oats|oat|oatmeal|avoine|avena|aveia|hafer|شوفان|燕麦',
  'berries|berry|fruits rouges|frutos rojos|beeren|توت|浆果',
  'fruit|fruits|fruta|frutas|obst|فواكه|水果',
  'chicken|poulet|pollo|frango|hahnchen|دجاج|鸡肉',
  'soy|soya|soybean|soja|صويا|大豆',
  'fish|poisson|pescado|peixe|fisch|سمك|鱼',
  'almond|almonds|amande|amandes|almendra|almendras|mandel|mandeln|amendoa|amendoas|لوز|杏仁',
  'peanut butter|beurre de cacahuete|mantequilla de mani|erdnussbutter|花生酱',
  'rice|riz|arroz|reis|ارز|米饭',
].map(row=>row.split('|').map(clean));
const groups:Record<string,string[]> = {
  dairy:['milk','yogurt','cheese','cream','butter','ghee','whey','casein','kefir','skyr','labneh','quark','curd','paneer','mozzarella','ricotta','feta','cheddar','parmesan'],
  cheese:['paneer','mozzarella','ricotta','feta','cheddar','parmesan'],
  bread:['toast','bagel','pita','baguette','flatbread','brioche','khobz'],
  gluten:['bread','wheat','rye','barley','seitan','couscous','semolina','bulgur','pasta','tortilla','cracker','pretzel','wrap','spelt','msemen','croissant'],
  nuts:['peanut','almond','walnut','cashew','pistachio','hazelnut','pecan','macadamia','brazil nut','pine nut'],
  berries:['strawberry','raspberry','blueberry','blackberry'],
  fruit:['berries','apple','banana','date','orange','mango','pear','grape','kiwi','peach','melon','pineapple','fig','apricot'],
  soy:['tofu','edamame','tempeh','miso'],
  fish:['salmon','tuna','sardine','mackerel','anchovy'],
  sesame:['tahini','hummus'], chickpea:['hummus'], egg:['omelet','omelette','mayonnaise'],
};
function includesFood(line:string, term:string):boolean {
  if (/\p{Script=Han}/u.test(term)) return line.includes(term);
  const plural = /[^aeiou]y$/.test(term) ? term.slice(0,-1)+'ies' : term+'s';
  const singular = term.endsWith('ies') ? term.slice(0,-3)+'y' : term.endsWith('s') ? term.slice(0,-1) : term;
  const words=' '+line+' ';
  return [term,plural,singular,term+'es',term.replace(/(o|ch|sh|x)es$/,'$1')].some(v=>v && words.includes(' '+v+' '));
}
function matches(line:string, term:string):boolean {
  const terms=aliases.find(row=>row.includes(term)) ?? [term];
  const key=terms[0];
  if (['dairy','milk','butter','cream','yogurt'].includes(key)) {
    line=line.replace(/\b(peanut|almond|cashew|seed|sunflower|cocoa|apple) butter\b/g,'$1')
      .replace(/\b(soy|oat|almond|coconut|rice|cashew) (milk|cream|yogurt)\b/g,'$1');
  }
  return terms.some(v=>includesFood(line,v)) || (Object.hasOwn(groups,key) && groups[key].some(v=>matches(line,v)));
}

// Require recognizable foods and a real snack base, not just spices or flavorings.
const bases = new Set((`apple banana date orange mango pear grape kiwi peach melon pineapple fig apricot fruit berry
strawberry raspberry blueberry blackberry cherry watermelon plum raisin cranberry coconut lemon tangerine
avocado tomato cucumber carrot pepper spinach lettuce kale broccoli celery zucchini cauliflower mushroom
potato corn popcorn bean lentil pea chickpea hummus tahini edamame tofu tempeh soy olive radish beetroot
egg omelet omelette chicken turkey beef ham tuna salmon sardine mackerel shrimp fish
bread toast tortilla wrap pita bagel baguette flatbread cracker crispbread pretzel cake biscuit muffin
khobz msemen baghrir batbout pancake waffle wheat cereal granola muesli oat oatmeal rice quinoa couscous
milk yogurt yoghurt skyr kefir labneh cheese mozzarella parmesan cheddar feta ricotta paneer quark
almond peanut cashew walnut pistachio pecan hazelnut nut seed chia flaxseed sunflower pumpkin
chocolate pudding smoothie pasta spaghetti noodle macaroni penne couscous barley bulgur lentil
lamb steak pork meatball turkey cod tilapia prawn seafood seitan tempeh chickpea falafel
spinach cauliflower cabbage eggplant aubergine courgette zucchini asparagus leek artichoke kale
mushroom pea greenbean meat broccoli beet root yam squash plantain vegetable tofu masala curry
potato ramen tortilla burger steak polenta millet buckwheat farro sardine halloumi`).split(/\s+/));
const extras = new Set((`water cinnamon spice cardamom nutmeg paprika chili cumin turmeric garlic onion ginger parsley coriander
cilantro basil oregano mint thyme chive dill zaatar lemon lime vinegar salt oil pepper honey syrup
cocoa cacao vanilla sugar butter cream jam mustard mayonnaise sauce powder flour extract seasoning
clove scallion shallot rosemary bay saffron hanout jalapeno bicarbonate baking vanilla maple sesame flax zest coconut yeast baking dressing pesto salsa guacamole pickle caper agave stock broth oregano curry vinegar ginger cumin basil parsley mustard spice harissa paste bouillon`).split(/\s+/));
function known(line:string, vocabulary:Set<string>) {
  return line.split(' ').some(word=>vocabulary.has(word) || vocabulary.has(word.replace(/ies$/,'y').replace(/s$/,'')) ||
    vocabulary.has(word.replace(/es$/,'')));
}

export type RecentSnack = { name:string; foods?:string[] };
type Snack = RecentSnack & {portion:string; calories:number; protein:number; carbs:number; fat:number; ingredients:{name:string;english:string}[]};
type Preferences = {likes?:string; avoid?:string; snackKcal?:number};
const titleKey=(s:string)=>clean(s).split(' ').filter(w=>!['and','with','the','a','fresh','easy','quick','simple','classic'].includes(w)).sort().join(' ');
const core=(foods:string[])=>new Set(foods.map(v=>clean(v).replace(/\b(greek|plain|fresh|raw|sliced|chopped|roasted|toasted|unsweetened|cooked|whole grain|whole wheat|low fat)\b/g,'').trim())
  .filter(v=>v && !/^(salt|pepper|water|cinnamon|honey|olive oil|lemon juice|vanilla)$/.test(v)));
function repeats(a:RecentSnack,b:RecentSnack) {
  if(titleKey(a.name)===titleKey(b.name)) return true;
  const left=core(a.foods??[]),right=core(b.foods??[]);
  const common=[...left].filter(v=>right.has(v)).length;
  return common>0 && (common===Math.max(left.size,right.size) ||
    (common>=2 && common===Math.min(left.size,right.size) && Math.abs(left.size-right.size)<=1));
}

export function checkChoices(meals:Snack[], prefs:Preferences={}, recent:RecentSnack[]=[], language?:string, mealNotes?:string) {
  const avoid=split(prefs.avoid), likes=split(prefs.likes);
  const seen=[...recent];
  for (const dish of meals) {
    if (prefs.snackKcal!=null && dish.calories!==prefs.snackKcal) throw Error('target');
    const foods=dish.ingredients.map(i=>clean(i.english));
    const lines=[...foods,...dish.ingredients.map(i=>clean(i.name))];
    // Ignore the descriptive label in a title or method, never in ingredient checks.
    // A dish called "gluten-free" containing wheat still fails.
    const description=[dish.name,dish.portion].map(s=>clean(s).replace(/\bgluten free\b/g,' '));
    if (avoid.some(v=>[...lines,...description].some(line=>matches(line,v)))) throw Error('excluded');
    // Validate each visible serving, never credit a mention in the title or instructions.
    const ingredients=language==='en' ? dish.ingredients.map(i=>clean(i.name)) : lines;
    if (likes.length && !likes.some(v=>ingredients.some(line=>matches(line,v)))) throw Error('likes');
    if (foods.some(v=>!v || ['gluten','dairy','protein','carbs','fat','fiber','fibre','sugar substitute'].includes(v))) throw Error('quality');
    if (!foods.some(v=>known(v,bases)) || foods.some(v=>!known(v,bases) && !known(v,extras))) throw Error('quality');
    // Where we can identify a starting food, require continuity with the user's meal.
    if (mealNotes && language==='en') {
      const anchors=clean(mealNotes).split(' ').filter(word=>known(word,bases) && !avoid.some(v=>matches(word,v)));
      if (anchors.length && !anchors.some(word=>lines.some(line=>matches(line,word)))) throw Error('meal');
    }
    const energy=4*(dish.protein+dish.carbs)+9*dish.fat;
    if (!energy || Math.abs(energy-dish.calories)>Math.max(20,dish.calories*0.25)) throw Error('quality');
    const recipe={name:dish.name,foods};
    if (seen.some(old=>repeats(old,recipe))) throw Error('duplicate');
    seen.push(recipe);
  }
}
