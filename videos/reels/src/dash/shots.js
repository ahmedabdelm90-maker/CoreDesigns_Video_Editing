const {chromium}=require('playwright');
async function card(p,text,name,up=0){const el=p.getByText(text,{exact:true}).first();
 const h=await el.evaluateHandle((e,up)=>{let n=e;for(let i=0;i<up;i++)n=n.parentElement;return n},up);
 await h.scrollIntoViewIfNeeded();await h.screenshot({path:name});}
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:430,height:932},deviceScaleFactor:2.5});
await p.goto('https://hisab-smart-tools.lovable.app/',{waitUntil:'networkidle',timeout:60000});await p.waitForTimeout(1500);
await p.addStyleTag({content:'a[href*="wa.me"]{display:none!important}'});await p.screenshot({path:'d_home.png',fullPage:true});
await p.goto('https://hisab-smart-tools.lovable.app/tools/monthly-profitability',{waitUntil:'networkidle',timeout:60000});await p.waitForTimeout(1500);
await p.addStyleTag({content:'a[href*="wa.me"]{display:none!important}'});for(const [conf,del,tag] of [[100,60,'before'],[88,91,'after']]){
 const ins=await p.$$('input:not([type=radio])');const vals={1:2000,2:4.17,3:conf,4:del,5:900,6:25,7:169,8:60,9:20000};
 for(const [i,v] of Object.entries(vals)){await ins[i].fill('');await ins[i].fill(String(v));}
 await p.locator('input[name=monthly-mode]').first().check();const ins2=await p.$$('input:not([type=radio])');await ins2[10].fill('30000');await p.waitForTimeout(1200);
 // dump ancestor chain sizes for some labels
 for(const [t,n] of [['صافي النتيجة الشهرية','net'],['مسار الطلبات الشهري — 30 يومًا','funnel'],['الطلبات والإيرادات','inputs']]){
   const el=p.getByText(t,{exact:true}).first();
   const info=await el.evaluate(e=>{let r=[];let n=e;for(let i=0;i<6;i++){const b=n.getBoundingClientRect();r.push(i+':'+Math.round(b.width)+'x'+Math.round(b.height));n=n.parentElement}return r.join(' ')});console.log(tag,n,info);
 }
 await card(p,'صافي النتيجة الشهرية',`d_net_${tag}.png`,1);
 await card(p,'مسار الطلبات الشهري — 30 يومًا',`d_funnel_${tag}.png`,1);
 await card(p,'الطلبات والإيرادات',`d_inputs_${tag}.png`,1);
}
await b.close()})();
