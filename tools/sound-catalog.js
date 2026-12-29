// node tools/sound-catalog.js [release.zip] [version] — standalone listening copy of the exact selected build.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {root,profiles}=require('./mobile');
const archive=path.resolve(process.argv[2]||path.join(root,'dist','teftelya.zip'));
const version=process.argv[3]||'local';
if(!/^[a-zA-Z0-9._-]+$/.test(version))throw Error('Invalid version');
const output=path.join(root,'shots','audio','catalog-'+version);
const extract=key=>execFileSync('unzip',['-p',archive,key],{maxBuffer:12*1024*1024});
const load=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
async function render(){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'teft-sounds-'));
  let browser;
  try {
    const html=extract('index.html').toString();
    const cut=html.lastIndexOf('})();\n</script>');
    if(cut<0||!html.includes('<script src="/sdk.js" async></script>'))throw Error('Unexpected game bundle');
    const pageHtml=html.slice(0,cut).replace('<script src="/sdk.js" async></script>',
      '<script>window.__TEFT_CFG={manualBoot:true}</script>').replace('defer src="assets/music/tavern-samples.js"','src="samples.js"')
      +'\n'+load('audio-scenes.js')+'\n'+load('sound-cues.js')+'\n'+html.slice(cut);
    fs.writeFileSync(path.join(temp,'samples.js'),extract('assets/music/tavern-samples.js'));
    fs.writeFileSync(path.join(temp,'offline.html'),pageHtml);
    fs.mkdirSync(path.join(output,'tracks'),{recursive:true});
    browser=await profiles.android.engine.launch();
    const page=await browser.newPage();
    page.on('pageerror',error=>console.error(error.message.slice(0,180)));
    await page.goto(pathToFileURL(path.join(temp,'offline.html')).href);
    const list=await page.evaluate(()=>window.soundInventory);
    if(!list?.length) throw Error('Empty sound bank');
    const tracks=[];
    for(const [i,item] of list.entries()){
      const {rate,channels,pcm,noiseLayers}=await page.evaluate(n=>window.renderCatalogItem(n),i);
      const data=Buffer.from(pcm,'base64');
      const id=String(i+1).padStart(2,'0'), mp3=item.type==='music'||item.type==='scene';
      const file='tracks/'+id+'-'+item.key+(mp3?'.mp3':'.wav');
      const codec=mp3?['-codec:a','libmp3lame','-q:a','2']:['-codec:a','pcm_s16le'];
      execFileSync('ffmpeg',['-v','error','-y','-f','s16le','-ac',String(channels),'-ar',String(rate),'-i','pipe:0',...codec,path.join(output,file)],{input:data});
      const duration=Number((data.length/2/channels/rate).toFixed(3));
      tracks.push({...item,id,file,duration,noise:noiseLayers>0,noiseLayers});
      if(i<4||i%15===0)console.log(id,item.title,duration,noiseLayers);
    }
    const manifest='window.TRACKS='+JSON.stringify(tracks,null,2)+';\n';
    fs.writeFileSync(path.join(output,'catalog.js'),manifest);
    const csv=['Номер;Название;Раздел;Примечание;Шумовых слоёв;Файл',...tracks.map(t=>
      [t.id,t.title,t.group,t.note,t.noiseLayers,t.file].map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';'))];
    fs.writeFileSync(path.join(output,'catalog.csv'),'\uFEFF'+csv.join('\r\n'));
    console.log(tracks.length,'tracks,',tracks.filter(t=>t.type==='effect'&&t.noise).length,'effects with noise');
    packageCatalog();
  }finally{if(browser)await browser.close();fs.rmSync(temp,{recursive:true,force:true});}
}
function packageCatalog(){
  const data=load('sound-catalog.html').replaceAll('0.0.0.11',version);
  fs.writeFileSync(path.join(output,'index.html'),data);
  const manifest=fs.readFileSync(path.join(output,'catalog.js'),'utf8');
  const tracks=JSON.parse(manifest.slice('window.TRACKS='.length).trim().slice(0,-1));
  // A single portable copy can be opened or transferred without keeping the tracks directory alongside it.
  const portable=tracks.map(t=>{
    const mime=t.file.endsWith('.wav')?'audio/wav':'audio/mpeg';
    const base64=fs.readFileSync(path.join(output,t.file)).toString('base64');
    return {...t,file:'data:'+mime+';base64,'+base64};
  });
  fs.writeFileSync(path.join(output,'player.html'),data.replace('<script src="catalog.js"></script>',
    ()=>'<script>window.TRACKS='+JSON.stringify(portable)+'</script>'));
  const archiveName='teftelya-sounds-'+version+'.zip';
  const zipPath=path.join(output,archiveName);
  if(fs.existsSync(zipPath))fs.unlinkSync(zipPath);
  execFileSync('zip',['-q',archiveName,'index.html','catalog.js','catalog.csv',...tracks.map(t=>t.file)],{cwd:output});
  console.log(output,archiveName);
}
if(process.argv[4]==='--package')packageCatalog();
else render().catch(err=>{console.error(err);process.exitCode=1;});
