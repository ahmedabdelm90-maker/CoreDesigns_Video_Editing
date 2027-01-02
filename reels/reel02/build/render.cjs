// usage: node render.js <cap 0|1> <startFrame> <endFrame> <out.mp4> [stillsOnly times...]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const [cap, f0, f1, out, ...stills] = process.argv.slice(2);
(async () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8')
    .replace('__CAPS__', fs.readFileSync(path.join(__dirname, 'captions.json'), 'utf8'));
  const tmp = path.join(__dirname, '_page.html'); fs.writeFileSync(tmp, html);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.goto('file://' + tmp + '?cap=' + cap); await p.evaluate(() => window.ready);
  if (stills.length) {
    for (const s of stills) { await p.evaluate(t => render(t), +s); await p.screenshot({ path: `${out}_${s}.jpg`, type: 'jpeg', quality: 85 }); }
    await b.close(); return;
  }
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-i', '-', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-r', '30', out + '.tmp.mp4']);
  for (let f = +f0; f < +f1; f++) {
    await p.evaluate(t => render(t), f / 30);
    const buf = await p.screenshot({ type: 'jpeg', quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', c => { if (c === 0) fs.renameSync(out + '.tmp.mp4', out); r(); }));
  await b.close();
})();
