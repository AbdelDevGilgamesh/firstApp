import {useCallback,useRef,useState} from 'react';
import {ActivityIndicator,Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {router,useFocusEffect} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {useTokens} from '@/src/context/TokenContext';
import {useAppTheme} from '@/src/theme/appTheme';
import {getDateKey} from '@/src/date';
import {needed,reports,updateQuest,type Coaching} from '@/src/services/coach';
import {shift} from '@/src/services/weekly';
import type {Order} from '@/src/services/kitchen';
import {FoodIcon} from '@/src/icons/FoodIcon';
import {GameScene} from './GameKit';
import {StarCoin} from './StarCoin';

const short=(date:string)=>new Date(date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});
const range=(date:string)=>short(date)+' – '+short(shift(date,6));
const label={log:'Logging',protein:'Protein',water:'Hydration'};
const challenge=(c:Coaching)=>c.kind==='log'?'Log meals for 7 days in a row':
  c.kind==='protein'?'Reach '+c.goal+' g of protein on 5 days':'Reach '+c.goal+' ml of water on 5 days';
type Props={item?:Order;onOpen:(item?:Order)=>void;start:string;count:number;busy:boolean};
export function WeeklyCoach({item,onOpen,start,count,busy}:Props){
  const theme=useAppTheme(),{retryWallet}=useTokens();
  const [list,setList]=useState<Order[]>([]);
  const [coach,setCoach]=useState(item?.result.coach);
  const [error,fail]=useState(false),[working,wait]=useState(true);
  const [expanded,expand]=useState(false);
  const lock=useRef(false);
  const [revision,reload]=useState(0);
  useFocusEffect(useCallback(()=>{
    let live=true;
    wait(true);fail(false);
    (async()=>{
      const all=await reports();
      const current=all.find(o=>o.request_id===item?.request_id)??item;
      const result=current?.result.coach?.run?await updateQuest(current,'read'):current?.result.coach;
      if(live){setList(all);setCoach(result);}
    })().catch(()=>{if(live)fail(true);}).finally(()=>{if(live)wait(false);});
    return ()=>{live=false;};
  },[item,revision]));
  async function act(action:'start'|'claim'){
    if(!item||lock.current)return;
    lock.current=true;wait(true);fail(false);
    try{
      const result=await updateQuest({...item,result:{...item.result,coach}},action);
      setCoach(result);
      if(action==='claim')retryWallet();
    }catch{fail(true);}
    finally{lock.current=false;wait(false);}
  }
  const ink={color:theme.text},muted={color:theme.mutedText},purple={color:theme.isDark?'#D2B6FF':'#6434AA'};
  const active=list.find(o=>o.result.coach?.run&&shift(o.result.coach.run.start,6)>=getDateKey());
  const stats=item?.result.stats;
  const n=stats?.count??count;
  const run=coach?.run;
  const target=coach?needed(coach.kind):7;
  const ready=!!run&&run.progress>=target;
  const expired=!!run&&shift(run.start,6)<getDateKey();
  const heading=(icon:React.ComponentProps<typeof Ionicons>['name'],color:string,title:string)=>
    <View style={s.row}><Ionicons name={icon} color={color} size={22}/><Text style={[s.heading,ink]}>{title}</Text></View>;
  const link=(title:string,press:()=>void)=><Pressable disabled={busy} accessibilityRole="button" onPress={press} style={s.link}>
    <Text style={[s.bold,{color:theme.primary}]}>{title}</Text><Ionicons name="arrow-forward" color={theme.primary} size={17}/>
  </Pressable>;
  const previous=coach?.previous;
  return <View style={{gap:17}}>
    <View style={s.hero}>
      <View style={StyleSheet.absoluteFill}><GameScene world="keep"/></View>
      <Image accessible={false} source={require('../../assets/brand/mark.png')} style={s.knight}/>
      <Text style={[s.bold,{color:'#FFE28B'}]}>{range(stats?.start??start)}</Text>
      <Text style={s.title}>{!item?'Your check-in':n<3?'Getting started':'Your week in review'}</Text>
      <Text style={[s.bold,{color:'white'}]}>{n} {n===1?'day':'days'} logged</Text>
    </View>
    {error&&link('Sync failed · Retry',()=>reload(v=>v+1))}
    {!item?<View style={{gap:12}}>
      {active&&link('Open this week’s quest',()=>onOpen(active))}
      {!!list.length&&<>
        <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>expand(!expanded)} style={s.row}>
          <Ionicons name="time-outline" color={purple.color} size={20}/>
          <Text style={[s.bold,purple,{flex:1}]}>Saved reports ({list.length})</Text>
          <Ionicons name={expanded?'chevron-up':'chevron-down'} color={purple.color} size={18}/>
        </Pressable>
        {expanded&&list.map(o=><Pressable key={o.request_id} accessibilityRole="button" onPress={()=>onOpen(o)} style={[s.row,{minHeight:44}]}>
          <Text style={[s.bold,ink,{flex:1}]}>{o.result.stats?range(o.result.stats.start):short(o.created_at.slice(0,10))}</Text>
          <Text style={muted}>{o.result.coach?.run?'Quest':'Report'} ›</Text>
        </Pressable>)}
      </>}
      {heading('sparkles',purple.color,'What to work on next')}
      <Text style={[s.body,ink]}>{!n?'Log a meal to unlock your first check-in.':n<3?'It’s too early to spot a pattern. Get a logging tip and a seven-day quest, or come back after logging more days.':'Get a meal highlight, a practical tip and a quest based on your week.'}</Text>
      {active&&<Text style={[s.body,muted]}>A new report won’t replace your current quest.</Text>}
      <Text style={[s.note,muted]}>AI uses your goals, daily totals, selected food names, exclusions and previous coaching. Reports are saved to your profile.</Text>
    </View>:coach?<>
      <View style={{gap:9}}>
        {heading('checkmark-circle',theme.primary,'What went well')}
        <Text style={[s.body,ink]}>{coach.calories?'You logged within 5% of your calorie goal on '+coach.calories+' of '+n+' logged days.':
          coach.protein?'You reached your protein goal on '+coach.protein+' of '+n+' logged days.':'You recorded meals on '+n+' of 7 days.'}</Text>
        {coach.highlight&&<View style={s.row}>
          <FoodIcon name={coach.highlight.name} size={49}/>
          <View style={{flex:1}}><Text style={[s.heading,{color:theme.primary}]}>{coach.highlight.protein} g of protein</Text>
          <Text style={[s.note,muted]}>{coach.highlight.name} · {short(coach.highlight.date)}</Text></View>
        </View>}
        {previous&&<Text style={[s.note,muted]}>Previous quest · {label[previous.kind]} · {previous.progress}/{needed(previous.kind)} days at check-in</Text>}
      </View>
      <View style={{gap:8,borderTopWidth:1,borderColor:theme.cardBorder,paddingTop:14}}>
        {heading('sparkles',purple.color,'Coach’s take')}
        <Text style={[s.body,ink]}>{n<3?'Too few logged days to spot a pattern. ':''}{item.result.summary}</Text>
      </View>
      <View style={{gap:9}}>
        {heading('flag','#E89819',run?'Your quest':'Your next quest')}
        <Text style={[s.heading,purple]}>{challenge(coach)}</Text>
        <View style={s.row}><StarCoin size={19}/><Text style={[s.bold,ink]}>+{coach.kind==='log'?5:3} tokens</Text>
          <Text style={[s.note,muted,{flexShrink:1}]}>{run?range(run.start):'7 days from today'}</Text></View>
        {coach.kind==='water'&&<Text style={[s.note,muted]}>Your daily water totals sync from this device when you check progress.</Text>}
        {run&&<>
          <View style={s.row}>{Array.from({length:target},(_,i)=><View key={i} style={{height:7,flex:1,borderRadius:5,backgroundColor:i<run.progress?theme.primary:theme.cardBorder}}/>)}</View>
          <Text style={[s.bold,ink]}>{Math.min(target,run.progress)} / {target} days{run.claimed?' · Reward claimed':expired&&!ready?' · Quest ended':''}</Text>
        </>}
        {working?<ActivityIndicator color={purple.color}/>:error?null:!run&&active?link('View current quest',()=>onOpen(active)):
          (!run||ready&&!run.claimed)?<Pressable accessibilityRole="button" style={({pressed})=>[s.button,pressed&&{opacity:0.8}]} onPress={()=>act(run?'claim':'start')}>
            <Text style={[s.bold,{color:'white'}]}>{run?'Claim reward':'Start quest'}</Text>
          </Pressable>:null}
      </View>
    </>:<Text style={[s.body,ink]}>{item.result.summary}</Text>}
    {!!item&&<View>{link('View history',()=>router.push('/history'))}{link('All check-ins',()=>onOpen())}</View>}
  </View>;
}
const s=StyleSheet.create({
  hero:{overflow:'hidden',borderRadius:22,minHeight:136,padding:18,paddingRight:106,justifyContent:'center',gap:5},
  knight:{position:'absolute',right:4,width:104,height:110,resizeMode:'contain'},
  title:{color:'white',fontSize:25,fontWeight:'900',lineHeight:29},
  heading:{fontSize:19,fontWeight:'800',flexShrink:1},body:{fontSize:16,lineHeight:23},note:{fontSize:14,lineHeight:20},
  bold:{fontSize:16,fontWeight:'700'},row:{flexDirection:'row',alignItems:'center',gap:9},
  link:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7},
  button:{minHeight:52,alignItems:'center',justifyContent:'center',borderRadius:16,backgroundColor:'#7043BD',borderBottomWidth:4,borderBottomColor:'#482486'},
});
