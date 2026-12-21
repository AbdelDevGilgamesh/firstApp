import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

export function ProductScanArt({ height }: { height: number }) {
  return (
    <Svg width="100%" height={height} viewBox="0 0 280 176" accessible={false}>
      <Ellipse cx={140} cy={158} rx={64} ry={8} fill="#255BB2" opacity={0.18} />
      <Path d="M83 39L111 18H197V132L170 154H83Z" fill="#2656BC" />
      <Path d="M83 39L111 15H197L169 39Z" fill="#87C6FF" />
      <Path d="M169 39L197 15V130L169 154Z" fill="#204FA8" />
      <Path d="M83 39H169V150H83Z" fill="#4586EF" />
      <Path d="M83 40H169" stroke="#A6DBFF" strokeWidth={3} />
      <Path d="M176 53L190 41M176 61L190 49M176 69L186 60" stroke="#588CE9" strokeWidth={3} strokeLinecap="round" />
      <Path d="M119 26H165" stroke="#5195ED" strokeWidth={5} strokeLinecap="round" />
      <Rect x={93} y={58} width={66} height={72} rx={7} fill="#FCFEFF" />
      <Path d="M101 70V116M105 70V112M116 70V112M120 70V112M134 70V112M144 70V112M151 70V116" stroke="#183863" strokeWidth={2} />
      <Path d="M111 70V112M127 70V116M139 70V112M148 70V112" stroke="#183863" strokeWidth={4} />
      <Path d="M80 23H67Q58 23 58 32V49M200 23H213Q222 23 222 32V49M58 124V141Q58 150 67 150H78M202 150H213Q222 150 222 141V124"
        stroke="#558FF7" strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M62 92H218" stroke="#25EACA" strokeWidth={10} opacity={0.32} strokeLinecap="round" />
      <Path d="M62 92H218" stroke="#11C7A7" strokeWidth={4} strokeLinecap="round" />
      <Path d="M246 43Q247 56 260 57Q247 59 246 71Q244 59 232 57Q244 56 246 43M34 103Q36 114 46 115Q36 117 34 127Q32 117 22 115Q32 114 34 103" fill="#EBA725" />
      <Circle cx={36} cy={63} r={4} fill="#71A9F4" />
      <Circle cx={242} cy={120} r={3} fill="#71A9F4" />
    </Svg>
  );
}
