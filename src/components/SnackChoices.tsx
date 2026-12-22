import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '@/src/context/LanguageContext';
import type { Dish } from '@/src/services/kitchen';
import { useAppTheme } from '@/src/theme/appTheme';
import { GameScene } from './GameKit';

type Props = {
  meal?:boolean;
  dishes: Dish[];
  summary: string;
  consumed: number;
  goal: number;
  onLog: (dish: Dish) => void;
  onEdit: () => void;
};

export function SnackChoices({ dishes, summary, consumed, goal, onLog, onEdit, meal=false }: Props) {
  const { t } = useLanguage();
  const theme = useAppTheme();
  const [selected, select] = useState(0);
  const dish = dishes[selected];
  const ink = { color: theme.text };
  const muted = { color: theme.mutedText };
  const accent = theme.isDark ? '#CCB7FF' : '#6538AF';
  const heading=meal?'opt.pick':dishes.length>1?'sn.pick':'k.snack';
  const after = consumed + dish.calories;
  const percent = (value: number) => Math.min(100, 100 * value / Math.max(1, goal));
  return <>
    <View style={s.hero}>
      <GameScene world={meal?"keep":"lake"} />
      <Image accessible={false} style={s.knight} source={require('../../assets/brand/mark.png')} />
      <View style={{width:'73%', gap:5}}>
        <Text style={s.title}>{t(heading)}</Text>
        <Text style={s.summary}>{summary}</Text>
      </View>
    </View>
    <View style={[s.panel,{backgroundColor:theme.card,borderColor:theme.cardBorder}]}>
      <View accessibilityRole="radiogroup" accessibilityLabel={t(heading)}>
        {dishes.map((choice, index) => {
          const active = selected === index;
          return <Pressable key={index} accessibilityRole="radio" accessibilityState={{checked:active}}
            onPress={()=>select(index)} style={({pressed})=>[s.row,{
              backgroundColor:active ? (theme.isDark ? '#342951' : '#F2ECFF') : 'transparent',
              opacity:pressed ? 0.7 : 1, borderBottomColor:theme.cardBorder,
            }]}>
            <Ionicons name={active?'checkmark-circle':'ellipse-outline'} size={22} color={active?accent:theme.mutedText}/>
            <Text style={[s.name,ink]}>{choice.name}</Text>
            <Text style={[s.kcal,{color:active?accent:theme.mutedText}]}>{choice.calories} kcal</Text>
          </Pressable>;
        })}
      </View>
      <View style={s.details} accessibilityLiveRegion="polite">
        {!!dish.change && <Text style={[s.body,{color:accent,fontWeight:'700'}]}>{dish.change}</Text>}
        <Text style={[s.body,ink]}>{dish.portion}</Text>
        <View style={s.macros}>
          {(['protein','carbs','fat'] as const).map((key,i)=>
            <View key={key} style={{flex:1,alignItems:'center',gap:2,borderLeftWidth:i?1:0,borderColor:theme.cardBorder}}>
              <Text style={[s.value,ink]}>{Math.round(dish[key]*10)/10} g</Text>
              <Text style={[s.caption,muted]}>{t('today.'+key)}</Text>
            </View>)}
        </View>
        <View style={{gap:7}}>
          <View style={s.totals}>
            <Text style={[s.value,ink]}>{t('today.title')} · {consumed} → {after} kcal</Text>
            <Text style={[s.caption,muted]}>{goal} kcal</Text>
          </View>
          <View style={[s.track,{backgroundColor:theme.chipBackground}]}>
            <View style={{width:`${percent(consumed)}%`,backgroundColor:theme.primary}}/>
            <View style={{width:`${percent(after)-percent(consumed)}%`,backgroundColor:'#A67AF1'}}/>
          </View>
        </View>
        <Pressable accessibilityRole="button" onPress={()=>onLog(dish)}
          style={({pressed})=>[s.action,{opacity:pressed?0.8:1}]}>
          <Text style={[s.value,{color:'white',textAlign:'center'}]}>{t('meal.addToday')} · +{dish.calories} kcal</Text>
        </Pressable>
      </View>
    </View>
    <Pressable accessibilityRole="button" style={s.edit} onPress={onEdit}>
      <Ionicons name="options-outline" color={accent} size={19}/>
      <Text style={[s.value,{color:accent}]}>{t(meal?'opt.edit':'sn.edit')}</Text>
    </Pressable>
    <Text style={[s.caption,muted]}>{t('k.caution')}</Text>
  </>;
}

const s = StyleSheet.create({
  hero:{borderRadius:20,overflow:'hidden',padding:16,minHeight:108,justifyContent:'center'},
  knight:{position:'absolute',width:'25%',height:82,right:6,resizeMode:'contain'},
  title:{fontSize:21,fontWeight:'900',color:'#FFE297'},
  summary:{fontSize:14,lineHeight:19,color:'white',fontWeight:'600'},
  panel:{borderRadius:20,borderWidth:1,borderBottomWidth:3,overflow:'hidden'},
  row:{flexDirection:'row',alignItems:'center',gap:9,minHeight:56,padding:13,borderBottomWidth:1},
  name:{flex:1,fontWeight:'800',fontSize:15,lineHeight:20},
  kcal:{fontWeight:'800',fontSize:14},
  details:{padding:15,gap:16},
  body:{fontSize:15,lineHeight:21},
  macros:{flexDirection:'row'},
  value:{fontSize:16,fontWeight:'800'},
  caption:{fontSize:13,textAlign:'center',lineHeight:18},
  totals:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:4},
  track:{height:8,borderRadius:6,overflow:'hidden',flexDirection:'row'},
  action:{minHeight:52,borderRadius:15,backgroundColor:'#7043BD',borderBottomWidth:4,borderColor:'#472384',justifyContent:'center',padding:10},
  edit:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7},
});
