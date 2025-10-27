import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

(async ()=>{
  const outDir = path.resolve(process.cwd(),'screenshots');
  if(!fs.existsSync(outDir)) fs.mkdirSync(outDir);
  const pages = ['index.html','createaccount.html','exploreproductpage.html','find-locations.html','contactus.html'];
  const viewports = [
    { name: 'desktop', width: 1366, height: 768 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'mobile', width: 375, height: 667 }
  ];
  const browser = await chromium.launch();
  const context = await browser.newContext();
  for(const p of pages){
    const url = `http://localhost:8000/${p}`;
    for(const vp of viewports){
      const page = await context.newPage();
      await page.setViewportSize({width: vp.width, height: vp.height});
      try{
        await page.goto(url,{waitUntil:'networkidle', timeout: 15000});
        const file = path.join(outDir, `${p.replace('.html','')}-${vp.name}.png`);
        await page.screenshot({path: file, fullPage: true});
        console.log('saved', file);
      }catch(e){
        console.error('failed', url, e.message);
      }finally{
        await page.close();
      }
    }
  }
  await browser.close();
})();
