import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';
import { prices } from '@/src/services/kitchen';
import { GameBadge } from './GameKit';
import { StarCoin } from './StarCoin';

export function KitchenLink({freeze=false}: {freeze?:boolean}) {
  const theme = useAppTheme();
  const {t} = useLanguage();
  return (
    <Pressable accessibilityRole="button" onPress={()=>router.push(freeze ? '/kitchen?freeze=1' : '/kitchen')}
      style={({pressed})=>({flexDirection:'row', alignItems:'center', gap:9, padding:12,
        borderRadius:18, backgroundColor:freeze ? theme.chipBackground : theme.purpleSoft, opacity:pressed?0.72:1})}>
      <GameBadge icon={freeze?'snow':'sparkles'} tone={freeze?'blue':'violet'} size={34}/>
      <Text style={{flex:1,fontSize:16,fontWeight:'800',color:theme.text}}>{t(freeze?'k.freeze':'k.title')}</Text>
      {freeze && <><StarCoin size={19}/><Text style={{color:theme.text,fontWeight:'800'}}>{prices.freeze}</Text></>}
      <Ionicons name="chevron-forward" size={18} color={theme.mutedText}/>
    </Pressable>
  );
}
