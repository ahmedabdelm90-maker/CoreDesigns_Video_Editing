const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage();
await p.goto('file://'+__dirname+'/build.html');await p.evaluate(()=>document.fonts.ready);
await p.pdf({path:'portfolio.pdf',format:'A4',printBackground:true});
await p.setViewportSize({width:794,height:1123});await p.screenshot({path:'/tmp/claude-0/s/846346255852/scratchpad/p1.png'});
await b.close()})()
