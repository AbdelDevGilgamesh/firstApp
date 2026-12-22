import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCalories } from '@/src/context/CalorieContext';
import { useLanguage } from '@/src/context/LanguageContext';
import { DEFAULT_FOODS, mealToFoodDefinition, templateToFoodDefinition } from '@/src/foods';
import storage from '@/src/services/accountStorage';
import { loadNutritionProfile } from '@/src/storage';
import { useAppTheme } from '@/src/theme/appTheme';
import type { NutritionProfile } from '@/src/utils/nutritionTargets';
import { GameScene } from './GameKit';

const tastes = ['sweet', 'savory', 'crunchy', 'creamy'] as const;
type Taste = typeof tastes[number];
type Choices = { tastes: Taste[]; likes: string; avoid: string };
export type SnackInput = Choices & { snackKcal?: number };
const storageKey = 'snack-preferences-v1';
const empty: Choices = { tastes: [], likes: '', avoid: '' };

function translation(value: string) {
  return 'nutritionProfile.' + value.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

export function KitchenProgress({consumed,meal=false}:{consumed:number;meal?:boolean}) {
  const {t}=useLanguage();
  const theme=useAppTheme();
  const {dailyGoal}=useCalories();
  const remaining=dailyGoal-consumed;
  const [profile,setProfile]=useState<NutritionProfile|null>(null);
  useEffect(()=>{
    let active=true;
    void loadNutritionProfile().then(saved=>{if(active)setProfile(saved);}).catch(()=>undefined);
    return ()=>{active=false;};
  },[]);
  const label = [profile?.goal, profile?.style].filter(Boolean).map(v => t(translation(v!))).join(' · ');
  return <>
    <View style={s.hero}>
      <GameScene world={meal?"keep":"lake"} />
      <Image source={require('../../assets/brand/mark.png')} accessible={false} style={s.knight} />
      <View style={{width:'70%', gap:4}}>
        <Text style={s.gold}>{t(remaining < 0 ? 'today.overGoal' : 'today.remaining')}</Text>
        <Text style={s.amount}>{Math.abs(remaining)} kcal</Text>
        <View style={s.track}>
          <View style={[s.fill, {width: Math.min(100, 100 * consumed / Math.max(1, dailyGoal)) + '%' as `${number}%`}]} />
        </View>
        <Text style={s.totals}>{t('today.title')} · {consumed} / {dailyGoal} kcal</Text>
      </View>
    </View>
    {!!label && <View style={s.line}>
      <Ionicons name="shield-checkmark" size={18} color={theme.primary}/>
      <Text style={[s.label, {color:theme.primary,flex:1}]}>{label}</Text>
    </View>}
  </>;
}

export function SnackQuest({consumed,onChange,busy}: {
  consumed: number;
  onChange: (input: SnackInput | undefined) => void;
  busy: boolean;
}) {
  const { t } = useLanguage();
  const theme = useAppTheme();
  const { pinnedFoodKeys, mealTemplates, foodTemplates } = useCalories();
  const [choices, setChoices] = useState(empty);
  const [target, setTarget] = useState('');
  const [ready, setReady] = useState(false);
  const ink = { color: theme.text };
  const muted = { color: theme.mutedText };
  const field = [s.field, ink, { backgroundColor: theme.card, borderColor: theme.cardBorder }];
  const favorites = useMemo(() => {
    if (!pinnedFoodKeys.length) return [];
    const keys = new Set(pinnedFoodKeys);
    return [...DEFAULT_FOODS, ...foodTemplates.map(templateToFoodDefinition), ...mealTemplates.map(mealToFoodDefinition)]
      .filter(food => keys.has(food.source + ':' + food.id)).slice(0, 4).map(food => food.name);
  }, [pinnedFoodKeys, foodTemplates, mealTemplates]);

  useEffect(() => {
    let active = true;
    void storage.getItem(storageKey).catch(() => null).then((raw) => {
      if (!active) return;
      let initial = empty;
      try {
        const data = raw && JSON.parse(raw);
        if (Array.isArray(data?.tastes) && typeof data.likes === 'string' && typeof data.avoid === 'string') {
          initial = { tastes: data.tastes.filter((x:Taste) => tastes.includes(x)), likes: data.likes, avoid: data.avoid };
        }
      } catch { /* Ignore invalid device cache. */ }
      setChoices(initial);
      onChange(initial);
      setReady(true);
    });
    return () => { active = false; };
  }, [onChange]);

  function update(next: Choices, kcal = target) {
    setChoices(next);
    setTarget(kcal);
    onChange(kcal && !Number(kcal) ? undefined : { ...next, snackKcal: kcal ? Number(kcal) : undefined });
  }

  const editable = ready && !busy;
  return <>
    <KitchenProgress consumed={consumed}/>
    <View style={s.group}>
      <Text style={[s.label, ink]}>{t('sn.taste')}</Text>
      <View style={s.line}>
        {tastes.map(taste => {
          const selected = choices.tastes.includes(taste);
          return <Pressable key={taste} accessibilityRole="checkbox" accessibilityState={{checked:selected}}
            disabled={!editable} onPress={() => update({...choices,tastes:selected
              ? choices.tastes.filter(x=>x!==taste) : [...choices.tastes,taste]})}
            style={[s.chip,{backgroundColor:selected?'#6840BC':theme.chipBackground}]}>
            {selected && <Ionicons name="checkmark" size={14} color="white"/>}
            <Text style={[s.chipLabel,selected?{color:'white'}:ink]}>{t('sn.'+taste)}</Text>
          </Pressable>;
        })}
      </View>
    </View>
    <View style={s.group}>
      <Text style={[s.label, ink]}>{t('sn.likes')}</Text>
      <TextInput style={field} value={choices.likes} editable={editable} maxLength={180}
        accessibilityLabel={t('sn.likes')} placeholder={t('sn.example')} placeholderTextColor={theme.mutedText}
        onChangeText={likes=>update({...choices,likes})}/>
      {!!choices.likes.trim() && <Text style={[s.note,muted]}>{t('sn.includes')}</Text>}
      {!!favorites.length && <View style={s.line}>
        {favorites.map((name,i)=><Pressable key={i} disabled={!editable} onPress={()=>{
          if(!choices.likes.split(',').map(v=>v.trim()).includes(name))
            update({...choices,likes:[choices.likes,name].filter(Boolean).join(', ').slice(0,180)});
        }} style={{paddingVertical:6}}>
          <Text style={[s.chipLabel, {color:theme.primary}]}>★ {name} ＋</Text>
        </Pressable>)}
      </View>}
    </View>
    <View style={s.group}>
      <Text style={[s.label,ink]}>{t('sn.avoid')}</Text>
      <TextInput style={field} value={choices.avoid} editable={editable} maxLength={180}
        accessibilityLabel={t('sn.avoid')} placeholder={t('sn.avoidExample')} placeholderTextColor={theme.mutedText}
        onChangeText={avoid=>update({...choices,avoid})}/>
    </View>
    <View style={[s.line, {justifyContent:'space-between'}]}>
      <Text style={[s.label,ink,{flex:1}]}>{t('sn.target')}</Text>
      <TextInput style={[...field,{width:100,textAlign:'center'}]} editable={editable} keyboardType="number-pad"
        value={target} maxLength={4} accessibilityLabel={t('sn.target')} placeholder={t('sn.auto')}
        placeholderTextColor={theme.mutedText} onChangeText={v=>update(choices,v.replace(/[^0-9]/g,''))}/>
      <Text style={muted}>kcal</Text>
    </View>
    <Text style={[s.note,muted]}>{t('sn.privacy')}</Text>
  </>;
}

export function rememberSnack({tastes, likes, avoid}: SnackInput) {
  return storage.setItem(storageKey, JSON.stringify({tastes, likes, avoid})).catch(()=>undefined);
}

const s=StyleSheet.create({
  hero:{borderRadius:20,overflow:'hidden',padding:16,minHeight:128,justifyContent:'center'},
  knight:{position:'absolute',width:88,height:88,right:8,top:18,resizeMode:'contain'},
  gold:{color:'#FFE297',fontWeight:'800',fontSize:14},
  amount:{fontSize:26,fontWeight:'900',color:'white'},
  totals:{fontSize:13,color:'white',fontWeight:'700'},
  track:{height:7,borderRadius:6,overflow:'hidden',backgroundColor:'#447A95',marginVertical:4},
  fill:{height:7,backgroundColor:'#FFDA66',borderRadius:6},
  group:{gap:7},
  label:{fontWeight:'800',fontSize:15},
  line:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:7},
  chip:{borderRadius:14,paddingHorizontal:10,minHeight:40,justifyContent:'center',alignItems:'center',flexDirection:'row',gap:3},
  chipLabel:{fontSize:13,fontWeight:'700'},
  field:{borderWidth:1,borderRadius:14,minHeight:46,paddingHorizontal:12,fontSize:15},
  note:{fontSize:13,lineHeight:18},
});
