import { useMealRecorder } from './useMealRecorder';
import { barHeight,hasVoiceActivity } from './mealLevels';
import { GameBadge } from './GameKit';
import { Ionicons } from '@expo/vector-icons';
import { AudioModule, setAudioModeAsync } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLanguage } from '@/src/context/LanguageContext';
import { transcribeMealVoiceRecording, MealVoiceTranscriptionError } from '@/src/services/mealVoiceTranscriptionService';
import { useAppTheme } from '@/src/theme/appTheme';

type Phase = 'idle'|'starting'|'recording'|'stopping'|'transcribing';
type Props = {daily?:boolean; value:string; onChange:(value:string)=>void; disabled:boolean; onBusy:(value:boolean)=>void};

export function MealDescription({daily,value,onChange,disabled,onBusy}:Props) {
  const theme=useAppTheme();
  const {t,language}=useLanguage();
  const recorder=useMealRecorder();
  const levels=useRef<number[]>([]);
  const [bars,setBars]=useState<number[]>([]);
  const [phase,setPhase]=useState<Phase>('idle');
  const [seconds,setSeconds]=useState(0);
  const [error,setError]=useState('');
  const active=useRef<Phase>('idle');
  const generation=useRef(0);
  const timer=useRef<ReturnType<typeof setInterval>|undefined>(undefined);
  const started=useRef(0);
  const live=useRef(true);
  const backgrounded=()=>AppState.currentState==='background';
  const recording=phase==='recording';
  const idle=phase==='idle';
  const accent=theme.isDark?'#CCB7FF':'#6035AD';

  function change(next:Phase) {
    active.current=next;
    if(live.current){ setPhase(next); onBusy(next!=='idle'); }
  }
  function release(uri?:string|null) {
    if(Platform.OS==='web' && uri?.startsWith('blob:')) URL.revokeObjectURL(uri);
  }
  async function stop(discard:boolean) {
    if(active.current!=='recording') return;
    clearInterval(timer.current);
    const id=generation.current;
    const durationMs=Date.now()-started.current;
    change('stopping');
    let uri:string|null=null;
    try {
      try { await recorder.stop(); uri=recorder.uri; }
      finally { await setAudioModeAsync({allowsRecording:false}).catch(()=>undefined); }
      if(discard || id!==generation.current) return;
      if(!uri || !hasVoiceActivity(levels.current)){
        setError(t('opt.quiet'));
        return;
      }
      if(durationMs>30000) throw Error();
      change('transcribing');
      const result=await transcribeMealVoiceRecording({
        uri,durationMs,languageHint:language,mimeType:Platform.OS==='web'?undefined:'audio/m4a',
      });
      if(id!==generation.current) return;
      if(result.confidence!=='medium' && result.confidence!=='high'){
        setError(t('opt.quiet'));
        return;
      }
      const next=[value.trim(),result.transcript.trim()].filter(Boolean).join(' ');
      if(next.length>500) setError(t('mealVoice.tooLongMessage'));
      else onChange(next);
    } catch (error) {
      if(!discard && id===generation.current) setError(t(error instanceof MealVoiceTranscriptionError &&
        error.code==='MISSING_AUDIO'?'opt.quiet':'opt.failed'));
    } finally {
      release(uri);
      if(id===generation.current) change('idle');
    }
  }
  useEffect(()=>{
    live.current=true;
    const sub=AppState.addEventListener('change',state=>{
      if(state==='background' && active.current==='recording') void stop(true);
    });
    return ()=>{
      live.current=false;
      sub.remove();
      clearInterval(timer.current);
      generation.current++;
      if(active.current==='recording') void stop(true);
    };
  },[recorder]);

  async function start() {
    if(disabled || active.current!=='idle')return;
    const id=++generation.current;
    Keyboard.dismiss();
    change('starting'); setError(''); setSeconds(0);
    try {
      const permission=await AudioModule.requestRecordingPermissionsAsync();
      if(id!==generation.current)return;
      if(!permission.granted){setError(t('opt.permission'));change('idle');return;}
      await setAudioModeAsync({allowsRecording:true,playsInSilentMode:true});
      if(id!==generation.current || backgrounded()){
        await setAudioModeAsync({allowsRecording:false}).catch(()=>undefined);
        if(id===generation.current) change('idle');
        return;
      }
      await recorder.prepareToRecordAsync();
      if(id!==generation.current){
        await recorder.stop().catch(()=>undefined);
        release(recorder.uri);
        await setAudioModeAsync({allowsRecording:false}).catch(()=>undefined);
        return;
      }
      recorder.record();
      change('recording');
      if(backgrounded()){await stop(true);return;}
      levels.current=[];
      setBars([]);
      started.current=Date.now();
      timer.current=setInterval(()=>{
        const elapsed=Date.now()-started.current;
        let db=-160;
        try {
          const reading=recorder.getStatus().metering;
          if(typeof reading==='number' && Number.isFinite(reading)) db=reading;
        } catch { /* A missing sample is silence. */ }
        levels.current.push(db);
        setBars(levels.current.slice(-24));
        setSeconds(Math.floor(elapsed/1000));
        if(elapsed>=29500) void stop(false);
      },60);
    } catch {
      await setAudioModeAsync({allowsRecording:false}).catch(()=>undefined);
      if(id===generation.current){setError(t('opt.failed'));change('idle');}
    }
  }

  return <View style={{gap:9}}>
    <Text style={[s.label,{color:theme.text}]}>{t(daily?'dp.notes':'opt.meal')}</Text>
    <View style={[s.field,{backgroundColor:theme.card,borderColor:recording?accent:theme.cardBorder}]}>
      <TextInput accessibilityLabel={t(daily?'dp.notes':'opt.meal')} multiline maxLength={500} editable={idle&&!disabled}
        value={value} onChangeText={next=>{setError('');onChange(next);}} placeholder={t(daily?'dp.example':'opt.example')}
        placeholderTextColor={theme.mutedText} style={[s.input,daily&&{minHeight:46},{color:theme.text}]}/>
      <View style={s.line}>
        {recording ? <>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.cancel')}
            onPress={()=>void stop(true)} style={[s.control,{backgroundColor:theme.chipBackground}]}>
            <Ionicons name="close" size={22} color={theme.text}/>
          </Pressable>
          <View accessible={false} style={s.wave}>
            {Array.from({length:24},(_,i)=><View key={i} style={{
              flex:1,maxWidth:5,borderRadius:4,backgroundColor:accent,
              height:barHeight(bars[bars.length-24+i]??-160),
            }}/>)}
          </View>
          <Text style={[s.clock,{color:accent}]}>0:{String(seconds).padStart(2,'0')}</Text>
        </> : idle ? <Text style={[s.count,{color:theme.mutedText}]}>{value.length}/500</Text>
          : <View style={s.pending}>
            <ActivityIndicator color={accent}/>
            {phase==='transcribing' && <Text style={{color:accent}}>{t('mealVoice.transcribing')}</Text>}
          </View>}
        {(idle || recording) && <Pressable accessibilityRole="button"
          accessibilityLabel={t(recording?'opt.stop':'opt.voice')} disabled={disabled}
          onPress={()=>void (recording?stop(false):start())}
          style={({pressed})=>[s.control,pressed&&{opacity:0.75,transform:[{scale:0.94}]}]}>
          <GameBadge icon={recording?'stop':'mic'} tone={recording?'rose':'violet'} size={48}/>
        </Pressable>}
      </View>
    </View>
    <Text accessibilityLiveRegion="polite" style={{fontSize:13,lineHeight:18,color:error?theme.danger:theme.mutedText}}>
      {error || t('opt.notice')}
    </Text>
  </View>;
}

const s=StyleSheet.create({
  line:{flexDirection:'row',alignItems:'center',gap:10,minHeight:48},
  label:{fontSize:16,fontWeight:'800'},
  field:{borderRadius:18,borderWidth:1,padding:12,gap:6},
  control:{alignItems:'center',justifyContent:'center',borderRadius:16,minWidth:44,minHeight:44},
  input:{padding:2,minHeight:86,textAlignVertical:'top',fontSize:16,lineHeight:23},
  count:{flex:1,fontSize:13,paddingStart:3,fontVariant:['tabular-nums']},
  wave:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:2,height:36},
  clock:{fontVariant:['tabular-nums'],fontSize:14,fontWeight:'700'},
  pending:{flex:1,flexDirection:'row',alignItems:'center',gap:8},
});
