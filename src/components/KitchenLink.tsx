import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { I18nManager, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';
import { GameBadge, GameScene } from './GameKit';

export function KitchenLink({freeze=false}: {freeze?:boolean}) {
  const {width,fontScale} = useWindowDimensions();
  const showCastle = width >= 375 && fontScale <= 1.15;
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
      style={({pressed})=>[s.banner,pressed && s.pressed]}>
      <Image accessible={false} source={require('../../assets/brand/mark.png')} style={s.knight}/>
      <View style={s.copy}>
        <Text style={[s.label,{color:'white',fontSize:18}]}>{t('k.title')}</Text>
        <Text style={s.hint}>{t('k.short')}</Text>
      </View>
      {showCastle && <View pointerEvents="none" style={s.scene}>
        <View style={s.castle}><GameScene world="keep"/></View>
      </View>}
      <View pointerEvents="none" style={s.arrow}>
        <Ionicons name={I18nManager.isRTL?'arrow-back':'arrow-forward'} size={23} color="#392058"/>
      </View>
    </Pressable>
  );
}

const s=StyleSheet.create({
  freeze:{flexDirection:'row',alignItems:'center',gap:9,padding:12,borderRadius:18},
  banner:{flexDirection:'row',alignItems:'center',gap:9,overflow:'hidden',backgroundColor:'#362060',
    paddingStart:10,paddingEnd:13,paddingVertical:9,borderRadius:18,borderBottomWidth:3,borderColor:'#241345'},
  pressed:{opacity:0.9,transform:[{translateY:2},{scale:0.985}]},
  scene:{width:74,alignSelf:'stretch',overflow:'hidden',marginVertical:-9,marginHorizontal:-4},
  castle:{position:'absolute',width:100,height:104,top:-14,right:-13,transform:[{scale:0.73}]},
  arrow:{width:38,height:38,borderRadius:19,alignItems:'center',justifyContent:'center',
    backgroundColor:'#FFDA73',borderBottomWidth:3,borderColor:'#C8862D'},
  knight:{width:56,height:56,resizeMode:'contain'},
  label:{flexShrink:1,fontSize:16,fontWeight:'800'},
  copy:{flex:1,gap:3},
  hint:{fontSize:13,fontWeight:'600',color:'#FFE8AB'},
});
