import { Image, type ImageStyle, type StyleProp } from 'react-native';

const artwork = {
  leaves: require('../../assets/images/insight-leaves.png'),
  protein: require('../../assets/images/insight-protein-icon.png'),
  carbs: require('../../assets/images/insight-carbs-icon.png'),
  fat: require('../../assets/images/insight-fat-icon.png'),
  onTrack: require('../../assets/images/insight-lightbulb.png'),
  water: require('../../assets/images/water-drop.png'),
  splash: require('../../assets/images/water-splash-bg.png'),
} as const;

type IllustrationProps = {
  name: keyof typeof artwork;
  size: number;
  style?: StyleProp<ImageStyle>;
};

export function AppIllustration({ name, size, style }: IllustrationProps) {
  const dimensions = { width: size, height: size, pointerEvents: 'none' } as const;
  return (
    <Image
      accessible={false}
      source={artwork[name]}
      resizeMode="contain"
      style={[dimensions, style]}
    />
  );
}
