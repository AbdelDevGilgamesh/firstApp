import type { Ionicons } from '@expo/vector-icons';
import names from './app.json';

// Tests validate every name against the bundled Expo glyph map.
type IconName = React.ComponentProps<typeof Ionicons>['name'];
export const appIcons = names as Record<keyof typeof names, IconName>;
