import { useEffect,useRef,useState } from 'react';
import { Image,Pressable,StyleSheet,Text,TextInput,View } from 'react-native';
import Svg,{ Path,Rect } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { GameScene } from './GameKit';
import { StarCoin } from './StarCoin';
import { FoodIcon } from '@/src/icons/FoodIcon';
import { MealDescription } from './MealDescription';
import { useCalories } from '@/src/context/CalorieContext';
import { useTokens } from '@/src/context/TokenContext';
import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';
import { getDateKey } from '@/src/date';
import storage from '@/src/services/accountStorage';
import { shift,weekly,weeklyKey,type WeekSetup,type WeeklyOrder } from '@/src/services/weekly';
import type { Dish,Order } from '@/src/services/kitchen';
import { readPortion } from './dayPortion';

const key='weekly-choices-v1';
const days=Array.from({length:7},(_,i)=>i+1);
const date=(d:string)=>new Date(d+'T12:00:00');
const short=(d:string)=>date(d).toLocaleDateString('en-US',{month:'short',day:'numeric'});
const range=(d:string)=>short(d)+' – '+short(shift(d,6));
function Hero({title,main,detail,chest}:{title:string;main:string;detail?:string;chest?:boolean}){
  return <View style={s.hero}>
    <View style={[StyleSheet.absoluteFill,{right:-25}]}><GameScene world="keep"/></View>
    <Image accessible={false} source={require('../../assets/brand/mark.png')} style={s.knight}/>
    {chest&&<Svg width={47} height={40} viewBox="0 0 48 40" style={{position:'absolute',right:54,bottom:5}}>
      <Rect x={3} y={14} width={42} height={23} rx={5} fill="#843B22" stroke="#522167" strokeWidth={2}/>
      <Path d="M4 19V12Q4 5 11 5H37Q44 5 44 12V19Z" fill="#EC8C28" stroke="#FFCB4C" strokeWidth={3}/>
      <Path d="M11 7V35M37 7V35M4 21H44M5 35H43" stroke="#FFBB31" strokeWidth={4}/>
      <Rect x={18} y={16} width={12} height={12} rx={3} fill="#FFE87B" stroke="#E89222" strokeWidth={2}/>
      <Path d="M24 20V24" stroke="#6B2D1D" strokeWidth={3} strokeLinecap="round"/>
    </Svg>}
    <View style={{paddingRight:chest?98:88,gap:5}}>
      <Text style={[s.bold,{color:'white'}]}>{title}</Text>
      <Text style={s.gold}>{main}</Text>
      {!!detail&&<Text style={{color:'white',fontSize:13,fontWeight:'700'}}>{detail}</Text>}
    </View>
  </View>;
}
function useColors(){
  const theme=useAppTheme();
  return {theme,ink:{color:theme.text},muted:{color:theme.mutedText},line:{borderColor:theme.cardBorder},
    purple:theme.isDark?'#CCB5FF':'#6031A8',soft:theme.isDark?'#352750':'#EEE6FF'};
}
type SetupProps={busy:boolean;onBusy:(v:boolean)=>void;update:(v:WeekSetup)=>void;onOpen:(o:Order)=>void};
export function WeeklySetup({busy,onBusy,update,onOpen}:SetupProps){
  const {t}=useLanguage();
  const {theme,ink,muted,line,purple,soft}=useColors();
  const {macroGoals:g,dailyGoal}=useCalories();
  const {kitchen}=useTokens();
  const today=getDateKey();
  const [w,set]=useState<WeekSetup>({start:today,count:3,options:[],leftovers:false,likes:'',avoid:'',notes:''});
  const [savedOK,setSavedOK]=useState(true);
  const [loaded,ready]=useState(false),[voice,speaking]=useState(false),[opening,setOpening]=useState(false);
  const [history,show]=useState(false),[error,fail]=useState(false);
  const [saved,list]=useState<{start:string;id:string}[]>([]);
  const local=kitchen.items.flatMap(o=>o.result.week?[{id:o.request_id,start:o.result.week.start}]:[]);
  const plans=[...local,...saved.filter(v=>!local.some(o=>o.id===v.id))];
  useEffect(()=>{
    let active=true;
    weekly('list').then(data=>{if(active)list(data);}).catch(()=>{if(active)fail(true);});
    (async()=>{
      try{
        const raw=await storage.getItem(key);
        const v=JSON.parse(raw||await storage.getItem('snack-preferences-v1')||'{}');
        if(active)set(prev=>({...prev,likes:v.likes||'',avoid:v.avoid||'',notes:v.notes||'',options:v.options||[],
          count:v.count||3,leftovers:!!v.leftovers,start:v.start>=today&&v.start<=shift(today,28)?v.start:today}));
      }catch{}finally{if(active)ready(true);}
    })();
    return ()=>{active=false;};
  },[]);
  useEffect(()=>{if(loaded)update(w);},[w,loaded,update]);
  function patch(change:Partial<WeekSetup>){
    const next={...w,...change};set(next);update(next);
    void storage.setItem(key,JSON.stringify(next)).then(()=>setSavedOK(true)).catch(()=>setSavedOK(false));
  }
  const disabled=busy||opening||!loaded;
  const step=(label:string,value:string,minus:boolean,plus:boolean,move:(n:number)=>void)=>
    <View style={[s.row,s.border,line]}>
      <Text style={[s.bold,ink,{flex:1}]}>{label}</Text>
      {[-1,1].map(n=><View key={n} style={s.row}>
        {n===1&&<Text style={[s.bold,ink]}>{value}</Text>}
        <Pressable disabled={disabled||(n===1?plus:minus)} accessibilityRole="button" accessibilityLabel={label+(n===1?' +':' −')}
          hitSlop={4} style={[s.step,{backgroundColor:soft,opacity:(n===1?plus:minus)?0.4:1}]} onPress={()=>move(n)}>
          <Ionicons name={n===1?'add':'remove'} size={22} color={purple}/>
        </Pressable>
      </View>)}
    </View>;
  const chip=(label:string,selected:boolean,press:()=>void)=><Pressable key={label} accessibilityRole="button" aria-pressed={selected}
    disabled={disabled} onPress={press} style={[s.chip,{backgroundColor:selected?soft:theme.card,borderColor:selected?purple:theme.cardBorder}]}>
    {selected&&<Ionicons name="checkmark-circle" color={purple} size={16}/>}
    <Text style={[s.small,{color:selected?purple:theme.text}]}>{label}</Text>
  </Pressable>;
  async function open(id:string){
    setOpening(true);onBusy(true);fail(false);
    try{onOpen(await weekly('read',id));}
    catch{fail(true);}finally{onBusy(false);setOpening(false);}
  }
  return <>
    <Hero title={t('settings.dailyCalories')} main={dailyGoal.toLocaleString('en-US')+' kcal'} detail={`P ${g.protein} g   C ${g.carbs} g   F ${g.fat} g`}/>
    {!!plans.length&&<Pressable accessibilityRole="button" disabled={disabled||voice} onPress={()=>show(!history)} style={s.row}>
      <Ionicons name="time-outline" color={purple} size={19}/><Text style={[s.bold,{color:purple,flex:1}]}>{t('wp.saved')} ({plans.length})</Text>
      <Ionicons name={history?'chevron-up':'chevron-down'} color={purple} size={17}/>
    </Pressable>}
    {history&&plans.map(o=><Pressable key={o.id} accessibilityRole="button" disabled={disabled||voice} onPress={()=>open(o.id)} style={[s.row,s.border,line]}>
      <Text style={[s.bold,ink,{flex:1}]}>{range(o.start)}</Text><Ionicons name="chevron-forward" size={18} color={theme.primary}/>
    </Pressable>)}
    {error&&<Pressable onPress={()=>weekly('list').then(v=>{list(v);fail(false);}).catch(()=>fail(true))}><Text style={{color:theme.danger}}>{t('wp.saved')} · {t('common.retry')}</Text></Pressable>}
    <View>{step(t('wp.start'),short(w.start),w.start<=today,w.start>=shift(today,28),n=>patch({start:shift(w.start,n)}))}
      {step(t('wp.count'),String(w.count),w.count===2,w.count===4,n=>patch({count:w.count+n}))}</View>
    <Text style={[s.small,muted]}>{['Breakfast','Lunch','Dinner','Snack'].slice(w.count===2?1:0,w.count===4?4:3).map(v=>t('dp.'+v)).join(' · ')}</Text>
    <Text style={[s.heading,ink]}>{t('wp.style')}</Text>
    <View style={s.wrap}>{['quick','budget','prep'].map(v=>chip(t('dp.'+v),w.options.includes(v),()=>patch({options:w.options.includes(v)?w.options.filter(x=>x!==v):[...w.options,v]})))}</View>
    <Text style={[s.heading,ink]}>{t('wp.variety')}</Text>
    <View style={s.wrap}>{[false,true].map(v=>chip(t(v?'wp.reuse':'wp.more'),v===w.leftovers,()=>patch({leftovers:v})))}</View>
    <Text style={[s.heading,ink]}>{t('dp.preferences')}</Text>
    <View>{(['likes','avoid'] as const).map(k=><View key={k} style={[s.row,s.border,line]}>
      <Ionicons name={k==='likes'?'heart-outline':'remove-circle-outline'} size={21} color={k==='likes'?theme.primary:theme.danger}/>
      <View style={{flex:1}}>
      {!!w[k]&&<Text style={[s.small,muted]}>{t('sn.'+k)}</Text>}
      <TextInput accessibilityLabel={t('sn.'+k)} value={w[k]} editable={!disabled} maxLength={140} style={[s.input,ink]}
        placeholderTextColor={theme.mutedText} placeholder={t('sn.'+k)} onChangeText={v=>patch({[k]:v})}/>
      </View>
      <Ionicons name="pencil-outline" size={16} color={theme.mutedText}/>
    </View>)}</View>
    <MealDescription daily value={w.notes} onChange={notes=>patch({notes})} disabled={disabled} onBusy={v=>{speaking(v);onBusy(v);}}/>
    <Text style={[s.note,muted]}>{savedOK?t('wp.notice'):t('k.error')}</Text>
  </>;
}

