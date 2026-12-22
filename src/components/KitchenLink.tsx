import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';
import { GameBadge, GameScene } from './GameKit';

export function KitchenLink({freeze=false}: {freeze?:boolean}) {
  const theme = useAppTheme();
  const {t} = useLanguage();
  if (freeze) return (
    <Pressable accessibilityRole="button" onPress={()=>router.push('/kitchen?freeze=1')}
      style={({pressed})=>[s.freeze,{backgroundColor:theme.chipBackground,opacity:pressed?0.72:1}]}>
      <GameBadge icon="snow" tone="blue" size={34}/>
      <Text style={[s.label,{color:theme.text}]}>{t('k.freeze')}</Text>
      <Ionicons name="chevron-forward" size={18} color={theme.mutedText}/>
    </Pressable>
  );
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('k.title')} onPress={()=>router.push('/kitchen')}
      style={({pressed})=>[s.banner,pressed && {opacity:0.85}]}>
      <View style={s.scene}><GameScene world="keep"/></View>
      <Image accessible={false} source={require('../../assets/brand/mark.png')} style={s.knight}/>
      <View style={s.copy}>
        <Text style={[s.label,{color:'white',fontSize:18}]}>{t('k.title')}</Text>
        <Text style={s.hint}>{t('k.short')}</Text>
      </View>
    </Pressable>
  );
}

const s=StyleSheet.create({
  freeze:{flexDirection:'row',alignItems:'center',gap:9,padding:12,borderRadius:18},
  banner:{flexDirection:'row',alignItems:'center',gap:9,overflow:'hidden',backgroundColor:'#362060',
    paddingStart:10,paddingEnd:15,paddingVertical:9,borderRadius:18,borderBottomWidth:3,borderColor:'#241345'},
  scene:{position:'absolute',top:0,right:0,width:100,bottom:0,overflow:'hidden'},
  knight:{width:56,height:56,resizeMode:'contain'},
  label:{flexShrink:1,fontSize:16,fontWeight:'800'},
  copy:{flex:1,gap:3,paddingEnd:81},
  hint:{fontSize:13,fontWeight:'600',color:'#FFE8AB'},
});
