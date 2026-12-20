import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

import type { FoodKey } from './resolveFood';

export function FoodArt({ food, size, fallback }: {
  food: FoodKey; size: number; fallback: React.ReactElement;
}) {
  const shape = drawing(food);
  return shape ? <Svg width={size} height={size} viewBox="0 0 48 48">{shape}</Svg> : fallback;
}

function drawing(food: FoodKey) {
  if (food === 'chicken') return <>
    <Path d="M23 31L14 39C15 46 6 45 7 40C1 39 4 31 10 34L18 25Z" fill="#FCE7C2" stroke="#A25826" strokeWidth="1.6"/>
    <Path d="M14 27C19 20 15 12 26 7C40 1 50 23 36 30C29 34 26 30 21 34Q14 34 14 27Z" fill="#EE9033" stroke="#873A19" strokeWidth="1.7"/>
    <Path d="M16 30C28 26 41 26 39 13Q47 31 25 31L21 34Z" fill="#BD4C19"/>
    <Path d="M23 17Q25 11 31 11" stroke="#FFD580" strokeWidth="4" strokeLinecap="round"/>
  </>;
  if (food === 'egg') return <>
    <Path d="M6 19C6 2 28 4 32 10C39 18 48 18 42 31S28 38 21 41C10 45 1 35 5 27Z" fill="#FFFCED" stroke="#B68956" strokeWidth="1.6"/>
    <Circle cx="23" cy="24" r="10" fill="#FC940A"/><Circle cx="22" cy="22" r="8" fill="#FFBF17"/>
    <Ellipse cx="20" cy="19" rx="3" ry="1.8" fill="#FFF1A6"/>
  </>;
  if (food === 'fish') return <>
    <Path d="M4 23L6 11L15 18Q30 4 45 24Q32 42 15 29L5 36Z" fill="#80C6E7" stroke="#23425A" strokeWidth="1.8"/>
    <Path d="M15 19Q28 13 43 23Q31 6 15 19" fill="#376493"/>
    <Path d="M31 15Q24 24 32 33M23 22L16 24L23 27" stroke="#23425A" strokeWidth="1.6" fill="none"/>
    <Circle cx="36" cy="22" r="2" fill="#11233A"/>
  </>;
  if (food === 'rice' || food === 'oats') return <>
    <Path d="M6 23Q7 15 12 15Q13 9 20 10Q23 5 29 10Q36 8 36 15Q42 16 42 23" fill="#FFFAEB" stroke="#B9A88E" strokeWidth="1.6"/>
    <Path d="M12 18l3 -2M22 13l1 2M28 12l3 1M34 18l2 1M20 19l2 -1" stroke="#DDC69A" strokeWidth="2" strokeLinecap="round"/>
    <Path d="M4 22H44Q42 35 32 38V41H16V38Q6 34 4 22Z" fill="#4378E8" stroke="#183B8D" strokeWidth="1.6"/>
    <Path d="M8 26H40M13 30H35" stroke="#D2EDFF" strokeWidth="2"/>
    {food === 'oats' && <><Circle cx="16" cy="15" r="4" fill="#EB5241"/><Circle cx="23" cy="17" r="3" fill="#313973"/><Circle cx="29" cy="13" r="4" fill="#DE3635"/></>}
  </>;
  if (food === 'banana') return <>
    <Path d="M31 5L36 4L37 11C55 35 19 51 5 32L5 29C24 34 35 20 31 5Z" fill="#FFD339" stroke="#95601A" strokeWidth="1.8"/>
    <Path d="M11 33Q33 39 37 17" fill="none" stroke="#FFF08A" strokeWidth="3"/>
  </>;
  if (food === 'apple') return <>
    <Path d="M24 14C5 2 -2 29 17 42L24 40L31 42C50 25 41 3 24 14" fill="#EE503D" stroke="#A62824" strokeWidth="1.6"/>
    <Path d="M24 16L21 5" stroke="#663716" strokeWidth="3"/><Path d="M24 12Q24 2 37 4Q35 12 24 12" fill="#41A159"/>
    <Path d="M12 25Q11 19 16 18" stroke="#FFBC99" strokeWidth="3" fill="none" strokeLinecap="round"/>
  </>;
  if (food === 'orange' || food === 'tomato') return <>
    <Circle cx="24" cy="26" r="17" fill={food === 'tomato' ? '#EB4532' : '#FF9C16'} stroke={food === 'tomato' ? '#AE3022' : '#CA6415'} strokeWidth="1.6"/>
    <Path d="M12 24Q13 18 18 17" fill="none" stroke="#FFF0BE" strokeWidth="3" strokeLinecap="round"/>
    <Path d="M24 10Q20 1 10 5Q14 11 24 10Q36 12 37 4Q26 2 24 10" fill="#489C42"/>
    {food === 'tomato' && <Path d="M24 7L13 14L21 13L24 19L28 13L35 15L29 8Z" fill="#35753D"/>}
  </>;
  if (food === 'avocado') return <>
    <Path d="M15 12C17 1 31 1 34 13S47 30 36 40C26 49 4 42 8 27Z" fill="#AED654" stroke="#377648" strokeWidth="3"/>
    <Ellipse cx="24" cy="28" rx="12" ry="13" fill="#F9E887"/>
    <Circle cx="24" cy="29" r="8" fill="#954823"/><Circle cx="21" cy="26" r="2" fill="#D89762"/>
  </>;
  if (food === 'potato' || food === 'sweetPotato') return <>
    <Path d="M7 24C15 15 14 8 29 7S49 24 36 35S-1 42 7 24Z" fill={food === 'potato' ? '#EABA74' : '#D16E62'} stroke="#885129" strokeWidth="2"/>
    <Path d="M13 26L18 20M20 17L23 14" stroke="#FFF0C4" strokeWidth="3" strokeLinecap="round"/>
    <Path d="M30 15h2M20 31h2M31 26h2M11 33h2" stroke="#A76938" strokeWidth="3" strokeLinecap="round"/>
  </>;
  if (food === 'milk' || food === 'juice' || food === 'orangeJuice' || food === 'water' || food === 'protein') return <>
    <Path d="M9 7H39L35 42H13Z" stroke="#467CA4" strokeWidth="2" fill="#DCEDFC"/>
    <Path d="M12 16Q21 20 36 15L33 40H15Z" fill={food === 'milk' ? '#FFFFFF' : food === 'water' ? '#48ADFA' : food === 'protein' ? '#B693E4' : '#FFAD13'}/>
    <Path d="M16 11L18 33" stroke="#FFFFFF" opacity="0.75" strokeWidth="3" strokeLinecap="round"/>
  </>;
  if (food === 'coffee' || food === 'tea') return <>
    <Path d="M34 20Q49 17 43 29Q40 34 33 33" fill="none" stroke="#26739B" strokeWidth="4"/>
    <Path d="M6 18H37Q37 38 27 39H16Q6 38 6 18Z" fill="#7FC9DB" stroke="#24587C" strokeWidth="2"/>
    <Ellipse cx="21.5" cy="18" rx="15.5" ry="5" fill={food === 'tea' ? '#BC8B32' : '#713A20'} stroke="#24587C" strokeWidth="1.6"/>
    <Path d="M15 11Q11 8 15 4M24 10Q20 7 25 3" stroke="#95A9AF" strokeWidth="2.4" strokeLinecap="round" fill="none"/>
    <Path d="M6 41H38" stroke="#24587C" strokeWidth="2.5" strokeLinecap="round"/>
  </>;
  if (food === 'couscous' || food === 'salad' || food === 'harira' || food === 'lentils' || food === 'yogurt' || food === 'soup') return <>
    <Ellipse cx="24" cy="22" rx="19" ry="10" fill={food === 'yogurt' ? '#FFFAF4' : food === 'salad' ? '#8BC65B' : food === 'couscous' ? '#F9CC69' : '#D57634'} stroke="#8B5531" strokeWidth="2"/>
    <Path d="M5 22Q24 33 43 22Q41 38 24 40Q7 38 5 22Z" fill="#13A89F" stroke="#155862" strokeWidth="1.7"/>
    <Path d="M13 30Q23 35 35 30" stroke="#AAF2DB" fill="none" strokeWidth="2"/>
    <Circle cx="16" cy="19" r="3.7" fill="#EB3C32"/><Circle cx="30" cy="22" r="3.6" fill={food === 'yogurt' ? '#6A467F' : '#257547'}/>
    <Path d="M25 17Q21 5 35 7Q33 16 25 17" fill="#4E973E"/>
  </>;
  if (food === 'tagine') return <>
    <Path d="M4 29H44L39 38Q24 44 9 38Z" fill="#DA7843" stroke="#813920" strokeWidth="2"/>
    <Path d="M5 29Q18 17 21 8H27Q30 17 43 29Z" fill="#F3A95A" stroke="#813920" strokeWidth="2"/>
    <Path d="M12 23H36M8 27H40M19 7H29" stroke="#A44922" strokeWidth="3" strokeLinecap="round"/>
    <Path d="M10 33L15 36L20 33L25 36L30 33L35 36L39 33" stroke="#FFDE95" strokeWidth="2" fill="none"/>
  </>;
  if (food === 'pancakes' || food === 'flatbread') return <>
    {[32, 25, 18].map(y => <Ellipse key={y} cx="24" cy={y} rx="19" ry="8" fill="#F7BD55" stroke="#A75923" strokeWidth="2"/>)}
    <Path d="M16 15L26 12L33 16L23 20Z" fill="#FFF5AC" stroke="#D68A29" strokeWidth="1.5"/>
  </>;
  if (food === 'oil') return <>
    <Path d="M18 6H30V16Q36 19 36 25V41H12V25Q12 19 18 16Z" fill="#BDD369" stroke="#426A2C" strokeWidth="2"/>
    <Path d="M15 24H33V39H15Z" fill="#E5B61D"/><Path d="M18 6H30" stroke="#956332" strokeWidth="6"/>
    <Path d="M18 35Q18 25 30 27Q28 35 18 35" fill="#48803B"/>
  </>;
  if (food === 'broccoli') return <>
    <Path d="M20 42L18 29L10 21L16 17L24 26L32 17L38 24L29 30L28 42Z" fill="#93C957" stroke="#29623A" strokeWidth="2"/>
    {[[13,19],[24,12],[35,19],[23,22]].map(([x,y])=><Circle key={x} cx={x} cy={y} r={9} fill="#419F4F" stroke="#246F44" strokeWidth="1.6"/>)}
  </>;
  if (food === 'fries') return <>
    <Path d="M15 29L9 9M20 29L19 5M26 27L29 9M32 26L39 6" stroke="#E59A15" strokeWidth="6"/>
    <Path d="M8 18Q24 28 40 18L35 42H13Z" fill="#EB4D35" stroke="#A12E25" strokeWidth="2"/>
    <Circle cx="24" cy="32" r="4" fill="#FFDD62"/>
  </>;
  if (food === 'chocolate') return <>
    <Path d="M12 4H36V44H12Z" fill="#63331F"/>
    {[0,1,2].map(i=><Path key={i} d={`M14 ${6+13*i}h9v10h-9Z M25 ${6+13*i}h9v10h-9Z`} fill="#AB663F" stroke="#E7A570" strokeWidth="1"/>)}
  </>;
  if (food === 'strawberry') return <>
    <Path d="M24 43Q-9 9 24 10Q57 9 24 43Z" fill="#EF4842" stroke="#A52821" strokeWidth="2"/>
    <Path d="M23 10L14 4L17 11L10 16L22 14L27 20L28 13L38 14L30 9L31 4Z" fill="#428A41"/>
    <Path d="M15 21h2M24 24h2M31 19h2M22 31h2" stroke="#FFE18E" strokeWidth="3"/>
  </>;
  return null;
}