function Shopping({item}:{item:WeeklyOrder}){
  const {ink,line,purple,muted}=useColors();
  const {t}=useLanguage();
  const [shown,setShown]=useState(false),[checked,setChecked]=useState<string[]>([]);
  const totals=new Map<string,number>();
  const key='groceries:'+item.request_id;
  useEffect(()=>{storage.getItem(key).then(v=>{if(v)setChecked(JSON.parse(v));}).catch(()=>undefined);},[key]);
  for(const m of item.result.meals)for(const p of readPortion(m.portion).parts){
    const name=p.name.toLowerCase();totals.set(name,(totals.get(name)||0)+p.grams);
  }
  return <>
    <Pressable accessibilityRole="button" aria-expanded={shown} style={s.row} onPress={()=>setShown(!shown)}>
      <Ionicons name="basket" color={purple} size={25}/><Text style={[s.heading,ink,{flex:1}]}>{t('wp.shopping')}</Text>
      <Ionicons name={shown?'chevron-up':'chevron-down'} size={18} color={purple}/>
    </Pressable>
    {shown&&<View><Text style={[s.note,muted]}>{t('wp.weights')}</Text>
      {[...totals].sort(([a],[b])=>a.localeCompare(b)).map(([name,g])=>{
        const id=name+':'+Math.round(g*10),done=checked.includes(id);
        return <Pressable key={name} style={[s.row,s.border,line]} accessibilityRole="checkbox" aria-checked={done} onPress={()=>{
          const next=done?checked.filter(v=>v!==id):[...checked,id];setChecked(next);
          void storage.setItem(key,JSON.stringify(next)).catch(()=>undefined);
        }}>
          <Ionicons name={done?'checkmark-circle':'ellipse-outline'} size={21} color={purple}/>
          <Text style={[s.body,ink,{flex:1,textDecorationLine:done?'line-through':'none'}]}>{name}</Text>
          <Text style={[s.bold,ink]}>{Math.round(g*10)/10} g</Text>
        </Pressable>;
      })}</View>}
  </>;
}

