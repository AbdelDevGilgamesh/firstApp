import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

export function MealBuilderArt({ height }: { height: number }) {
  return (
    <Svg width="100%" height={height} viewBox="0 0 260 130" accessible={false}>
      <Ellipse cx={130} cy={119} rx={59} ry={6} fill="#995122" opacity={0.15} />
      <Path d="M144 78L196 14" stroke="#8D4E2A" strokeWidth={11} strokeLinecap="round" />
      <Path d="M144 75L195 13" stroke="#E79749" strokeWidth={7} strokeLinecap="round" />
      <Ellipse cx={130} cy={63} rx={72} ry={19} fill="#9A411C" />
      <Path d="M74 67Q49 51 68 39Q67 19 89 25Q109 12 111 39Q137 34 132 70Z" fill="#47984F" />
      <Path d="M76 34L102 67M87 46V34M94 55L74 52" stroke="#A8DB6F" strokeWidth={4} strokeLinecap="round" />
      <Path d="M95 66Q88 48 105 46Q109 28 126 33Q142 18 153 39Q169 35 173 52Q189 54 182 72Z" fill="#FFFEED" stroke="#F5DAB6" strokeWidth={2} />
      <Path d="M116 44L120 41M134 37L138 40M137 50L141 47M157 46L161 50" stroke="#EACE9E" strokeWidth={4} strokeLinecap="round" />
      <Circle cx={93} cy={59} r={16} fill="#DC4425" />
      <Circle cx={92} cy={56} r={13} fill="#FF6A47" />
      <Circle cx={87} cy={52} r={4} fill="#FFB3A2" />
      <Circle cx={119} cy={63} r={13} fill="#D84423" />
      <Circle cx={117} cy={61} r={10} fill="#F96738" />
      <Path d="M138 67Q154 33 190 49Q186 70 167 75Z" fill="#73B447" />
      <Path d="M150 66L181 53" stroke="#CBED8B" strokeWidth={4} strokeLinecap="round" />
      <Path d="M102 105H158V116Q158 122 151 122H109Q102 122 102 116Z" fill="#AC461F" />
      <Path d="M59 61Q130 77 201 61Q191 116 130 116Q69 116 59 61" fill="#CD531F" />
      <Path d="M60 61Q130 77 200 61Q180 108 130 108Q78 108 60 61" fill="#F58B35" />
      <Path d="M61 61Q130 76 199 61" stroke="#FFD17D" strokeWidth={8} strokeLinecap="round" fill="none" />
      <Path d="M77 76Q81 85 92 90" stroke="#FFBE67" strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M130 76Q132 87 143 89Q132 91 130 102Q128 91 117 89Q128 87 130 76" fill="#FFF2C3" />
      <Path d="M41 35Q43 47 54 48Q43 50 41 61Q39 50 28 48Q39 47 41 35M211 74Q213 84 223 86Q213 88 211 98Q209 88 199 86Q209 84 211 74" fill="#F4AB29" />
      <Circle cx={218} cy={46} r={4} fill="#F4AA50" />
      <Circle cx={55} cy={88} r={3} fill="#EF8252" />
    </Svg>
  );
}
