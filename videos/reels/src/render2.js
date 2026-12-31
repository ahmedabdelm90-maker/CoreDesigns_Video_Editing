const {chromium}=require('playwright');const {spawn}=require('child_process');const fs=require('fs');
const [n,mode,...ts]=process.argv.slice(2);const N=String(n).padStart(2,'0');
const spec=JSON.parse(fs.readFileSync(`v/spec${N}.json`));
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});
await pg.goto('file://'+process.cwd()+'/engine.html');await pg.evaluate(s=>build(s),spec);await pg.evaluate(()=>document.fonts.ready);
await pg.waitForTimeout(300);
if(mode==='stills'){
  const times=ts.length?ts.map(Number):[...spec.scenes.map(s=>s.t1-0.35),spec.total-0.2];
  for(const t of times){await pg.evaluate(t=>render(t),t);await pg.screenshot({path:`v/st${N}_${t.toFixed(1)}.jpg`,type:'jpeg',quality:70});}
  console.log(times.map(t=>t.toFixed(1)).join(' '));
}else{
  const ff=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-framerate','30','-i','-','-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p',`v/vid${N}.tmp.mp4`],{stdio:['pipe','inherit','inherit']});
  const F=Math.round(spec.total*30);
  for(let i=0;i<F;i++){await pg.evaluate(t=>render(t),i/30);const buf=await pg.screenshot({type:'jpeg',quality:92});if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r));}
  ff.stdin.end();await new Promise(r=>ff.on('close',r));fs.renameSync(`v/vid${N}.tmp.mp4`,`v/vid${N}.mp4`);console.log('done',n);
}
await b.close()})();
