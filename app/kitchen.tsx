import {takeRecipe} from '@/src/services/recipeShare';
import {VideoRecipeInput} from '@/src/components/VideoRecipeInput';
import {youtubeID,videoPrice,type Clip,type RecipeMode} from '@/src/services/recipeVideo';
import { WeeklyCoach } from '@/src/components/WeeklyCoach';
import { coachInput } from '@/src/services/coach';
import { WeeklySetup, WeeklyResults } from '@/src/components/WeeklyQuest';
import { weekly, shift, weeklyKey, type WeekSetup, type WeeklyOrder } from '@/src/services/weekly';
import { DailyQuest, DayResults, initialPlan } from '@/src/components/DailyQuest';
import { RecipePhoto, RecipeResult } from '@/src/components/PhotoRecipe';
import { MealDescription } from '@/src/components/MealDescription';
import { SnackChoices } from '@/src/components/SnackChoices';
import { KitchenProgress, SnackQuest, rememberSnack, type SnackInput } from '@/src/components/SnackQuest';
import { useAppDialog } from '@/src/context/AppDialogContext';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Picker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { GameBadge, GameScene, GameTone } from '@/src/components/GameKit';
import { StarCoin } from '@/src/components/StarCoin';
import { useTokens } from '@/src/context/TokenContext';
import { useCalories } from '@/src/context/CalorieContext';
import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';
import { getDateKey } from '@/src/date';
import { KitchenError, prices, Tool, Order, Dish } from '@/src/services/kitchen';
import { loadNutritionProfile } from '@/src/storage';

