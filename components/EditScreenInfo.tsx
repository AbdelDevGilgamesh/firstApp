import { Text } from 'react-native';
import { AppCard } from '@/src/components/AppPrimitives';
import { useAppTheme } from '@/src/theme/appTheme';
import { designTypography } from '@/src/theme/designSystem';
import { useLanguage } from '@/src/context/LanguageContext';
import { ExternalLink } from './ExternalLink';

export default function EditScreenInfo({ path }: { path: string }) {
  const theme = useAppTheme();
  const { t } = useLanguage();

  return (
    <AppCard>
      <Text style={[designTypography.label, { color: theme.primary }]}>{t('dev.source')}</Text>
      <Text selectable style={{ fontFamily: 'SpaceMono', color: theme.text }}>{path}</Text>
      <Text style={[designTypography.body, { color: theme.mutedText }]}>{t('dev.refresh')}</Text>
      <ExternalLink style={{ paddingVertical: 12 }} href="https://docs.expo.io/get-started/create-a-new-app/#opening-the-app-on-your-phonetablet">
        <Text style={[designTypography.bodyStrong, { color: theme.primary }]}>{t('dev.help')}</Text>
      </ExternalLink>
    </AppCard>
  );
}
