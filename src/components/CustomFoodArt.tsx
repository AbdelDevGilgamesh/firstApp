import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

export function CustomFoodArt({ height }: { height: number }) {
  return (
    <Svg width="100%" height={height} viewBox="0 0 260 130" accessible={false}>
      <Ellipse cx={130} cy={117} rx={68} ry={7} fill="#7647AE" opacity={0.17} />
      <Path d="M60 72L130 50L200 72V87L140 114Q132 118 123 114L60 88Z" fill="#BD602B" />
      <Path d="M64 74L130 53L196 74V83L135 109Q130 111 124 109L64 84Z" fill="#FFD28A" />
      <Path d="M57 71Q48 61 69 57L176 48Q205 51 196 64Q213 80 189 79Q184 97 168 87Q162 104 144 95Q131 108 117 96Q100 101 92 88Q73 96 72 81Q52 85 57 71" fill="#369252" />
      <Path d="M61 64L131 41L199 62L191 73L174 76L161 87L146 86L126 96L110 88L95 87L82 77L63 76Z" fill="#97D657" />
      <Path d="M62 57L190 49Q207 56 194 68L134 93L66 70Q58 68 62 57" fill="#C63927" />
      <Path d="M66 54L196 49L192 64L131 88L66 65Z" fill="#FF6B4C" />
      <Path d="M58 54L122 26L202 54L181 68L177 81L158 73L135 85L106 77L87 83L80 70Z" fill="#FFB221" />
      <Path d="M60 43Q50 37 66 31L121 12Q131 8 142 12L194 32Q205 36 201 44V55L138 79Q130 82 121 79L59 55Z" fill="#BC6025" />
      <Path d="M64 34L126 13Q131 11 138 14L197 35Q205 39 197 43L136 68Q130 71 122 68L62 45Q53 39 64 34" fill="#F29B44" />
      <Path d="M73 36L126 18Q132 16 140 20L190 37Q195 40 185 43L137 62Q130 65 122 62L72 44Q62 40 73 36" fill="#FFE0A0" />
      <Path d="M101 38L128 28M117 45L144 35M133 52L160 42" stroke="#EAA358" strokeWidth={5} strokeLinecap="round" />
      <Circle cx={189} cy={92} r={20} fill="#5436A7" />
      <Circle cx={189} cy={89} r={19} fill="#9467F2" stroke="#D7C6FF" strokeWidth={2} />
      <Path d="M181 89H197M189 81V97" stroke="white" strokeWidth={5} strokeLinecap="round" />
      <Path d="M39 42Q41 54 52 55Q41 57 39 68Q37 57 26 55Q37 54 39 42M214 17Q216 27 226 29Q216 31 214 41Q212 31 202 29Q212 27 214 17" fill="#A575F1" />
      <Circle cx={53} cy={91} r={4} fill="#F4AA50" />
      <Circle cx={221} cy={62} r={3} fill="#EFAC52" />
    </Svg>
  );
}
