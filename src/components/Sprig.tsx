import Svg, { Circle, G, Path } from 'react-native-svg';
import { View } from 'react-native';

const leaves = [
  [69, 48, 12, 1], [65, 50, -65, 0.86], [84, 30, 52, 0.83],
  [81, 31, -18, 0.95], [61, 67, -78, 0.92], [68, 60, 65, 0.75],
  [41, 46, -33, 0.72], [27, 39, -55, 0.63],
];

export function Sprig() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, end: 0 }}>
      <Svg height={84} width={112} viewBox="0 0 112 84">
        <Path d="M61 85Q56 63 85 25M66 53Q46 54 27 39M60 75Q62 68 80 58"
          fill="none" stroke="#87A054" strokeWidth={1.2} />
        {leaves.map(([x, y, angle, size], i) => (
          <G key={i} transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
            <Path d="M0 0Q-15 -10 0 -28Q12 -12 0 0" fill={['#A1C358','#77A245','#B7CC65','#639547'][i % 4]} />
            <Path d="M0 0Q-4 -11 0 -28Q-15 -10 0 0" fill="#467F46" opacity={0.35} />
            <Path d="M0 1Q-3 -10 0 -24M-1 -9L4 -15M-1 -13L-6 -18" fill="none" stroke="#F5F6B6" strokeWidth={0.8} />
          </G>
        ))}
        <Circle cx={28} cy={13} r={2} fill="#E7AB52" />
        <Circle cx={12} cy={50} r={1.5} fill="#AAC750" />
        <Circle cx={99} cy={50} r={2} fill="#F0CE71" />
      </Svg>
    </View>
  );
}
