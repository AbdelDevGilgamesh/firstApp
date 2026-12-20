import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";

export function StarCoin({ size = 28 }: { size?: number } = {}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" accessible={false}>
      <Defs>
        <LinearGradient id="coinRim" x1="0%" y1="0%" x2="35%" y2="100%">
          <Stop offset="0" stopColor="#FFF9B2" />
          <Stop offset="0.48" stopColor="#FFDB4E" />
          <Stop offset="1" stopColor="#FF9A12" />
        </LinearGradient>
      </Defs>
      <Circle cx={16} cy={17} r={14.5} fill="#B8620C" stroke="#734014" />
      <Circle cx={16} cy={15} r={14} fill="url(#coinRim)" stroke="#FFCE36" />
      <Circle cx={16} cy={15} r={10.6} fill="#F8A40C" stroke="#D77B08" strokeWidth={1.3} />
      <Path d="M16 6.3 18.7 11.8 24.8 12.7 20.4 17 21.4 23 16 20.2 10.6 23 11.6 17 7.2 12.7 13.3 11.8Z"
        fill="#FFF397" stroke="#C56D06" strokeWidth={1.2} strokeLinejoin="round" />
      <Path d="M16 7.8 16 15 8.9 13.1 13.7 12.4Z" fill="#FFFFFF" />
      <Path d="M5 10Q7.2 5.6 12 4" fill="none" stroke="#FFFDE2" strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}
