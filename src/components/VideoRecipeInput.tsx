import {fetch as expoFetch} from 'expo/fetch';
import {instagramURL} from '@/src/services/recipeShare';
import {instagramClip} from '@/src/services/instagramClip';
import {useEffect,useState} from 'react';
import {ActivityIndicator,Image,Platform,Pressable,StyleSheet,Text,TextInput,useWindowDimensions,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import * as Picker from 'expo-image-picker';
import {File as ExpoFile} from 'expo-file-system';
import {useAppTheme} from '@/src/theme/appTheme';
import {useLanguage} from '@/src/context/LanguageContext';
import {recipeHistory,type Order} from '@/src/services/kitchen';
import {clock,youtubeID,type Clip,type RecipeMode} from '@/src/services/recipeVideo';
import {GameScene} from './GameKit';

function clipSize(bytes:number){
  return bytes<100000?Math.ceil(bytes/1000)+' KB':(bytes/1000000).toFixed(1)+' MB';
}

type Props={
  mode:RecipeMode;onReel:(link:string,video:Clip)=>void; change:(mode:RecipeMode)=>void;busy:boolean;clip?:Clip;onClip:(v?:Clip)=>void;
  link:string;onLink:(value:string)=>void;onOpen:(item:Order)=>void;
};
const tabs=[['photo','camera','Photo'],['clip','videocam','Video'],['youtube','logo-youtube','YouTube'],['instagram','logo-instagram','Instagram']] as const;
export function VideoRecipeInput({mode,change,busy,clip,onClip,link,onLink,onReel,onOpen}:Props){
  const theme=useAppTheme(),{t}=useLanguage();
  const ink={color:theme.text},muted={color:theme.mutedText},accent=theme.isDark?'#CCB7FF':'#6638AE';
  const [library,setLibrary]=useState<Order[]>([]);
  const [open,expand]=useState(false),[offline,setOffline]=useState(false),[reload,retry]=useState(0);
  const [error,fail]=useState(''),[picking,setPicking]=useState(false);
  const disabled=picking||busy;
  const {width,fontScale}=useWindowDimensions();
  const wrapTabs=(width-44)/fontScale<268;
  const isInstagram=mode==='instagram';
  const reelURL=isInstagram?instagramURL(link):undefined;
  const [issue,setIssue]=useState('');
  const [attempt,tryAgain]=useState(0);
  useEffect(()=>{
    setIssue('');
    if(!reelURL||clip)return;
    const controller=new AbortController();
    let current=true;
    const timeout=setTimeout(()=>{
      current=false;
      controller.abort();
      setIssue('Instagram took too long to respond. Try again or choose a saved video.');
    },30000);
    // Wait for a paste or edit to settle before fetching the public post.
    const start=setTimeout(()=>{
      instagramClip(reelURL,expoFetch,controller.signal)
        .then(video=>{if(current)onReel(link,video);})
        .catch(reason=>{
          if(!current)return;
          setIssue(['size','duration'].includes(reason?.message)?
            'Choose a video up to 5 minutes and 50 MB.':
            'Instagram didn’t provide a playable video. Try another public Reel or choose a saved copy.');
        })
        .finally(()=>clearTimeout(timeout));
    },500);
    return ()=>{current=false;clearTimeout(start);clearTimeout(timeout);controller.abort();};
  },[reelURL,link,clip,attempt,onReel]);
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
  const isLink=mode==='youtube'||isInstagram;
  const linkLabel=isInstagram?'Instagram link':'YouTube link';
  return <>
    <View accessibilityRole="radiogroup" style={[s.tabs,{backgroundColor:theme.chipBackground}]}>
      {tabs.map(([key,icon,label])=>{
        const selected=mode===key,color=selected?'white':theme.text;
        return <Pressable key={key} disabled={disabled} accessibilityRole="radio" accessibilityLabel={label} aria-checked={selected}
          onPress={()=>{change(key);expand(false);fail('');}} style={({pressed})=>[s.tab,wrapTabs&&{flexBasis:'50%'},selected&&s.selected,pressed&&{opacity:0.8}]}>
          <Ionicons name={icon} color={selected?'white':key==='instagram'?(theme.isDark?'#FF99C7':'#B82970'):key==='youtube'?(theme.isDark?'#FF8989':'#C52929'):theme.primary} size={21}/>
          <Text style={{color,fontSize:width<350?12:13,fontWeight:'700'}}>{label}</Text>
        </Pressable>;
      })}
    </View>
    {mode!=='photo'&&<>
      <View style={s.hero}>
        <View style={[StyleSheet.absoluteFill,width<370&&{right:-32}]}><GameScene world={isInstagram?'keep':'camp'}/></View>
        <Image accessible={false} style={s.knight} source={require('../../assets/brand/mark.png')}/>
        <Text style={{fontWeight:'900',fontSize:width<350?19:21,color:'#FFE595'}}>{isInstagram?'Cook from a Reel':'Cook from a video'}</Text>
        <Text style={s.light}>{isInstagram?'Paste a public Reel or video post. We’ll check the link for free.':
          isLink?'Paste a public YouTube link. We’ll scan the first 10 minutes.':'Show one recipe from prep to plate. Include the audio for spoken amounts.'}</Text>
      </View>
      {isLink?<View style={{gap:7}}>
        <Text style={[s.bold,ink]}>{linkLabel}</Text>
        <View style={[s.field,{borderColor:theme.cardBorder,backgroundColor:theme.card}]}>
          <TextInput key={mode} accessibilityLabel={linkLabel} placeholder={isInstagram?'https://instagram.com/reel/…':'https://youtu.be/…'} placeholderTextColor={theme.mutedText}
            editable={!disabled} value={link} maxLength={2048} keyboardType="url" autoCapitalize="none" autoCorrect={false}
            onChangeText={v=>{fail('');setIssue('');onLink(v);}} style={[s.input,ink]}/>
          {!!link&&<Pressable accessibilityRole="button" accessibilityLabel={'Clear '+linkLabel} disabled={disabled} style={s.remove}
            onPress={()=>{fail('');onLink('');}}>
            <Ionicons name="close-circle" color={theme.mutedText} size={22}/>
          </Pressable>}
        </View>
        {isInstagram?<>
          {!!link.trim()&&!reelURL&&<Text style={{color:theme.danger}}>Paste an Instagram Reel or video post link.</Text>}
          {reelURL&&(clip?<View accessibilityLiveRegion="polite" style={s.row}>
            <Ionicons name="checkmark-circle" size={22} color={theme.primary}/>
            <Text style={[s.bold,{color:theme.primary,flex:1}]}>Video ready · {clock(Math.ceil(clip.seconds))} · {clipSize(clip.size)}</Text>
          </View>:issue?<>
            <Text accessibilityLiveRegion="polite" style={[s.note,ink]}>{issue} No tokens spent.</Text>
            <View style={s.row}>
              <Pressable accessibilityRole="button" disabled={disabled} onPress={()=>tryAgain(n=>n+1)} style={[s.action,{flex:1,backgroundColor:theme.chipBackground}]}>
                <Text style={[s.bold,ink]}>{t('common.retry')}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={disabled} onPress={()=>pick(false)} style={[s.action,{flex:2,backgroundColor:'#7043BD'}]}>
                <Ionicons name="folder-open" size={18} color="white"/><Text style={[s.bold,{color:'white'}]}>Choose video</Text>
              </Pressable>
            </View>
          </>:<View style={s.row}>
            <ActivityIndicator color={accent} size="small"/>
            <Text accessibilityLiveRegion="polite" style={[s.note,ink,{flex:1}]}>Checking Instagram video…</Text>
          </View>)}
          {!clip&&!issue&&<Text style={[s.note,muted]}>Up to 5 minutes and 50 MB</Text>}
        </>:!!link.trim()&&!youtubeID(link)&&<Text style={{color:theme.danger}}>Paste a YouTube video or Shorts link.</Text>}
      </View>:<>
        {clip&&<View style={s.row}>
          <Ionicons name="film" color={accent} size={30}/>
          <View style={{flex:1}}><Text numberOfLines={1} style={[s.bold,ink]}>{clip.name}</Text>
            <Text style={muted}>{clock(Math.ceil(clip.seconds))}{clip.size?' · '+clipSize(clip.size):''}</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Remove video" disabled={disabled} onPress={()=>{onClip();fail('');}} style={s.remove}>
            <Ionicons name="close" size={22} color={theme.text}/></Pressable>
        </View>}
        <View style={{gap:9}}>
          {[true,false].map(camera=><Pressable key={String(camera)} disabled={disabled} accessibilityRole="button" onPress={()=>pick(camera)}
            style={({pressed})=>[s.action,{backgroundColor:camera&&!clip?'#7043BD':theme.chipBackground,opacity:pressed||disabled?0.65:1}]}>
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
  tabs:{flexDirection:'row',flexWrap:'wrap',padding:4,borderRadius:17},
  tab:{flexGrow:1,flexBasis:'25%',minHeight:56,borderRadius:13,alignItems:'center',justifyContent:'center',gap:3,paddingVertical:5},
  selected:{backgroundColor:'#7043BD',borderBottomColor:'#512794',borderBottomWidth:3,paddingTop:8},
  hero:{minHeight:144,overflow:'hidden',borderRadius:21,padding:17,paddingRight:96,gap:7,justifyContent:'center'},
  knight:{position:'absolute',right:5,width:86,height:102,resizeMode:'contain'},
  field:{flexDirection:'row',alignItems:'center',borderWidth:1,borderRadius:15,paddingLeft:14,paddingRight:4},
  input:{minHeight:54,flex:1,minWidth:0,fontSize:16},
  row:{flexDirection:'row',alignItems:'center',gap:10,minHeight:44},bold:{fontWeight:'800',fontSize:16},
  action:{minHeight:52,borderRadius:16,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8},
  remove:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  light:{color:'white',fontSize:14,fontWeight:'600',lineHeight:20},note:{fontSize:14,lineHeight:20},
});