export function WeeklyResults({item,onChange,onLog,onNew}:{item:WeeklyOrder;onChange:(item:Order)=>void;onLog:(meal:Dish)=>void;onNew:()=>void}){
  const {t}=useLanguage(),{theme,ink,muted,line,purple,soft}=useColors();
  const {entries}=useCalories(),{retryWallet,refreshKitchen}=useTokens();
  const {week:w,meals}=item.result;
  const today=getDateKey(),id=item.request_id;
  const dayDate=(day:number)=>shift(w.start,day-1);
  const [day,select]=useState(days.find(n=>dayDate(n)===today)??1);
  const [open,expand]=useState(0),[recipe,show]=useState(false);
  const [error,fail]=useState(false),[busy,wait]=useState(false);
  const lock=useRef(false),live=useRef(true);
  useEffect(()=>{live.current=true;return ()=>{live.current=false;};},[]);
  const logged=(m:Dish,when=dayDate(m.day))=>entries.some(e=>e.date===when&&e.foodKey===weeklyKey(id,m.day,m.slot!)&&e.calories===m.calories&&e.name===m.name);
  const group=(n:number)=>meals.filter(m=>m.day===n);
  const complete=days.filter(n=>group(n).every(m=>logged(m)));
  const dishes=group(day);
  async function action(kind:'swap'|'claim',value:number){
    if(lock.current)return;
    lock.current=true;wait(true);fail(false);
    try{
      const updated=await weekly(kind,id,value,w.swaps);
      if(live.current){onChange(updated);show(false);}void refreshKitchen();
      if(kind==='claim')retryWallet();
    }catch{
      fail(true);
      const fresh=await weekly('read',id).catch(()=>null);
      if(fresh&&live.current)onChange(fresh);
    }finally{lock.current=false;wait(false);}
  }
  return <>
    <Hero chest title={range(w.start)} main={t('wp.progress',{n:complete.length})} detail={t('wp.left',{n:3-w.swaps})}/>
    <View style={s.path}>
      <View style={[s.rail,{backgroundColor:theme.cardBorder}]}/>
      {days.map(n=>{
        const d=date(dayDate(n)),active=n===day,done=complete.includes(n);
        return <Pressable key={n} onPress={()=>{select(n);expand(0);show(false);}} style={s.stop}
          accessibilityRole="button" aria-selected={active} accessibilityLabel={short(dayDate(n))}>
          {done&&n<7&&complete.includes(n+1)&&<View style={[s.rail,{left:'50%',right:'-50%',backgroundColor:theme.primary}]}/>}
          <View style={[s.node,{backgroundColor:active?'#7043BD':done?'#18805A':theme.chipBackground,borderColor:active?soft:theme.background}]}>
            {done?<Ionicons name="checkmark" color="white" size={18}/>:<Text style={[s.small,active?{color:'white'}:ink]}>{d.getDate()}</Text>}
          </View>
          <Text style={[s.small,active?{color:purple}:muted]}>{d.toLocaleDateString('en-US',{weekday:'short'})}</Text>
        </Pressable>;
      })}
    </View>
    <View style={s.row}><Text style={[s.heading,ink,{flex:1,fontSize:21}]}>{date(dayDate(day)).toLocaleDateString('en-US',{weekday:'long'})}</Text>
      <Text style={[s.bold,ink]}>{dishes.reduce((sum,m)=>sum+m.calories,0).toLocaleString('en-US')} kcal</Text>
    </View>
    {dayDate(day)!==today&&<Text style={[s.note,muted]}>{t('wp.rules')}</Text>}
    {dishes.map((m,i)=>{
      const added=logged(m,today),detail=readPortion(m.portion);
      return <View key={i} style={[s.border,line,{gap:10,paddingBottom:14}]}>
        <Pressable accessibilityRole="button" aria-expanded={open===i} style={s.row} onPress={()=>{expand(open===i?-1:i);show(false);}}>
          <FoodIcon name={m.name} size={50}/>
          <View style={{flex:1,gap:3}}>
            <Text style={[s.small,{color:purple}]}>{t('dp.'+m.slot)} · {t('recipe.minutes',{n:m.minutes!})}</Text>
            <Text style={[s.heading,ink]}>{m.name}</Text><Text style={[s.small,muted]}>{m.calories} kcal</Text>
          </View>
          {logged(m)&&<Ionicons name="checkmark-circle" size={22} color={theme.primary}/>}
          <Ionicons name={open===i?'chevron-up':'chevron-forward'} size={16} color={theme.mutedText}/>
        </Pressable>
        {open===i&&<>
          <View style={s.row}>{(['protein','carbs','fat'] as const).map(k=><View style={s.macro} key={k}>
            <Text style={[s.small,muted]}>{t('today.'+k)}</Text><Text style={[s.bold,ink]}>{m[k]} g</Text>
          </View>)}</View>
          {recipe&&<View style={{gap:7}}>
            {detail.parts.map((p,j)=><View key={j} style={s.row}><Text style={[s.body,ink,{flex:1}]}>{p.name}</Text><Text style={[s.small,ink]}>{p.grams} g</Text></View>)}
            <Text style={[s.body,ink]}>{detail.method}</Text>
          </View>}
          <View style={s.row}>
            <Pressable accessibilityRole="button" onPress={()=>show(!recipe)} style={s.macro}>
              <Text style={[s.bold,{color:theme.primary}]}>{t(recipe?'wp.hide':'wp.recipe')}</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={()=>onLog(m)} disabled={added||busy}
              style={[s.add,{backgroundColor:added?soft:'#7043BD'}]}>
              <Text style={[s.bold,{color:added?purple:'white',textAlign:'center'}]}>{added?'✓ '+t('today.title'):'＋ '+t('meal.addToday')}</Text>
            </Pressable>
          </View>
          {!logged(m)&&!added&&w.swaps<3&&<Pressable accessibilityRole="button" disabled={busy} style={s.center}
            onPress={()=>action('swap',meals.indexOf(m))}><Ionicons name="swap-horizontal" size={18} color={purple}/><Text style={[s.small,{color:purple}]}>{t('wp.swap')} · {t('wp.left',{n:3-w.swaps})}</Text></Pressable>}
        </>}
      </View>;
    })}
    {error&&<Text style={{color:theme.danger}}>{t('wp.sync')}</Text>}
    <Shopping item={item}/>
    <Text style={[s.heading,ink]}>{t('wp.rewards')}</Text>
    {dayDate(day)===today&&<Text style={[s.note,muted]}>{t('wp.rules')}</Text>}
    <View style={s.row}>{[3,5,7].map((n,i)=>{
      const claimed=w.claimed.includes(n),eligible=complete.length>=n;
      return <Pressable key={n} accessibilityRole="button" disabled={busy||claimed||!eligible} style={[s.macro,{backgroundColor:eligible?soft:theme.chipBackground,padding:8,borderRadius:14}]} onPress={()=>action('claim',n)}>
        <Text style={[s.small,ink]}>{t('wp.days',{n})}</Text>
        <View style={s.row}><StarCoin size={18}/><Text style={[s.bold,ink]}>+{i+1}</Text>{n===7&&<Ionicons name="trophy" color={purple} size={17}/>}</View>
        <Text style={[s.small,{color:purple}]}>{claimed?t('profile.claimed'):eligible?t('profile.claim'):complete.length+' / '+n}</Text>
      </Pressable>;
    })}</View>
    <Text style={[s.note,muted]}>{t('k.caution')}</Text>
    <Pressable style={s.center} disabled={busy} accessibilityRole="button" onPress={onNew}><Text style={[s.bold,{color:purple}]}>{t('wp.new')}</Text></Pressable>
  </>;
}
const s=StyleSheet.create({
  hero:{overflow:'hidden',borderRadius:21,padding:16,minHeight:118,justifyContent:'center'},
  knight:{position:'absolute',right:7,width:85,height:94,resizeMode:'contain'},
  gold:{color:'#FFE393',fontWeight:'900',fontSize:23},
  heading:{fontSize:17,fontWeight:'900'},bold:{fontSize:15,fontWeight:'800'},small:{fontSize:13,fontWeight:'700'},
  note:{fontSize:13,lineHeight:19},body:{fontSize:15,lineHeight:22},
  row:{flexDirection:'row',alignItems:'center',gap:8,minHeight:24},
  border:{borderBottomWidth:StyleSheet.hairlineWidth,paddingVertical:6},
  step:{height:36,width:38,borderRadius:12,alignItems:'center',justifyContent:'center'},
  wrap:{flexDirection:'row',flexWrap:'wrap',gap:7},
  chip:{minHeight:40,paddingHorizontal:11,borderWidth:1,borderBottomWidth:2,borderRadius:14,flexDirection:'row',alignItems:'center',gap:4},
  input:{fontSize:16,minHeight:42},
  path:{flexDirection:'row'},rail:{position:'absolute',top:17,left:16,right:16,height:3},
  stop:{alignItems:'center',flex:1,gap:5},node:{alignItems:'center',justifyContent:'center',width:36,height:36,borderWidth:3,borderRadius:18},
  macro:{alignItems:'center',flex:1,gap:5,justifyContent:'center',minHeight:44},
  add:{flex:1.2,padding:10,minHeight:46,borderRadius:15,justifyContent:'center'},
  center:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,minHeight:42},
});
