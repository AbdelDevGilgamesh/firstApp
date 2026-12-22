// Compact reserve for partial batches. Values are estimated grams of
// protein, carbohydrate and fat per 100 g, in the stated cooked/raw form.
const foods={
  oats:['Rolled oats',13,68,7], yogurt:['Greek yogurt',10,4,3], milk:['Milk',3,5,3],
  banana:['Banana',1,23,0.3], apple:['Apple',0.3,14,0.2], berries:['Blueberries',1,14,0.3],
  peanut:['Peanut butter',25,20,50], almonds:['Almonds',21,22,50], dates:['Dates',2,75,0.4],
  toast:['Whole wheat bread',12,44,4], egg:['Hard boiled egg',13,1,11],
  avocado:['Avocado',2,9,15], cheese:['Cottage cheese',11,4,4], tomato:['Tomato',1,4,0.2],
  cucumber:['Cucumber',1,4,0.1], carrot:['Carrot',1,10,0.2], spinach:['Spinach',3,4,0.4],
  lemon:['Lemon juice',0,7,0], oil:['Olive oil',0,0,100], hummus:['Hummus',8,14,10],
  rice:['Cooked rice',3,28,0.3], pasta:['Cooked pasta',6,31,1], potato:['Boiled potato',2,20,0.1],
  couscous:['Cooked couscous',4,23,0.2], chicken:['Cooked chicken breast',31,0,4],
  tuna:['Drained canned tuna',25,0,1], beans:['Cooked white beans',9,25,0.5],
  lentils:['Cooked lentils',9,20,0.4], chickpeas:['Cooked chickpeas',9,27,3],
  tofu:['Firm tofu',14,3,8], broccoli:['Steamed broccoli',2,7,0.4],
} as const;
type Recipe=[string,Partial<Record<keyof typeof foods,number>>,string];
const light:Recipe[]=[
  ["Spinach tofu scramble",{tofu:180,spinach:80,tomato:100,oil:6,toast:65},"Crumble tofu into hot oil. Cook with chopped tomato and spinach until hot. Serve with toast."],
  ["Egg and bean breakfast bowl",{egg:100,beans:150,tomato:100,avocado:60},"Warm beans with diced tomato. Top with sliced boiled eggs and avocado."],
  ['Banana oat bowl',{oats:60,milk:180,banana:90,peanut:15},'Simmer oats in milk until creamy. Add banana slices and peanut butter.'],
  ['Blueberry yogurt crunch',{yogurt:220,berries:90,almonds:25,oats:30},'Spoon yogurt into a bowl. Top with berries, oats and chopped almonds.'],
  ['Avocado egg toast',{toast:90,egg:100,avocado:65},'Toast the bread. Mash avocado over it and top with sliced boiled eggs.'],
  ['Apple almond porridge',{oats:65,apple:120,almonds:20,milk:180},'Simmer diced apple with oats and milk until soft. Sprinkle with chopped almonds.'],
  ['Tomato cottage cheese toast',{toast:100,cheese:160,tomato:100,oil:6},'Toast bread. Spread cottage cheese, layer sliced tomato and drizzle with oil.'],
  ['Date and banana smoothie',{milk:200,banana:100,dates:40,peanut:20},'Pit the dates. Blend everything until smooth.'],
  ['Hummus cucumber sandwich',{toast:100,hummus:100,cucumber:80,egg:50},'Spread bread with hummus. Add cucumber slices and sliced boiled egg.'],
  ['Apple and peanut toast',{toast:90,apple:110,peanut:32},'Toast the bread. Spread peanut butter and layer thin apple slices.'],
  ['Date and almond yogurt',{dates:50,yogurt:240,almonds:25},'Chop pitted dates and almonds. Stir into yogurt.'],
  ['Berry oat smoothie',{oats:45,berries:100,banana:90,yogurt:160,milk:90},'Blend oats into a fine meal. Blend again with fruit, milk and yogurt.'],
  ['Cottage cheese fruit bowl',{cheese:200,banana:100,almonds:20,apple:90},'Dice the fruit. Spoon over cottage cheese and finish with almonds.'],
  ['Egg and spinach sandwich',{egg:100,toast:90,spinach:35,yogurt:40,tomato:65},'Mash boiled eggs with yogurt. Fill toasted bread with the egg mixture, spinach and tomato.'],
  ['Carrot hummus plate',{carrot:100,hummus:100,toast:75,cucumber:100},'Cut vegetables and toasted bread into sticks. Serve with hummus.'],
  ['Banana almond toast',{toast:80,banana:100,almonds:20,yogurt:80},'Toast bread and top with yogurt, banana and crushed almonds.'],
];
const mains:Recipe[]=[
  ['Lemon chicken rice',{chicken:140,rice:230,lemon:15,oil:10,broccoli:100},'Heat chicken, broccoli and rice until steaming hot. Dress with lemon and oil.'],
  ['Tuna pasta salad',{tuna:120,pasta:240,tomato:100,cucumber:80,oil:12},'Chop vegetables. Toss with drained tuna, pasta and oil.'],
  ['Chickpea couscous',{chickpeas:170,couscous:220,carrot:80,oil:10,lemon:20},'Grate carrot and fold into fluffy couscous with chickpeas. Dress with oil and lemon.'],
  ['Chicken hummus sandwich',{chicken:130,hummus:65,toast:130,cucumber:90},'Spread hummus on toasted bread. Layer sliced cooked chicken and cucumber.'],
  ['Lentil rice skillet',{rice:200,lentils:195,spinach:100,oil:12,tomato:100},'Soften diced tomato in oil. Stir in lentils, rice and spinach and heat through.'],
  ['Tuna potato bowl',{potato:320,tuna:130,egg:65,oil:12,lemon:20},'Dice the boiled potatoes and egg. Toss with tuna, oil and lemon.'],
  ['Tofu broccoli rice',{tofu:180,broccoli:140,rice:230,oil:10},'Brown diced tofu in oil. Add broccoli and cooked rice and stir until hot.'],
  ['Chicken spinach pasta',{chicken:140,pasta:230,spinach:80,oil:10},'Wilt spinach in oil. Toss with pasta and sliced cooked chicken until hot.'],
  ['White bean toast',{beans:200,toast:115,oil:10,tomato:110},'Simmer diced tomato and beans in oil. Mash lightly and spoon over toast.'],
  ['Lemon lentil potatoes',{lentils:215,potato:245,oil:12,lemon:15,egg:70},'Combine warm lentils and sliced potato. Add a boiled egg and dress with oil and lemon.'],
  ['Tuna and bean salad',{beans:180,tuna:110,cucumber:80,oil:12,toast:80},'Mix beans, chopped cucumber and tuna with olive oil. Serve with toasted bread.'],
  ['Chicken couscous salad',{chicken:140,couscous:260,tomato:100,oil:10,lemon:15},'Dice chicken and tomato. Fold into fluffed couscous with lemon juice and olive oil.'],
  ['Crisp chickpea potatoes',{chickpeas:160,potato:260,oil:13,yogurt:100},'Pan crisp diced potatoes and chickpeas in oil. Serve with yogurt.'],
  ['Tofu noodle skillet',{pasta:220,tofu:160,carrot:80,oil:10},'Sear tofu cubes and grated carrot in oil. Add cooked pasta and toss until hot.'],
  ['Chicken potato skillet',{chicken:150,potato:310,oil:12,broccoli:100},'Brown diced potato in oil. Stir in broccoli and cooked chicken and heat through.'],
  ['Spinach lentil pasta',{lentils:160,pasta:210,spinach:80,tomato:90,oil:12},'Soften chopped tomato in oil. Fold in lentils and spinach. Toss with warm pasta.'],
  ['Chickpea avocado toast',{chickpeas:120,avocado:95,toast:115,lemon:15},'Mash chickpeas and avocado with lemon. Pile onto toasted bread.'],
  ['Rice and egg bowl',{rice:230,egg:125,spinach:80,avocado:85},'Wilt spinach with hot rice. Top with sliced egg and avocado.'],
  ['Tomato bean pasta',{pasta:220,beans:160,tomato:130,oil:10},'Simmer chopped tomatoes and beans in olive oil. Stir through warm pasta.'],
  ['Lentil couscous salad',{lentils:185,couscous:200,cucumber:85,oil:12,egg:65},'Toss couscous and lentils with chopped cucumber and oil. Add sliced egg.'],
  ['Tofu potato hash',{tofu:170,potato:300,spinach:100,oil:12},'Brown tofu and diced potato in oil. Stir in spinach until wilted.'],
  ['Chickpea rice salad',{rice:190,chickpeas:140,lemon:20,cucumber:80,oil:12},'Combine chickpeas and rice with diced cucumber. Add lemon juice and oil.'],
];
export function reserveMeals(slot:string,kcal:number){
  const list=slot==='Breakfast'||slot.startsWith('Snack')?light:mains;
  const offset=slot==='Dinner'?11:slot==='Snack'?7:slot==='Snack 2'?12:slot==='Snack 3'?4:0;
  return [...list.slice(offset),...list.slice(0,offset)].map(([name,weights,preparation])=>{
    let protein=0,carbs=0,fat=0;
    const ingredients=Object.entries(weights).map(([key,grams])=>{
      const [english,p,c,f]=foods[key as keyof typeof foods];
      protein+=p*grams/100;carbs+=c*grams/100;fat+=f*grams/100;
      return {english,grams};
    });
    const calories=Math.round(4*(protein+carbs)+9*fat);
    const scale=kcal/calories;
    return {name,slot,preparation,minutes:15,calories:kcal,protein:protein*scale,carbs:carbs*scale,fat:fat*scale,
      ingredients:ingredients.map(i=>({...i,grams:i.grams*scale}))};
  });
}
