import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

// Small, name-specific drawings. Unrecognized foods use the category icon.
export function Harvest({ name, size, fallback }: { name: string; size: number; fallback: React.ReactElement }) {
  const shape = drawing(name);
  return shape ? <Svg width={size} height={size} viewBox="0 0 48 48">{shape}</Svg> : fallback;
}

function drawing(name: string) {
  if (/chicken|drumstick|poulet/i.test(name)) return <>
    <Path d="M23 31L14 39C15 46 6 45 7 40C1 39 4 31 10 34L18 25Z" fill="#FCE7C2" stroke="#A25826" strokeWidth="1.6"/>
    <Path d="M14 27C19 20 15 12 26 7C40 1 50 23 36 30C29 34 26 30 21 34Q14 34 14 27Z" fill="#EE9033" stroke="#873A19" strokeWidth="1.7"/>
    <Path d="M16 30C28 26 41 26 39 13Q47 31 25 31L21 34Z" fill="#BD4C19"/>
    <Path d="M23 17Q25 11 31 11" stroke="#FFD580" strokeWidth="4" strokeLinecap="round"/>
  </>;
  if (/egg|oeuf|œuf/i.test(name)) return <>
    <Path d="M6 19C6 2 28 4 32 10C39 18 48 18 42 31S28 38 21 41C10 45 1 35 5 27Z" fill="#FFFCED" stroke="#B68956" strokeWidth="1.6"/>
    <Circle cx="23" cy="24" r="10" fill="#FC940A"/><Circle cx="22" cy="22" r="8" fill="#FFBF17"/>
    <Ellipse cx="20" cy="19" rx="3" ry="1.8" fill="#FFF1A6"/>
  </>;
  if (/tuna|salmon|fish|thon/i.test(name)) return <>
    <Path d="M4 23L6 11L15 18Q30 4 45 24Q32 42 15 29L5 36Z" fill="#80C6E7" stroke="#23425A" strokeWidth="1.8"/>
    <Path d="M15 19Q28 13 43 23Q31 6 15 19" fill="#376493"/>
    <Path d="M31 15Q24 24 32 33M23 22L16 24L23 27" stroke="#23425A" strokeWidth="1.6" fill="none"/>
    <Circle cx="36" cy="22" r="2" fill="#11233A"/>
  </>;
  if (/rice|oat|porridge|riz\b/i.test(name)) return <>
    <Path d="M6 23Q7 15 12 15Q13 9 20 10Q23 5 29 10Q36 8 36 15Q42 16 42 23" fill="#FFFAEB" stroke="#B9A88E" strokeWidth="1.6"/>
    <Path d="M4 22H44Q42 35 32 38V41H16V38Q6 34 4 22Z" fill="#4378E8" stroke="#183B8D" strokeWidth="1.6"/>
    <Path d="M8 26H40M13 30H35" stroke="#D2EDFF" strokeWidth="2"/>
    {/oat|porridge/i.test(name) && <><Circle cx="16" cy="15" r="4" fill="#EB5241"/><Circle cx="23" cy="17" r="3" fill="#313973"/><Circle cx="29" cy="13" r="4" fill="#DE3635"/></>}
  </>;
  if (/banana|banane/i.test(name)) return <>
    <Path d="M31 5L36 4L37 11C55 35 19 51 5 32L5 29C24 34 35 20 31 5Z" fill="#FFD339" stroke="#95601A" strokeWidth="1.8"/>
    <Path d="M11 33Q33 39 37 17" fill="none" stroke="#FFF08A" strokeWidth="3"/>
  </>;
  if (/apple|pomme$/i.test(name)) return <>
    <Path d="M24 14C5 2 -2 29 17 42L24 40L31 42C50 25 41 3 24 14" fill="#EE503D" stroke="#A62824" strokeWidth="1.6"/>
    <Path d="M24 16L21 5" stroke="#663716" strokeWidth="3"/><Path d="M24 12Q24 2 37 4Q35 12 24 12" fill="#41A159"/>
    <Path d="M12 25Q11 19 16 18" stroke="#FFBC99" strokeWidth="3" fill="none" strokeLinecap="round"/>
  </>;
  return null;
}