const tools: Record<Tool, [React.ComponentProps<typeof Ionicons>['name'],GameTone]> = {
  snack:['nutrition','green'], optimize:['options','orange'],
  recipe:['scan','blue'], day:['sunny','orange'], week:['calendar','violet'],
  report:['sparkles','violet'], freeze:['snow','blue'],
};
const sections = [
  ['ideas',['snack','optimize','recipe']],
  ['plans',['day','week']],
  ['progress',['report','freeze']],
] as const;
function dateAt(offset:number) {
  const d=new Date();
  d.setDate(d.getDate()+offset);
  return getDateKey(d);
}
export default function Kitchen() {
  const {showDialog}=useAppDialog();
  const theme=useAppTheme();
  const {width,height}=useWindowDimensions();
  const {t,language}=useLanguage();
  const {kitchen,order,refreshKitchen,tokenBalance,walletReady,retryWallet}=useTokens();
  const {entries,addFood,dailyGoal,macroGoals,waterIntakeUnlocked,waterGoalGlasses}=useCalories();
  const {freeze,share}=useLocalSearchParams<{freeze?:string;share?:string}>();
  const [tool,setTool]=useState<Tool|null>(freeze==='1'?'freeze':null);
  const [snack,setSnack]=useState<SnackInput>();
  const [week,setWeek]=useState<WeekSetup>();
  const [voiceBusy,setVoiceBusy]=useState(false);
  const [notes,setNotes]=useState('');
  const [mode,setMode]=useState<RecipeMode>('photo');
  const [clip,setClip]=useState<Clip>();
  const [instagram,setInstagram]=useState<{link:string;video?:Clip}>({link:''});
  const onReel=useCallback((link:string,video:Clip)=>{
    setInstagram(current=>current.link===link?{link,video}:current);
  },[]);
  const activeClip=mode==='instagram'?instagram.video:mode==='clip'?clip:undefined;
  const [link,setLink]=useState('');
  const youtube=mode==='youtube'?youtubeID(link):undefined;
  const [photo,setPhoto]=useState<{uri:string;base64:string}>();
  const [item,setItem]=useState<Order>();
  const [day,setDay]=useState(1);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const changeWeek=useCallback((v:WeekSetup)=>{setWeek(v);setMessage('');},[]);
  const lock=useRef(false);
  const scroll=useRef<ScrollView>(null);
  const ink={color:theme.text}, muted={color:theme.mutedText};
  const accent={color:theme.isDark?'#CCB7FF':'#6035AD'};
  const box={backgroundColor:theme.card,borderColor:theme.cardBorder};
  const days=Array.from({length:7},(_,i)=>{
    const date=dateAt(i-6);
    const rows=entries.filter(e=>e.date===date);
    const sum=(k:'calories'|'protein'|'carbs'|'fat')=>Math.round(rows.reduce((n,e)=>n+(e[k]??0),0));
    return {date,count:rows.length,calories:sum('calories'),protein:sum('protein'),carbs:sum('carbs'),fat:sum('fat')};
  });
  const todayEntries=entries.filter(e=>e.date===days[6].date);
  const labels=todayEntries.map(e=>e.mealLabel??'');
  const [plan,setPlan]=useState(()=>initialPlan(labels));
  const yesterday=days[5].date;
  const protectedDay=kitchen.frozen.includes(yesterday);
  const eligible=!!days[4].count && !days[5].count && !protectedDay;
  const logged=days.filter(d=>d.count);
  const priceLabel=(n:number)=>n===1?t('meal.saveCost'):t('today.tokens',{count:n});
  const price=tool==='recipe'&&mode!=='photo'?(mode==='youtube'?15:videoPrice(activeClip?.seconds??0)):tool?prices[tool]:0;
  const hasSource=mode==='photo'?!!photo:mode==='youtube'?!!youtube:!!activeClip;
  const personalized=tool==='snack'||tool==='optimize';
  const missing=tool==='week'?(!week||voiceBusy):tool==='day'?(voiceBusy||!plan.slots.length||(plan.remainingOnly&&days[6].calories>=dailyGoal)):tool==='snack'?!snack:tool==='optimize'?(voiceBusy||!notes.trim()):tool==='freeze'?!eligible:tool==='recipe'?!hasSource:tool==='report'&&!logged.length;
  const dishes=item?.result.meals.filter(m=>m.day===day)??[];
  const total=dishes.reduce((n,d)=>n+d.calories,0);
  const show=(next:Tool|null,result?:Order)=>{
    if(next!=='optimize'||tool!=='optimize')setNotes('');
    if(next==='day'&&tool!=='day')setPlan(initialPlan(labels));
    setInstagram({link:''});setClip(undefined);setLink('');setMode('photo');
    setVoiceBusy(false);setSnack(undefined);setTool(next);setItem(result);setDay(1);setPhoto(undefined);setMessage('');
    scroll.current?.scrollTo({y:0,animated:false});
  };
  useEffect(()=>{
    if(!share||busy||voiceBusy)return;
    const incoming=takeRecipe(share);
    if(!incoming)return;
    show('recipe');
    if(incoming.kind==='youtube'){
      setMode('youtube');setLink(incoming.link);
    }else if(incoming.kind==='instagram'){
      setMode('instagram');setInstagram({link:incoming.link});
    }else{
      setMode('clip');
      if(incoming.kind==='clip')setClip(incoming.clip);
      if(incoming.kind==='error')setMessage(incoming.message);
    }
  },[share,busy,voiceBusy]);
  async function openWeek(){
    if(lock.current)return;
    lock.current=true;setBusy(true);setMessage('');
    try{
      const saved:WeeklyOrder|null=await weekly('current');
      show('week',saved&&shift(saved.result.week.start,6)>=dateAt(0)?saved:undefined);
    }catch{setMessage(t('wp.sync'));}
    finally{lock.current=false;setBusy(false);}
  }
  function back(){
    if (tool && !freeze) show(null);
    else if (router.canGoBack()) router.back();
    else router.replace('/add');
  }
  async function pick(camera:boolean) {
    if(lock.current)return;
    lock.current=true;
    setMessage('');
    try {
      if(camera && Platform.OS!=='web' && !(await Picker.requestCameraPermissionsAsync()).granted) throw Error();
      const options:Picker.ImagePickerOptions={mediaTypes:['images'],quality:0.85,cameraType:Picker.CameraType.back};
      const result=await (camera?Picker.launchCameraAsync(options):Picker.launchImageLibraryAsync(options));
      if(result.canceled)return;
      const asset=result.assets[0];
      const size=asset.width>asset.height?{width:Math.min(asset.width,1280)}:{height:Math.min(asset.height,1280)};
      const pic=await manipulateAsync(asset.uri,[{resize:size}],{compress:0.75,format:SaveFormat.JPEG,base64:true});
      if(!pic.base64||pic.base64.length>4500000)throw Error();
      setPhoto({uri:pic.uri,base64:pic.base64});
    } catch {setMessage(t('k.photoError'));}
    finally {lock.current=false;}
  }
  async function run(){
    if(!tool||lock.current||missing)return;
    if((tool==='day'||tool==='week'||tool==='report') && dateAt(0)!==days[6].date){setMessage(t('common.retry'));return;}
    if(!walletReady){retryWallet();return;}
    if(tokenBalance<price){router.push('/settings?panel=tokens');return;}
    lock.current=true;setBusy(true);setMessage('');
    try {
      const profile=tool==='recipe'?null:await loadNutritionProfile();
      const input=tool==='freeze'?{}:tool==='recipe'?{language,youtube}:{
        language:tool==='day'||tool==='week'?'en':language,notes:notes.trim(),goal:profile?.goal,style:profile?.style,
        targets:{calories:dailyGoal,...macroGoals},
        ...(tool==='snack' && snack ? {preferences:snack} : {}),
        ...(tool==='week'?{week}:{}),
        ...(tool==='day'?{plan,consumedToday:days[6],loggedFoods:todayEntries.slice(-40).map(e=>e.name.slice(0,70))}:{}),
        ...(personalized ? {remaining:{
          calories:dailyGoal-days[6].calories, protein:macroGoals.protein-days[6].protein,
          carbs:macroGoals.carbs-days[6].carbs, fat:macroGoals.fat-days[6].fat,
        }}:{}),
        ...(tool==='report'?{days,coach:await coachInput(entries,days[0].date,waterIntakeUnlocked?waterGoalGlasses*250:0)}:tool==='snack'||tool==='optimize'?{consumedToday:days[6]}:{}),
      };
      const result=await order({tool,input,clip:tool==='recipe'?activeClip:undefined,photo:tool==='recipe'&&mode==='photo'?photo?.base64:undefined});
      if(!result)throw Error();
      if(tool==='snack' && snack) await rememberSnack(snack);
      show(tool,tool==='freeze'?undefined:result);
    } catch (error) {
      if (error instanceof KitchenError) {
        const gaps=Object.entries(error.missing??{}).map(([slot,n])=>
          (slot.startsWith('Snack ')?t('dp.Snack')+slot.slice(5):t('dp.'+slot))+' × '+n);
        setMessage(gaps.length?t('wp.missing')+'\n'+gaps.join(' · '):t(error.key));
        return;
      }
      setMessage(t('k.error'));
      await refreshKitchen();
      retryWallet();
    } finally {lock.current=false;setBusy(false);}
  }
  function log(dish:Dish) {
    const preview = personalized || tool==='recipe'||tool==='day'||tool==='week' ? {
      variant: 'snack' as const,
      title: dish.name,
      summary: (
        <View style={s.snackPreview}>
          <Text style={[s.heading,accent,{paddingStart:44}]}>+{dish.calories} kcal</Text>
          <View style={[s.snackTotal,{borderColor:theme.cardBorder}]}>
            <Text style={[s.bold,muted]}>{t('today.title')}</Text>
            <Text style={[s.bold,ink]}>{days[6].calories} → {days[6].calories+dish.calories} kcal</Text>
          </View>
        </View>
      ),
    } : { title:t('meal.addToday'), message:dish.name+' · '+dish.calories+' kcal' };
    showDialog({...preview,actions:[
      {label:t('common.cancel'),variant:'secondary'},
      {label:t('meal.addToday'),onPress:async()=>{
        if(lock.current)return;
        lock.current=true;
        try{
          const {name,calories,protein,carbs,fat}=dish;
          await addFood({...(item?.result.week && dish.slot?{foodKey:weeklyKey(item.request_id,dish.day,dish.slot)}:{}),name,calories,protein,carbs,fat,quantity:dish.portion,source:'meal',...(dish.slot?{mealLabel:dish.slot}:tool==='snack'?{mealLabel:'Snack'}:{})});
          if(!dish.slot)router.replace('/');
        }catch{setMessage(t('k.logError'));}
        finally{lock.current=false;}
      }},
    ]});
  }
  const cost=(n:number)=><View style={s.line}><StarCoin size={20}/><Text style={[s.bold,ink]}>{n}</Text></View>;
  const button=(title:string,action:()=>void,disabled=false)=>(
    <Pressable accessibilityRole="button" disabled={disabled} onPress={action}
      style={({pressed})=>[s.action,{opacity:disabled?0.48:pressed?0.75:1}]}>
      {busy?<ActivityIndicator color="white"/>:tool==='day'?<View style={[s.line,{justifyContent:'center'}]}>
        <Ionicons name="color-wand" size={21} color="#FFE695"/><Text style={[s.white,{flexShrink:1}]}>{title}</Text>
      </View>:<Text style={s.white}>{title}</Text>}
    </Pressable>
  );
  const mealForm=(tool==='optimize'||tool==='day'||tool==='week') && !item;
  const actionLabel=!walletReady?t('common.retry'):tokenBalance<price?t(tool==='week'?'wp.get':'ai.notEnoughTokens'):tool==='week'?t('wp.generate')+' · '+priceLabel(price):
    tool==='snack'?t('sn.generate'):t(tool==='day'?'dp.generate':tool==='recipe'?'recipe.generate':tool==='optimize'?'opt.generate':tool==='freeze'?'k.freeze':'k.generate')+' · '+priceLabel(price);
  const feedback=message?<Text accessibilityLiveRegion="polite" style={[s.body,{color:theme.danger}]}>{message}</Text>:null;
  const latest=tool && !item ? kitchen.items.find(o=>o.tool===tool) : undefined;
  const title=t(tool?'k.'+tool:'k.title');
  return <SafeAreaView style={{flex:1,backgroundColor:theme.background}}>
    <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
      <View style={[s.line,{paddingHorizontal:16,minHeight:54}]}>
        <Pressable accessibilityRole="button" disabled={busy||voiceBusy} onPress={back} hitSlop={10} style={s.line}>
          <Ionicons name="chevron-back" size={18} color={theme.primary}/>
          <Text style={[s.bold,{color:theme.primary}]}>{t('common.back')}</Text>
        </Pressable>
        <View style={{flex:1}}/>
        {!tool && <Pressable accessibilityRole="button" accessibilityLabel={priceLabel(tokenBalance)}
          hitSlop={10} onPress={()=>router.push('/settings?panel=tokens')}>{cost(tokenBalance)}</Pressable>}
      </View>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
        {!tool ? <>
          <View style={s.hero}>
            <View style={[StyleSheet.absoluteFill,{right:width<370?-36:0}]}><GameScene world="keep"/></View>
            <Text style={[s.title,{color:'white',maxWidth:'65%'}]}>{title}</Text>
            <Text style={{color:'#FFE595',fontWeight:'700',maxWidth:'60%'}}>{t('k.intro')}</Text>
          </View>
          {sections.map(([section,keys])=>(
            <View key={section}>
              <Text accessibilityRole="header" style={[s.section,accent]}>{t('k.'+section)}</Text>
              {keys.map((key,i)=>(
                <Pressable key={key} accessibilityRole="button" accessibilityLabel={t('k.'+key)}
                  disabled={busy} onPress={()=>key==='week'?openWeek():show(key)} style={({pressed})=>[s.row,pressed && {backgroundColor:theme.chipBackground}]}>
                  <Ionicons name={tools[key][0]} size={22} color={section==='ideas'?theme.primary:section==='plans'?accent.color:theme.isDark?'#91C5FF':'#3269BD'}/>
                  <View style={[s.rowText,{minHeight:height<740?48:54,borderColor:theme.cardBorder,borderTopWidth:i?StyleSheet.hairlineWidth:0}]}>
                    <Text style={[s.bold,ink,{flex:1,fontSize:16}]}>{t('k.'+key)}</Text>
                    {busy&&key==='week'?<ActivityIndicator color={theme.primary}/>:<Ionicons name="chevron-forward" color={theme.mutedText} size={16}/>}
                  </View>
                </Pressable>
              ))}
            </View>
          ))}
        </> : <>
          {personalized && item ? <SnackChoices meal={tool==='optimize'} key={item.request_id} dishes={dishes}
            summary={item.result.summary} consumed={days[6].calories} goal={dailyGoal}
            onLog={log} onEdit={()=>show(tool)}/> : <>
          <View style={s.line}><GameBadge icon={tools[tool][0]} tone={tools[tool][1]} size={39}/>
            <Text style={[s.title,ink,{flex:1}]}>{title}</Text></View>
          {tool==='report'?<>
            <WeeklyCoach key={item?.request_id??'setup'} item={item} start={days[0].date} count={logged.length} busy={busy} onOpen={saved=>show('report',saved)}/>
            {!item&&!!logged.length&&button(actionLabel,run,busy||missing)}
          </>:item?.result.week && tool==='week'?<WeeklyResults key={item.request_id} item={item as WeeklyOrder} onChange={setItem} onLog={log} onNew={()=>show('week')}/> :
          item && tool==='day' && dishes[0]?.slot ? <DayResults meals={dishes} summary={item.result.summary}
            logged={todayEntries.map(e=>e.name.toLowerCase())} onLog={log} onEdit={()=>show('day')}/> :
          item?.result.recipe && tool==='recipe' ? <RecipeResult key={item.request_id}
            dish={dishes[0]} recipe={item.result.recipe} tip={item.result.summary} onLog={log} onNew={()=>show('recipe')}/>
          : item ? <>
            <Text style={[s.body,ink]}>{item.result.summary}</Text>
            {tool==='week' && <View style={[s.line,{justifyContent:'space-between'}]}>
              {[1,2,3,4,5,6,7].map(n=><Pressable key={n} accessibilityRole="button" accessibilityState={{selected:n===day}}
                onPress={()=>setDay(n)} style={[s.tab,{backgroundColor:day===n?'#7043BD':theme.chipBackground}]}>
                <Text style={[s.bold,day===n?{color:'white'}:ink]}>{n}</Text></Pressable>)}
            </View>}
            {(tool==='day'||tool==='week')&&<Text style={[s.heading,ink]}>{t('k.dayNumber',{n:day})} · {total} kcal</Text>}
            {dishes.map((d,i)=><View key={i} style={[s.dish,box]}>
              <Text style={[s.heading,ink]}>{d.name}</Text>
              <Text style={[s.body,muted]}>{d.portion}</Text>
              <Text style={[s.bold,accent]}>{d.calories} kcal · P {d.protein}g · C {d.carbs}g · F {d.fat}g</Text>
              <Pressable accessibilityRole="button" style={{paddingVertical:9}} onPress={()=>log(d)}>
                <Text style={[s.bold,{color:theme.primary}]}>＋ {t('meal.addToday')}</Text></Pressable>
            </View>)}
            <Text style={muted}>{t('k.caution')}</Text>
            {button(t('common.done'),back)}
          </> : <>
            {latest && tool!=='recipe' && (tool!=='week'||!latest.result.week) && <Pressable accessibilityRole="button" disabled={busy||voiceBusy} style={s.latest} onPress={()=>show(tool,latest)}>
              <Ionicons name="time-outline" color={accent.color} size={18}/>
              <Text style={[s.bold,accent,{flexShrink:1}]}>{t('k.latest')}</Text>
            </Pressable>}
            {tool==='week'?<WeeklySetup busy={busy} onBusy={setVoiceBusy} update={changeWeek} onOpen={result=>show('week',result)}/> :
            tool==='day' ? <DailyQuest plan={plan} labels={labels} update={v=>{setPlan(v);setMessage('');}} used={days[6]}
              goal={{calories:dailyGoal,...macroGoals}} busy={busy} onBusy={setVoiceBusy}/> :
            tool==='recipe' ? <>
              <VideoRecipeInput mode={mode} change={next=>{setMode(next);setMessage('');}}
                clip={activeClip} onClip={v=>{setClip(v);setMode('clip');setMessage('');}}
                link={mode==='instagram'?instagram.link:link} onReel={onReel}
                onLink={v=>{if(mode==='instagram')setInstagram({link:v});else setLink(v);setMessage('');}}
                busy={busy} onOpen={saved=>show('recipe',saved)}/>
              {mode==='photo'&&<RecipePhoto uri={photo?.uri} busy={busy} onPick={pick}/>}
            </> :
            tool==='optimize' ? <>
              <KitchenProgress consumed={days[6].calories} meal/>
              <MealDescription value={notes} onChange={setNotes} disabled={busy} onBusy={setVoiceBusy}/>
            </> : tool==='snack' ? <SnackQuest consumed={days[6].calories} onChange={setSnack} busy={busy}/> : <>
            <Text style={[s.body,muted]}>{t('k.hint.'+tool)}</Text>
            <View style={[s.dish,box]}>
              <Text style={[s.bold,ink]}>{yesterday}</Text>
              <Text style={[s.body,accent]}>{t(protectedDay?'k.protected':eligible?'k.available':'k.unavailable')}</Text>
            </View>
            </>}
            {!mealForm && (tool!=='recipe'||hasSource) && !(tool==='freeze' && !eligible) && button(actionLabel,run,busy||missing)}
          </>}
          </>}
        </>}
        {!mealForm && feedback}
      </ScrollView>
      {mealForm && <View style={{paddingHorizontal:18,paddingVertical:10,gap:8,borderTopWidth:1,borderColor:theme.cardBorder}}>
        {tool==='week'&&walletReady&&tokenBalance<price&&<>
          <View style={s.line}><StarCoin size={24}/><Text style={[s.bold,ink]}>{tokenBalance} / {price} {t('settings.tokens')}</Text>
          <Text style={[muted,{flex:1,textAlign:'right'}]}>{t('wp.needed',{n:price-tokenBalance})}</Text></View>
          <View style={{backgroundColor:theme.cardBorder,height:6,borderRadius:5}}><View style={{width:`${100*tokenBalance/price}%`,height:6,borderRadius:5,backgroundColor:'#8256DC'}}/></View>
        </>}
        {feedback}
        {button(actionLabel,run,busy||missing)}
      </View>}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  snackPreview:{width:'100%',gap:14,marginTop:6},
  snackTotal:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:6,borderTopWidth:1,paddingTop:14},
  content:{paddingHorizontal:18,gap:15,paddingBottom:36},
  line:{flexDirection:'row',gap:6,alignItems:'center'},
  hero:{borderRadius:22,overflow:'hidden',minHeight:108,justifyContent:'center',gap:6,padding:18},
  title:{fontSize:23,fontWeight:'900'},
  heading:{fontSize:18,fontWeight:'800'},
  bold:{fontSize:15,fontWeight:'700'},
  body:{fontSize:16,lineHeight:23},
  note:{fontSize:13,lineHeight:19},
  section:{fontSize:12,fontWeight:'800',textTransform:'uppercase',letterSpacing:1,paddingVertical:5},
  row:{flexDirection:'row',alignItems:'center',paddingHorizontal:4,gap:14},
  rowText:{flex:1,flexDirection:'row',alignItems:'center',gap:8,paddingVertical:10},
  latest:{flexDirection:'row',gap:6,alignItems:'center',minHeight:44,marginVertical:-9},
  dish:{gap:8,borderWidth:1,borderRadius:18,padding:15},
  action:{minHeight:52,borderRadius:16,backgroundColor:'#7043BD',borderBottomWidth:4,borderColor:'#472384',justifyContent:'center',padding:10},
  white:{fontSize:16,fontWeight:'800',color:'white',textAlign:'center'},
  tab:{flex:1,alignItems:'center',justifyContent:'center',height:42,borderRadius:12},
});
