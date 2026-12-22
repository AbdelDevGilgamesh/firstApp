import { Ionicons } from '@expo/vector-icons';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLanguage } from '@/src/context/LanguageContext';
import { transcribeMealVoiceRecording } from '@/src/services/mealVoiceTranscriptionService';
import { useAppTheme } from '@/src/theme/appTheme';

type Phase = 'idle'|'starting'|'recording'|'stopping'|'transcribing';
type Props = {value:string; onChange:(value:string)=>void; disabled:boolean; onBusy:(value:boolean)=>void};

export function MealDescription({value,onChange,disabled,onBusy}:Props) {
  const theme=useAppTheme();
  const {t,language}=useLanguage();
  const recorder=useAudioRecorder(RecordingPresets.HIGH_QUALITY);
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
      if(!uri || durationMs>30000) throw Error();
      change('transcribing');
      const result=await transcribeMealVoiceRecording({
        uri,durationMs,languageHint:language,mimeType:Platform.OS==='web'?'audio/webm':'audio/m4a',
      });
      if(id!==generation.current) return;
      const next=[value.trim(),result.transcript.trim()].filter(Boolean).join(' ');
      if(next.length>500) setError(t('mealVoice.tooLongMessage'));
      else onChange(next);
    } catch {
      if(!discard && id===generation.current) setError(t('opt.failed'));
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
      started.current=Date.now();
      timer.current=setInterval(()=>{
        const elapsed=Date.now()-started.current;
        setSeconds(Math.floor(elapsed/1000));
        if(elapsed>=29500) void stop(false);
      },250);
    } catch {
      await setAudioModeAsync({allowsRecording:false}).catch(()=>undefined);
      if(id===generation.current){setError(t('opt.failed'));change('idle');}
    }
  }

  return <View style={{gap:7}}>
    <View style={s.line}>
      <Text style={[s.label,{flex:1,color:theme.text}]}>{t('opt.meal')}</Text>
      {recording && <Pressable accessibilityRole="button" onPress={()=>void stop(true)} style={s.control}>
        <Text style={{color:theme.mutedText,fontWeight:'700'}}>{t('common.cancel')}</Text>
      </Pressable>}
      {idle || recording ? <Pressable accessibilityRole="button" disabled={disabled}
        onPress={()=>void (recording?stop(false):start())}
        style={({pressed})=>[s.control,{backgroundColor:recording?theme.danger:theme.purpleSoft,opacity:pressed?0.7:1}]}>
        <Ionicons name={recording?'stop':'mic'} size={18} color={recording?'white':accent}/>
        <Text style={{color:recording?'white':accent,fontWeight:'800'}}>{recording?t('opt.stop')+' · '+seconds+'s':t('opt.voice')}</Text>
      </Pressable> : <View style={s.line}>
        <ActivityIndicator color={accent}/>
        {phase==='transcribing' && <Text style={{color:accent}}>{t('mealVoice.transcribing')}</Text>}
      </View>}
    </View>
    <TextInput accessibilityLabel={t('opt.meal')} multiline maxLength={500} editable={idle&&!disabled}
      value={value} onChangeText={next=>{setError('');onChange(next);}} placeholder={t('opt.example')}
      placeholderTextColor={theme.mutedText} style={[s.input,{backgroundColor:theme.card,color:theme.text,borderColor:theme.cardBorder}]}/>
    <Text accessibilityLiveRegion="polite" style={{fontSize:13,lineHeight:18,color:error?theme.danger:theme.mutedText}}>
      {error || t('opt.notice')}
    </Text>
  </View>;
}

const s=StyleSheet.create({
  line:{flexDirection:'row',alignItems:'center',gap:6,flexWrap:'wrap'},
  label:{fontSize:16,fontWeight:'800'},
  control:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,borderRadius:16,paddingHorizontal:10,minHeight:44},
  input:{borderWidth:1,borderRadius:16,padding:13,minHeight:88,textAlignVertical:'top',fontSize:16,lineHeight:22},
});
