// SDK 54's xcode writer serializes unset file attributes as the literal
// "undefined". Fix just this target during prebuild instead of patching npm.
const {withXcodeProject}=require('expo/config-plugins');
const fs=require('node:fs');
const path=require('node:path');
const plist=require('@expo/plist').default;

module.exports=function withRecipeExtension(config){
  return withXcodeProject(config,mod=>{
    // expo-share-intent strips spaces and punctuation from the display name.
    const plugin=config.plugins?.find(entry=>Array.isArray(entry)&&entry[0]==='expo-share-intent');
    const group=plugin?.[1]?.iosShareExtensionName?.replace(/[^a-zA-Z0-9]/g,'') || 'ShareExtension';
    const project=mod.modResults;
    const refs=project.hash.project.objects.PBXFileReference;
    const files=Object.values(project.hash.project.objects.PBXGroup)
      .find(g=>String(g.name).replace(/"/g,'')===group);
    if(!files)throw Error('Missing recipe share target');
    const types={storyboard:'file.storyboard',js:'sourcecode.javascript',entitlements:'text.plist.entitlements',xcprivacy:'text.xml'};
    for(const child of files.children){
      const ref=refs[child.value];
      const ext=ref.path.replace(/"/g,'').split('.').pop();
      if(types[ext])ref.lastKnownFileType=types[ext];
    }
    for(const ref of Object.values(refs)){
      if(typeof ref!=='object')continue;
      for(const key of ['explicitFileType','fileEncoding','lastKnownFileType']){
        if(ref[key]===undefined||ref[key]==='undefined')delete ref[key];
      }
    }
    // The extension checks canOpenURL before handing off to our app.
    const file=path.join(mod.modRequest.platformProjectRoot,group,'ShareExtension-Info.plist');
    const info=plist.parse(fs.readFileSync(file,'utf8'));
    info.LSApplicationQueriesSchemes=[mod.scheme];
    fs.writeFileSync(file,plist.build(info));
    return mod;
  });
};
