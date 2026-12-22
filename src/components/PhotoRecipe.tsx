import {clock} from '@/src/services/recipeVideo';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useLanguage } from '@/src/context/LanguageContext';
import type { Dish, Recipe } from '@/src/services/kitchen';
import { useAppTheme } from '@/src/theme/appTheme';
import { GameScene } from './GameKit';

function Plate() {
  return <Svg width={106} height={106} viewBox="0 0 106 106" style={s.art}>
    <Path d="M10 25V16Q10 10 16 10H25M81 10H90Q96 10 96 16V25M10 81V90Q10 96 16 96H25M81 96H90Q96 96 96 90V81"
      stroke="#FFE395" strokeWidth={4} strokeLinecap="round" fill="none"/>
    <Circle cx={53} cy={57} r={36} fill="#0B2547"/>
    <Circle cx={53} cy={54} r={36} fill="#ABCEE4"/>
    <Circle cx={53} cy={51} r={36} fill="#FFFAE8"/>
    <Circle cx={53} cy={51} r={29} fill="#DFE8EC"/>
    <Path d="M31 66Q19 49 32 39Q37 21 54 32Q68 24 74 45Q88 65 65 72Q53 85 31 66" fill="#289363"/>
    <Path d="M30 51Q19 40 40 31Q54 20 63 36Q79 46 63 60Q54 60 50 66Q34 70 30 51" fill="#FFFDF5"/>
    <Circle cx={47} cy={45} r={12} fill="#F4951D"/>
    <Circle cx={47} cy={43} r={11} fill="#FFCA30"/>
    <Circle cx={44} cy={40} r={3} fill="#FFF0AA"/>
    {[[70,53],[60,67],[42,70]].map(([x,y])=><G key={x}>
      <Circle cx={x} cy={y} r={7} fill="#C94023"/>
      <Circle cx={x} cy={y-2} r={6} fill="#FF6540"/>
      <Circle cx={x-2} cy={y-4} r={2} fill="#FFA88A"/>
    </G>)}
    <Path d="M81 16Q81 27 91 27Q81 27 81 38Q81 27 71 27Q81 27 81 16" fill="#FFEB82"/>
  </Svg>;
}

type PhotoProps = { uri?:string; busy:boolean; onPick:(camera:boolean)=>void };

export function RecipePhoto({uri,busy,onPick}:PhotoProps) {
  const theme=useAppTheme();
  const {t}=useLanguage();
  return <>
    {uri ? <Image source={{uri}} resizeMode="contain" style={s.photo}/> :
      <View style={s.hero}>
        <View style={s.scene}><GameScene world="camp"/></View>
        <Plate/>
        <View style={{paddingRight:98,gap:6}}>
          <Text style={s.title}>{t('recipe.intro')}</Text>
          <Text style={s.subtitle}>{t('recipe.hint')}</Text>
        </View>
      </View>}
    <View style={[s.actions,uri && {flexDirection:'row'}]}>
      {[true,false].map(camera=>{
        const primary=camera&&!uri;
        return <Pressable key={String(camera)} accessibilityRole="button" disabled={busy}
          onPress={()=>onPick(camera)} style={({pressed})=>[s.pick,uri?{flex:1}:null,
            primary?s.action:{backgroundColor:theme.chipBackground}, {opacity:busy?0.5:pressed?0.75:1}]}>
          <Ionicons name={camera?'camera':'images'} size={21} color={primary?'white':theme.primary}/>
          <Text style={[s.bold,{flexShrink:1,textAlign:'center',color:primary?'white':theme.text}]}>
            {t(camera?(uri?'scanMeal.retakePhoto':'scanMeal.takePhoto'):'scanMeal.pickImage')}
          </Text>
        </Pressable>;
      })}
    </View>
    <Text style={[s.note,{color:theme.mutedText}]}>{t('recipe.privacy')}</Text>
  </>;
}

type ResultProps = {
  dish:Dish; recipe:Recipe; tip:string; onLog:(dish:Dish)=>void; onNew:()=>void;
};

