import {fetch as expoFetch} from 'expo/fetch';
import {instagramClip} from '@/src/services/instagramClip';
import {useEffect,useState} from 'react';
import {Image,Platform,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import * as Picker from 'expo-image-picker';
import {File as ExpoFile} from 'expo-file-system';
import {useAppTheme} from '@/src/theme/appTheme';
import {useLanguage} from '@/src/context/LanguageContext';
import {recipeHistory,type Order} from '@/src/services/kitchen';
import {clock,youtubeID,type Clip,type RecipeMode} from '@/src/services/recipeVideo';
import {GameScene} from './GameKit';

type Props={
  instagram?:string;mode:RecipeMode; change:(mode:RecipeMode)=>void;busy:boolean;clip?:Clip;onClip:(v?:Clip)=>void;
  link:string;onLink:(value:string)=>void;onOpen:(item:Order)=>void;
};
const tabs=[['photo','camera','Photo'],['clip','videocam','Video'],['youtube','logo-youtube','YouTube']] as const;
export function VideoRecipeInput({instagram,mode,change,busy,clip,onClip,link,onLink,onOpen}:Props){
  const theme=useAppTheme(),{t}=useLanguage();
  const ink={color:theme.text},muted={color:theme.mutedText},accent=theme.isDark?'#CCB7FF':'#6638AE';
  const [library,setLibrary]=useState<Order[]>([]);
  const [open,expand]=useState(false),[offline,setOffline]=useState(false),[reload,retry]=useState(0);
  const [error,fail]=useState(''),[picking,setPicking]=useState(false);
  const [importing,reading]=useState(false);
  const [unavailable,blocked]=useState(false);
  const disabled=picking||busy;
  useEffect(()=>{
    if(!instagram||mode!=='clip'){reading(false);blocked(false);return;}
    const controller=new AbortController();
    let current=true;
    reading(true);blocked(false);
    const timer=setTimeout(()=>controller.abort(),30000);
    instagramClip(instagram,expoFetch,controller.signal)
      .then(video=>{if(current)onClip(video);})
      .catch(()=>{if(current)blocked(true);})
      .finally(()=>{clearTimeout(timer);if(current)reading(false);});
    return ()=>{current=false;clearTimeout(timer);controller.abort();};
  },[instagram,mode]);
  useEffect(()=>{
    let mounted=true;
    recipeHistory().then(items=>{if(mounted){setLibrary(items);setOffline(false);}}).catch(()=>{if(mounted)setOffline(true);});
    return ()=>{mounted=false;};
  },[reload]);
  async function pick(camera:boolean){
    setPicking(true);fail('');
    try{
      if(camera&&Platform.OS!=='web'&&!(await Picker.requestCameraPermissionsAsync()).granted){
        fail('Allow camera access to record a clip.');return;
      }
      const options:Picker.ImagePickerOptions={mediaTypes:['videos'],videoMaxDuration:300,
        videoQuality:Picker.UIImagePickerControllerQualityType.Medium,videoExportPreset:Picker.VideoExportPreset.MediumQuality,
        cameraType:Picker.CameraType.back};
      const res=await (camera?Picker.launchCameraAsync(options):Picker.launchImageLibraryAsync(options));
      if(res.canceled)return;
      const a=res.assets[0];
      const seconds=(a.duration??0)/(Platform.OS==='web'?1:1000);
      const size=a.file?.size??a.fileSize??(Platform.OS==='web'?0:new ExpoFile(a.uri).size);
      const name=a.fileName||'Cooking clip';
      const mime=a.mimeType?.toLowerCase()||(/\.mov$/i.test(name)?'video/quicktime':'video/mp4');
      if(!['video/quicktime','video/mp4','video/webm','video/mov'].includes(mime)){
        fail('Choose an MP4, MOV or WebM video.');return;
      }
      if(!(seconds>0&&seconds<=300&&size>0&&size<=50000000)){fail(t('video.size'));return;}
      onClip({file:a.file,uri:a.uri,seconds,name,size,mime});
    }catch{fail('Couldn’t open this video. Check permissions or choose another clip.');}
    finally{setPicking(false);}
  }
  const isLink=mode==='youtube';
  return <>
    <View accessibilityRole="radiogroup" style={[s.tabs,{backgroundColor:theme.chipBackground}]}>
      {tabs.map(([key,icon,label])=>{
        const selected=mode===key,color=selected?'white':theme.text;
        return <Pressable key={key} disabled={disabled} accessibilityRole="radio" accessibilityLabel={label} aria-checked={selected}
          onPress={()=>{change(key);expand(false);fail('');}} style={[s.tab,selected&&{backgroundColor:'#7043BD'}]}>
          <Ionicons name={icon} color={color} size={16}/><Text style={{color,fontSize:13,fontWeight:'700'}}>{label}</Text>
        </Pressable>;
      })}
    </View>
    {mode!=='photo'&&<>
      <View style={s.hero}>
        <View style={StyleSheet.absoluteFill}><GameScene world="camp"/></View>
        <Image accessible={false} style={s.knight} source={require('../../assets/brand/mark.png')}/>
        <Text style={{fontWeight:'900',fontSize:21,color:'#FFE595'}}>Cook from a video</Text>
        <Text style={s.light}>{isLink?'Paste a public YouTube link. We’ll scan the first 10 minutes.':'Show one recipe from prep to plate. Include the audio for spoken amounts.'}</Text>
      </View>
      {isLink?<View style={{gap:7}}>
        <Text style={[s.bold,ink]}>YouTube link</Text>
        <TextInput accessibilityLabel="YouTube link" placeholder="https://youtu.be/…" placeholderTextColor={theme.mutedText}
          editable={!busy} value={link} maxLength={1024} keyboardType="url" autoCapitalize="none" autoCorrect={false}
          onChangeText={onLink} style={[s.input,ink,{borderColor:theme.cardBorder,backgroundColor:theme.card}]}/>
        {link.trim()&&!youtubeID(link)?<Text style={{color:theme.danger}}>Paste a YouTube video or Shorts link.</Text>:null}
      </View>:<>
        {instagram&&<View style={s.row}>
          <Ionicons name="logo-instagram" size={24} color={accent}/>
          <Text accessibilityLiveRegion="polite" style={[s.note,ink,{flex:1}]}>{unavailable?
            'Instagram shared a link, but the clip isn’t available here. If you can download it in Instagram, save it and tap Choose video.':
            'Checking for a public Instagram video…'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss Instagram link" style={s.remove} onPress={()=>onClip()}>
            <Ionicons name="close" size={20} color={theme.text}/>
          </Pressable>
        </View>}
        {clip&&<View style={s.row}>
          <Ionicons name="film" color={accent} size={30}/>
          <View style={{flex:1}}><Text numberOfLines={1} style={[s.bold,ink]}>{clip.name}</Text>
            <Text style={muted}>{clock(Math.ceil(clip.seconds))}{clip.size?' · '+(clip.size/1000000).toFixed(1)+' MB':''}</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Remove video" disabled={disabled} onPress={()=>{onClip();fail('');}} style={s.remove}>
            <Ionicons name="close" size={22} color={theme.text}/></Pressable>
        </View>}
        <View style={{gap:9}}>
          {[true,false].map(camera=><Pressable key={String(camera)} disabled={disabled||importing} accessibilityRole="button" onPress={()=>pick(camera)}
            style={({pressed})=>[s.action,{backgroundColor:camera&&!clip?'#7043BD':theme.chipBackground,opacity:pressed||disabled||importing?0.65:1}]}>
            <Ionicons name={camera?'videocam':'folder-open'} size={20} color={camera&&!clip?'white':theme.primary}/>
            <Text style={[s.bold,{color:camera&&!clip?'white':theme.text}]}>{camera?'Record video':'Choose video'}</Text>
          </Pressable>)}
        </View>
        <Text style={[s.note,muted]}>MP4, MOV or WebM · Up to 5 minutes and 50 MB</Text>
      </>}
      {!!error&&<Text accessibilityLiveRegion="polite" style={{color:theme.danger}}>{error}</Text>}
      <Text style={[s.note,muted]}>{busy?'Reading ingredients and matching cooking steps…':
        'Video and audio go to AI when you create the recipe. Only the recipe is saved to your profile.'}</Text>
    </>}
    {offline?<Pressable disabled={disabled} onPress={()=>retry(n=>n+1)}><Text style={{color:accent}}>Retry saved recipes</Text></Pressable>:!!library.length&&
      <Pressable accessibilityRole="button" aria-expanded={open} disabled={disabled} style={s.row} onPress={()=>expand(!open)}>
        <Ionicons name="bookmark" size={18} color={accent}/><Text style={[s.bold,{color:accent,flex:1}]}>Saved recipes ({library.length})</Text>
        <Ionicons name={open?'chevron-up':'chevron-down'} color={accent} size={18}/>
      </Pressable>}
    {open&&library.map(o=><Pressable key={o.request_id} accessibilityRole="button" disabled={disabled} style={s.row} onPress={()=>onOpen(o)}>
      <Ionicons name={o.result.recipe?.source?'videocam':'camera'} size={18} color={theme.primary}/>
      <Text style={[s.bold,ink,{flex:1}]}>{o.result.meals[0]?.name}</Text><Text style={muted}>{o.created_at.slice(0,10)}</Text>
    </Pressable>)}
  </>;
}
const s=StyleSheet.create({
  tabs:{flexDirection:'row',padding:4,borderRadius:16},tab:{flex:1,minHeight:44,borderRadius:13,alignItems:'center',justifyContent:'center',alignContent:'center',flexDirection:'row',gap:4,flexWrap:'wrap'},
  hero:{minHeight:144,overflow:'hidden',borderRadius:21,padding:17,paddingRight:96,gap:7,justifyContent:'center'},
  knight:{position:'absolute',right:5,width:86,height:102,resizeMode:'contain'},
  input:{minHeight:54,paddingHorizontal:14,fontSize:16,borderWidth:1,borderRadius:15},
  row:{flexDirection:'row',alignItems:'center',gap:10,minHeight:44},bold:{fontWeight:'800',fontSize:16},
  action:{minHeight:52,borderRadius:16,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8},
  remove:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  light:{color:'white',fontSize:14,fontWeight:'600',lineHeight:20},note:{fontSize:14,lineHeight:20},
});
