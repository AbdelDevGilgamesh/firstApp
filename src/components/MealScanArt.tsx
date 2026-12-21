import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { useAppTheme } from '@/src/theme/appTheme';

// A top-down plate inside the camera's focus marks.
export function MealScanArt({ height }: { height: number }) {
  const { primary, isDark } = useAppTheme();
  return (
    <Svg accessible={false} height={height} width="100%" viewBox="0 0 290 160">
      <Ellipse cx={145} cy={143} rx={60} ry={8} fill="#0D503E" opacity={0.13} />
      <Path d="M93 14H78Q69 14 69 23V38 M197 14H212Q221 14 221 23V38 M69 120V135Q69 144 78 144H93 M221 120V135Q221 144 212 144H197"
        stroke={primary} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Circle cx={145} cy={82} r={62} fill="#93BDAF" />
      <Circle cx={145} cy={77} r={62} fill="#FFFEF6" stroke="#C3DBCF" strokeWidth={2} />
      <Circle cx={145} cy={77} r={51} fill="#E1EFE6" stroke="#BAD7C8" strokeWidth={2} />
      <G transform="rotate(25 120 70)">
        <Path d="M101 87Q86 69 100 52Q107 54 116 62Q114 45 127 40Q149 49 138 76L123 99Z" fill="#359458" />
        <Path d="M109 79Q92 82 101 95Q110 108 136 98L141 70Q131 54 109 79" fill="#89CA53" />
        <Path d="M105 91L132 74M123 80L122 70M117 84L127 87" fill="none" stroke="#498C42" strokeWidth={2.5} strokeLinecap="round" />
      </G>
      <G transform="rotate(-24 162 63)">
        <Path d="M136 51C127 31 181 30 181 51L180 84Q180 90 172 90H145Q136 90 136 83Z" fill="#B5612B" />
        <Path d="M136 47C127 27 181 26 181 47L180 80Q180 86 172 86H145Q136 86 136 79Z" fill="#EBA249" />
        <Path d="M141 49C134 33 177 31 176 47L175 78Q175 81 171 81H145Q141 81 141 77Z" fill="#FFDA8E" />
      </G>
      <Path d="M128 76Q128 59 148 60Q159 45 172 59Q187 63 181 79Q184 98 162 98Q146 110 135 94Q119 92 128 76" fill="#FFFDF4" stroke="#E6DBBD" strokeWidth={1.5} />
      <Circle cx={155} cy={77} r={14} fill="#E99716" />
      <Circle cx={155} cy={75} r={13} fill="#FFBF25" />
      <Path d="M148 73Q149 69 154 68" stroke="#FFF4A4" strokeWidth={3.5} strokeLinecap="round" />
      {[ [122,100], [143,112] ].map(([x,y]) => (
        <G key={x}>
          <Circle cx={x} cy={y} r={11} fill="#BF412B" />
          <Circle cx={x} cy={y-2} r={10} fill="#F35D41" />
          <Circle cx={x-3} cy={y-6} r={2.5} fill="#FFBBA1" />
        </G>
      ))}
      <Path d="M244 36Q245 48 257 49Q245 50 244 62Q243 50 231 49Q243 48 244 36M46 90Q47 99 56 100Q47 101 46 110Q45 101 36 100Q45 99 46 90" fill={isDark ? '#FFDA65' : '#E8A223'} />
      <Circle cx={51} cy={60} r={3} fill={primary} opacity={0.5} />
      <Circle cx={237} cy={112} r={3} fill={primary} opacity={0.5} />
    </Svg>
  );
}
