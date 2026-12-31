const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:430,height:932},deviceScaleFactor:2});
await p.goto('https://hisab-smart-tools.lovable.app/tools/monthly-profitability',{waitUntil:'networkidle',timeout:60000});await p.waitForTimeout(1500);
for(const [conf,del,tag] of [[100,60,'before'],[88,91,'after']]){
 const ins=await p.$$('input:not([type=radio])');
 const vals={1:2000,2:4.17,3:conf,4:del,5:900,6:25,7:169,8:60,9:20000};
 for(const [i,v] of Object.entries(vals)){await ins[i].fill('');await ins[i].fill(String(v));}
 await p.locator('input[name=monthly-mode]').first().check();await p.waitForTimeout(300);
 const ins2=await p.$$('input:not([type=radio])');await ins2[10].fill('30000');await p.waitForTimeout(1200);
 await p.screenshot({path:`mp_${tag}.png`,fullPage:true});
 const t=await p.innerText('body');const i=t.indexOf('صافي النتيجة الشهرية');console.log('=====',tag,'\n',t.slice(i,i+2500));
}
await b.close()})();
