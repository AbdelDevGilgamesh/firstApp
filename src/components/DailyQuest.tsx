import { useEffect, useState, useRef } from 'react';
import { Animated, AccessibilityInfo, Image, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { translate } from '@/src/i18n';
import { useAppTheme } from '@/src/theme/appTheme';
import { useLanguage } from '@/src/context/LanguageContext';
import { loadNutritionProfile } from '@/src/storage';
import { readPortion } from './dayPortion';
import { GameScene } from './GameKit';
import { MealDescription } from './MealDescription';
import type { Dish } from '@/src/services/kitchen';

const slots=['Breakfast','Lunch','Dinner','Snack'];
const macros=['protein','carbs','fat'] as const;
type Totals=Record<typeof macros[number]|'calories',number>;
export type DayPlan={remainingOnly:boolean; slots:string[]; style:string; options:string[]; likes:string; avoid:string; notes:string};
export function initialPlan(labels:string[]):DayPlan {
  return {remainingOnly:true,slots:slots.filter(s=>!labels.includes(s)),style:'',options:[],likes:'',avoid:'',notes:''};
}
export function DailyQuest({plan,update,labels,used,goal,busy,onBusy}:{
  plan:DayPlan; update:(plan:DayPlan)=>void; labels:string[]; used:Totals; goal:Totals; busy:boolean;onBusy:(busy:boolean)=>void;
}) {
  const theme=useAppTheme(),{t}=useLanguage();
  const [profile,setProfile]=useState('balanced');
  useEffect(()=>{
    let live=true;
    loadNutritionProfile().then(p=>{if(live && p?.style)setProfile(p.style);}).catch(()=>undefined);
    return ()=>{live=false;};
  },[]);
  const style=plan.style||profile;
  const ink={color:theme.text}, muted={color:theme.mutedText};
  const violet=theme.isDark?'#CAB5FF':'#6036AB';
  const soft=theme.isDark?'#28213D':'#F1EBFF';
  const budget=plan.remainingOnly?Math.max(0,goal.calories-used.calories):goal.calories;
  const patch=(change:Partial<DayPlan>)=>update({...plan,...change});
  const chip=(title:string,active:boolean,press:()=>void,icon?:React.ComponentProps<typeof Ionicons>['name'])=>
    <Pressable key={title} accessibilityRole="checkbox" aria-checked={active} disabled={busy} onPress={press}
      style={[s.chip,{backgroundColor:active?'#7043BD':theme.card,borderColor:active?'#522894':theme.cardBorder}]}>
      {(active||icon)&&<Ionicons name={active?'checkmark':icon} color={active?'white':violet} size={15}/>}
      <Text style={[s.small,{color:active?'white':theme.text}]}>{title}</Text>
    </Pressable>;
  const flip=(list:string[],v:string)=>list.includes(v)?list.filter(x=>x!==v):[...list,v];
  const bar=(n:number,max:number,color:string)=><View style={[s.track,{backgroundColor:color==='#FFD568'?'#396184':theme.cardBorder}]}>
    <View style={{backgroundColor:color,height:6,width:`${Math.max(0,Math.min(100,n*100/Math.max(max,1)))}%`}}/>
  </View>;
  return <>
    <View style={s.hero}>
      <GameScene world="keep"/>
      <Image source={require('../../assets/brand/mark.png')} style={s.knight} accessible={false}/>
      <View style={{paddingRight:100,gap:5}}>
        <Text style={s.gold}>{t('today.remaining')}</Text>
        <Text style={s.amount}>{Math.max(0,goal.calories-used.calories)} kcal</Text>
        {bar(used.calories,goal.calories,'#FFD568')}
        <Text style={s.caption}>{t('today.title')} · {used.calories} / {goal.calories} kcal</Text>
      </View>
    </View>
    <View style={s.line}>{macros.map((k,i)=><View key={k} style={{flex:1,gap:4}}>
      <Text style={[s.small,muted]}>{t('today.'+k)}</Text>
      <Text style={[s.small,ink]}>{used[k]} / {goal[k]} g</Text>
      {bar(used[k],goal[k],['#498AE7','#18A571','#E69228'][i])}
    </View>)}</View>
    <View style={[s.line,{backgroundColor:soft,padding:12,borderRadius:16}]}>
      <Ionicons name="pie-chart" color={violet} size={23}/>
      <View style={{flex:1}}>
        <Text style={[s.bold,ink]}>{t('dp.remaining')}</Text>
        <Text style={[s.small,{color:violet}]}>{plan.remainingOnly?t('today.remaining'):t('settings.dailyCalories')} · {budget} kcal</Text>
      </View>
      <Switch thumbColor={plan.remainingOnly?'#FFFFFF':undefined} accessibilityLabel={t('dp.remaining')} value={plan.remainingOnly} disabled={busy}
        trackColor={{true:'#7043BD'}} onValueChange={remainingOnly=>patch({remainingOnly,slots:initialPlan(remainingOnly?labels:[]).slots})}/>
    </View>
    <Text style={[s.bold,ink]}>{t('dp.meals')}</Text>
    <View style={s.wrap}>{slots.map(v=>chip(t('dp.'+v),plan.slots.includes(v),()=>patch({slots:flip(plan.slots,v)})))}</View>
    {(!budget||!plan.slots.length)&&<Text style={{color:theme.danger}}>{t(!budget?'dp.done':'dp.select')}</Text>}
    <View style={{backgroundColor:soft,borderRadius:19,padding:13,gap:12}}>
      <View style={s.line}><Ionicons name="locate" size={23} color={violet}/><Text style={[s.bold,ink,{flex:1}]}>{t('dp.preferences')}</Text></View>
      <View style={s.wrap}>{Array.from(new Set(['balanced','high_protein','low_carb','vegetarian',profile])).map(v=>
        chip(t('nutritionProfile.'+v.replace(/_(.)/g,(_,c)=>c.toUpperCase())),style===v,()=>patch({style:v})))}</View>
      <View style={s.wrap}>{(['quick','budget','prep','easy'] as const).map((v,i)=>chip(t('dp.'+v),plan.options.includes(v),
        ()=>patch({options:flip(plan.options,v)}),(['flash','wallet','layers','leaf'] as const)[i]))}</View>
      {(['likes','avoid'] as const).map(k=><View key={k} style={{gap:5}}>
        <Text style={[s.small,ink]}>{t('sn.'+k)}</Text>
        <TextInput value={plan[k]} accessibilityLabel={t('sn.'+k)} editable={!busy} maxLength={140}
          placeholder={t(k==='likes'?'sn.example':'sn.avoidExample')} placeholderTextColor={theme.mutedText}
          onChangeText={value=>patch({[k]:value})} style={[s.field,ink,{backgroundColor:theme.card,borderColor:theme.cardBorder}]}/>
      </View>)}
      <MealDescription daily value={plan.notes} onChange={notes=>patch({notes})} disabled={busy} onBusy={onBusy}/>
    </View>
    <Text style={[muted,{lineHeight:19}]}>{t('k.privacy')}</Text>
  </>;
}

export function DayResults({meals,summary,logged,onLog,onEdit}:{meals:Dish[];summary:string;logged:string[];onLog:(d:Dish)=>void;onEdit:()=>void}) {
  const theme=useAppTheme();
  const t=(key:string,params?:Record<string,number>)=>translate('en',key,params);
  const [open,setOpen]=useState(0);
  const ink={color:theme.text}, accent={color:theme.isDark?'#CAB5FF':'#6036AB'};
  const done=(m:Dish)=>logged.includes(m.name.toLowerCase());
  const complete=meals.every(done);
  const selected=meals[open];
  const detail=readPortion(selected?.portion??'');
  const scale=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    if(!complete)return;
    let live=true;
    AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{
      if(reduced||!live)return;
      scale.setValue(0.6);
      Animated.spring(scale,{toValue:1,friction:4,useNativeDriver:true}).start();
    }).catch(()=>undefined);
    return ()=>{live=false;scale.stopAnimation();};
  },[complete,scale]);
  return <>
    <View style={s.hero}>
      <GameScene world="keep"/>
      {complete&&<Animated.View style={{position:'absolute',right:22,transform:[{scale}]}}>
        <Ionicons name="trophy" size={60} color="#FFD568"/>
      </Animated.View>}
      <View style={{paddingRight:99,gap:6}}>
        <Text style={s.gold}>{meals.filter(done).length} / {meals.length} · {t('today.title')}</Text>
        <Text style={s.amount}>{meals.reduce((n,m)=>n+m.calories,0)} kcal</Text>
        <Text style={s.caption}>{summary}</Text>
      </View>
    </View>
    {meals.map((m,i)=><View key={i} style={{gap:10,paddingBottom:14,borderBottomWidth:1,borderColor:theme.cardBorder}}>
      <Pressable accessibilityRole="button" aria-expanded={i===open} style={s.line} onPress={()=>setOpen(open===i?-1:i)}>
        <Ionicons name={done(m)?'checkmark-circle':(['sunny','restaurant','moon','nutrition'] as const)[slots.indexOf(m.slot!)]} color={theme.primary} size={23}/>
        <View style={{flex:1,gap:4}}>
          <Text style={[s.small,accent]}>{t('dp.'+m.slot)} · {t('recipe.minutes',{n:m.minutes!})}</Text>
          <Text style={[s.bold,ink]}>{m.name}</Text>
        </View>
        <Text style={[s.small,ink]}>{m.calories} kcal</Text>
        <Ionicons name={open===i?'chevron-up':'chevron-down'} color={theme.mutedText} size={17}/>
      </Pressable>
      {i===open&&<>
        <View style={[s.macros,{backgroundColor:theme.isDark?'#28213D':'#F1EBFF'}]}>
          {macros.map((k,index)=><View key={k} style={{flex:1,alignItems:'center',gap:3,borderLeftWidth:index?1:0,borderColor:theme.isDark?'#514366':'#DBD0F3'}}>
            <Text style={[s.bold,accent]}>{m[k]} g</Text>
            <Text style={[s.small,{color:theme.mutedText}]}>{t('today.'+k)}</Text>
          </View>)}
        </View>
        {detail.parts.length>0&&<View>
          <Text style={[s.section,ink]}>Ingredients</Text>
          {detail.parts.map((part,index)=><View key={index} style={[s.line,s.part,{borderColor:theme.cardBorder}]}>
            <View style={[s.dot,{backgroundColor:theme.primary}]}/>
            <Text style={[s.body,ink,{flex:1}]}>{part.name}</Text>
            <Text style={[s.small,ink,{fontVariant:['tabular-nums']}]}>{part.grams} g</Text>
          </View>)}
        </View>}
        <View>
          <Text style={[s.section,ink]}>{detail.parts.length?'How to make it':'Meal details'}</Text>
          {detail.method.replace(/([.!?])\s+(?=[A-Z])/g,'$1\n').split('\n').map((step,index)=>
            <View key={index} style={[s.line,{alignItems:'flex-start',paddingVertical:4}]}>
              <View style={[s.number,{backgroundColor:theme.chipBackground}]}><Text style={[s.small,accent]}>{index+1}</Text></View>
              <Text style={[s.body,ink,{flex:1}]}>{step}</Text>
            </View>)}
        </View>
        <Pressable accessibilityRole="button" disabled={done(m)} onPress={()=>onLog({...m,portion:detail.portion})}
          style={({pressed})=>[s.add,s.log,{backgroundColor:done(m)?theme.chipBackground:'#7043BD',opacity:pressed?0.8:1}]}>
          <Text style={[s.bold,{color:done(m)?theme.primary:'white'}]}>{done(m)?'✓ Added to Today':'＋ Add to Today'}</Text>
        </Pressable>
      </>}
    </View>)}
    <Text style={{color:theme.mutedText}}>{t('k.caution')}</Text>
    <Pressable accessibilityRole="button" style={s.add} onPress={onEdit}><Text style={[s.bold,accent]}>{t('dp.preferences')}</Text></Pressable>
  </>;
}
const s=StyleSheet.create({
  macros:{flexDirection:'row',borderRadius:14,paddingVertical:12,marginTop:4},
  section:{fontSize:16,fontWeight:'800',marginVertical:6},
  body:{fontSize:15,lineHeight:22},
  dot:{width:6,height:6,borderRadius:3},
  part:{minHeight:34,paddingVertical:5,borderBottomWidth:StyleSheet.hairlineWidth},
  number:{width:23,height:23,borderRadius:9,alignItems:'center',justifyContent:'center'},
  log:{borderRadius:15,minHeight:50,marginTop:4},
  hero:{overflow:'hidden',borderRadius:20,padding:16,minHeight:116,justifyContent:'center'},
  knight:{position:'absolute',right:6,width:88,height:90,resizeMode:'contain'},
  amount:{fontSize:24,fontWeight:'900',color:'white'},gold:{fontSize:15,fontWeight:'800',color:'#FFE399'},
  caption:{fontSize:13,lineHeight:18,fontWeight:'600',color:'white'},
  track:{height:6,borderRadius:5,overflow:'hidden'},
  small:{fontSize:13,fontWeight:'700'},bold:{fontSize:16,fontWeight:'800'},
  line:{flexDirection:'row',alignItems:'center',gap:9},
  wrap:{flexDirection:'row',flexWrap:'wrap',gap:6},
  chip:{minHeight:39,paddingHorizontal:10,borderRadius:14,borderWidth:1,borderBottomWidth:2,flexDirection:'row',alignItems:'center',gap:4},
  field:{borderWidth:1,borderRadius:13,padding:11,minHeight:46,fontSize:15},
  add:{minHeight:44,justifyContent:'center',alignItems:'center'},
});
