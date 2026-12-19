import Svg, { Path, G, Ellipse } from 'react-native-svg';

// A small two-colour tomato print for the journal. The slice is drawn separately.
export function Harvest({ width = 116 }: { width?: number }) {
  return <Svg accessible={false} pointerEvents="none" width={width} height={width * .68} viewBox="0 0 164 112">
    <Ellipse cx={79} cy={95} rx={65} ry={5} fill="#907045" opacity={0.14}/>
    <Path fill="#E75534" d="M51 30C25 22 7 43 10 63C13 90 48 104 74 91C102 88 112 50 91 35Q78 24 65 29Z"/>
    <Path fill="#B43623" d="M13 67Q32 101 64 87Q84 80 86 57Q94 74 79 89Q49 108 22 85Z"/>
    <Path fill="#FF9868" d="M18 56Q22 34 42 35Q25 44 18 56M25 60Q27 48 35 46Z"/>
    <Path fill="#28533B" d="M56 34L34 25L51 26L44 16L59 28Q73 11 89 16L69 30L87 34L68 36L73 46L58 37L41 45Z"/>
    <Path stroke="#325C40" strokeWidth={4} strokeLinecap="round" fill="none" d="M58 33Q54 17 63 9"/>
    <Path fill="#527342" d="M90 55Q105 4 150 11Q134 52 90 55"/>
    <Path fill="#254B36" d="M91 54Q132 24 146 14Q131 48 91 54"/>
    <Path fill="none" stroke="#D4D79B" strokeWidth={1.6} d="M94 52L138 20M116 36L118 23M120 34L131 32"/>
    <G rotation={-13} origin="112,77">
      <Path fill="#C13D23" d="M65 66Q77 106 114 106Q147 102 157 66Z"/>
      <Path fill="#FD7445" stroke="#FFB47B" strokeWidth={3} d="M66 65Q70 46 112 46Q149 46 156 66Q152 85 114 87Q71 87 66 65"/>
      <Path fill="#C33721" d="M75 65Q78 54 103 53L93 65L103 79Q78 76 75 65M144 65Q140 54 119 53L128 65L118 79Q142 77 144 65"/>
      <Path fill="#FFCA8F" d="M94 65L111 58L127 65L111 70Z"/>
      {[84,90,96,124,130,136].map((x,i)=><G key={x}><Ellipse cx={x} cy={i%3===0?64:59} rx={2.4} ry={1.4} fill="#FDE2A0"/><Ellipse cx={x+1} cy={i%3===2?68:72} rx={2} ry={1.5} fill="#FDE2A0"/></G>)}
    </G>
  </Svg>;
}
