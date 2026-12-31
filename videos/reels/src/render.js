const {chromium}=require('playwright');const {spawn}=require('child_process');
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});
await pg.goto('file://'+process.cwd()+'/reel01.html');await pg.evaluate(()=>document.fonts.ready);
const ff=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-framerate','30','-i','-','-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','video.tmp.mp4'],{stdio:['pipe','inherit','inherit']});
const N=Math.round(60.2*30);
for(let i=0;i<N;i++){await pg.evaluate(t=>render(t),i/30);const buf=await pg.screenshot({type:'jpeg',quality:92});if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r));}
ff.stdin.end();ff.on('close',c=>{console.log('ffmpeg',c);b.close()});})();