export function RecipeResult({dish,recipe,tip,onLog,onNew}:ResultProps) {
  const {t}=useLanguage();
  const theme=useAppTheme();
  const ink={color:theme.text},muted={color:theme.mutedText};
  const accent=theme.isDark?'#CCB7FF':'#6638AE';
  const [checked,setChecked]=useState<Set<string>>(()=>new Set());
  const {ingredients,steps}=recipe;
  const completed=steps.filter((_,i)=>checked.has('s'+i)).length;
  const ready=completed===steps.length;
  const minutes=(n:number)=>t('recipe.minutes',{n});
  const total=steps.reduce((n,step)=>n+step.minutes,0);
  const toggle=(key:string)=>setChecked(prev=>{
    const next=new Set(prev);
    if(next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });
  return <>
    <View style={s.hero}>
      <View style={s.scene}><GameScene world="camp"/></View>
      <Image accessible={false} style={s.knight} source={require('../../assets/brand/mark.png')}/>
      <View style={{paddingRight:79,gap:6}}>
        <Text style={s.title}>{dish.name}</Text>
        <View style={s.row}>
          <Ionicons name="time-outline" size={17} color="white"/>
          <Text style={[s.subtitle,{flexShrink:1}]}>{minutes(total)} · {recipe.servings?recipe.servings+' serving'+(recipe.servings===1?'':'s'):t('recipe.one')}</Text>
        </View>
        <Text style={s.subtitle}>≈ {dish.calories} kcal{recipe.source?' per serving':''}</Text>
      </View>
    </View>
    <View style={s.times}>
      {(['prep','cook','rest'] as const).map(phase=>{
        const time=steps.reduce((n,step)=>step.phase===phase?n+step.minutes:n,0);
        return time>0?<Text key={phase} style={[s.bold,{color:accent}]}>{t('recipe.'+phase)} · {minutes(time)}</Text>:null;
      })}
    </View>
    <View>
      <Text accessibilityRole="header" style={[s.heading,ink]}>{t('meal.ingredients')}</Text>
      <Text style={[s.note,muted]}>{recipe.source?'Full recipe quantities. Check estimated amounts and allergens.':t('recipe.estimate')}</Text>
      {ingredients.map(({name,amount,visible,estimated},i)=>{
        const key='i'+i,done=checked.has(key);
        return <Pressable key={key} accessibilityRole="checkbox" aria-checked={done}
          onPress={()=>toggle(key)} style={[s.row,s.ingredient,{borderColor:theme.cardBorder}]}>
          <Ionicons name={done?'checkmark-circle':'ellipse-outline'} size={22} color={done?theme.primary:theme.mutedText}/>
          <View style={{flex:1}}>
            <Text style={[s.body,done?s.strike:null,done?muted:ink]}>{name}</Text>
            {estimated&&<Text style={[s.note,{color:accent}]}>Estimated amount</Text>}
            {!visible && <Text style={[s.note,{color:accent}]}>{t('recipe.suggested')}</Text>}
          </View>
          <Text style={[s.bold,ink,{maxWidth:'40%',textAlign:'right'}]}>{amount}</Text>
        </Pressable>;
      })}
    </View>
    <View style={{gap:10}}>
      <View style={s.row}>
        <Text accessibilityRole="header" style={[s.heading,ink,{flex:1}]}>{t('recipe.steps')}</Text>
        {ready && <Ionicons name="trophy" color={theme.isDark?'#FFD271':'#AF6504'} size={21}/>}
        <Text accessibilityLiveRegion="polite" style={[s.bold,{color:accent}]}>{completed} / {steps.length}</Text>
      </View>
      <View style={[s.track,{backgroundColor:theme.chipBackground}]}>
        <View style={{backgroundColor:ready?theme.primary:accent,width:`${100*completed/steps.length}%`,height:7}}/>
      </View>
      {steps.map(({instruction,minutes:duration,seconds},i)=>{
        const key='s'+i,done=checked.has(key);
        return <Pressable key={key} accessibilityRole="checkbox" aria-checked={done}
          onPress={()=>toggle(key)} style={s.step}>
          <View style={[s.marker,{backgroundColor:done?'#137553':'#7043BD'}]}>
            {done?<Ionicons name="checkmark" color="white" size={19}/>:<Text style={[s.bold,{color:'white'}]}>{i+1}</Text>}
          </View>
          <View style={{flex:1,gap:4}}>
            <Text style={[s.body,done?muted:ink]}>{instruction}</Text>
            <View style={s.row}>
              <Ionicons name="timer-outline" size={16} color={accent}/>
              <Text style={[s.bold,{color:accent}]}>{minutes(duration)}</Text>
              {seconds!=null&&<Text style={[s.note,muted]}>· Video {clock(seconds)}</Text>}
            </View>
          </View>
        </Pressable>;
      })}
    </View>
    <View style={[s.row,{alignItems:'flex-start'}]}>
      <Ionicons name="bulb" size={20} color={theme.isDark?'#FFD271':'#AF6504'}/>
      <Text style={[s.body,ink,{flex:1}]}>{tip}</Text>
    </View>
    <Text style={[s.note,muted,{textAlign:'center'}]}>{dish.portion}{'\n'}
      {(['protein','carbs','fat'] as const).map(k=>t('today.'+k)+' '+dish[k]+' g').join(' · ')}
    </Text>
    <Pressable accessibilityRole="button" onPress={()=>onLog(dish)} style={({pressed})=>[s.pick,s.action,pressed && {opacity:0.75}]}>
      <Text style={[s.bold,{color:'white',flexShrink:1,textAlign:'center'}]}>{t('meal.addToday')} · +{dish.calories} kcal</Text>
    </Pressable>
    {recipe.source&&<Text style={[s.note,muted,{textAlign:'center'}]}>Saved to your recipes · Nutrition per serving</Text>}
    <Pressable accessibilityRole="button" onPress={onNew} style={s.pick}>
      <Ionicons name="camera" size={20} color={accent}/>
      <Text style={[s.bold,{color:accent}]}>{recipe.source?'Create another recipe':t('recipe.new')}</Text>
    </Pressable>
  </>;
}

const s=StyleSheet.create({
  scene:{...StyleSheet.absoluteFillObject,right:-44},
  hero:{borderRadius:21,overflow:'hidden',padding:16,minHeight:132,justifyContent:'center'},
  art:{position:'absolute',right:8,top:'50%',marginTop:-53},
  knight:{position:'absolute',right:5,width:'26%',height:92,resizeMode:'contain'},
  title:{fontSize:21,fontWeight:'900',color:'#FFE595'},
  subtitle:{fontSize:15,lineHeight:21,fontWeight:'600',color:'white'},
  photo:{height:235,borderRadius:20,backgroundColor:'#102745'},
  actions:{gap:10},
  row:{flexDirection:'row',alignItems:'center',gap:7},
  pick:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,minHeight:50,padding:10,borderRadius:16},
  action:{backgroundColor:'#7043BD',borderBottomWidth:4,borderColor:'#472384',minHeight:54},
  note:{fontSize:13,lineHeight:19},
  bold:{fontSize:15,fontWeight:'800'},
  heading:{fontSize:19,fontWeight:'900',marginBottom:4},
  body:{fontSize:16,lineHeight:23},
  times:{flexDirection:'row',flexWrap:'wrap',gap:14},
  ingredient:{minHeight:48,paddingVertical:8,borderBottomWidth:StyleSheet.hairlineWidth},
  strike:{textDecorationLine:'line-through'},
  step:{flexDirection:'row',alignItems:'flex-start',gap:12,paddingVertical:6},
  marker:{width:29,height:29,alignItems:'center',justifyContent:'center',borderRadius:12},
  track:{height:7,borderRadius:4,overflow:'hidden'},
});
