// node render.js <timing.json> <scenes.js> <von> <bis> <out.mp4> | node render.js <timing> <scenes> still <t,t,..> <prefix> [cover]
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
(async () => {
  const [tj, sc, a, b, out, cover] = process.argv.slice(2), T = JSON.parse(fs.readFileSync(tj)), F = path.join(__dirname, '../../fonts');
  const br = await chromium.launch(), p = await br.newPage(); p.on('pageerror', e => { console.error(String(e)); process.exit(1); });
  const face = (n, f) => `@font-face{font-family:${n};src:url(data:font/otf;base64,${fs.readFileSync(path.join(F, f)).toString('base64')})}`;
  await p.setContent(`<style>${face('Black', 'InterDisplay-Black.otf')}${face('Bold', 'InterDisplay-Bold.otf')}</style><canvas id="c" width="1080" height="1920"></canvas>`);
  await p.addScriptTag({ path: path.join(__dirname, sc) }); await p.evaluate(t => init(t), T);
  const grab = async (t, cv, ty, q) => Buffer.from((await p.evaluate(([t, cv, ty, q]) => { frame(t, cv); return document.getElementById('c').toDataURL(ty, q); }, [t, cv, ty, q])).split(',')[1], 'base64');
  if (a === 'still') { for (const t of b.split(',')) fs.writeFileSync(`${out}${cover ? '' : t}.png`, await grab(+t, !!cover, 'image/png')); }
  else { const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '30', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-bf', '0', out], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise(r => ff.on('close', r));
    for (let i = +a; i < +b; i++) { if (!ff.stdin.write(await grab(i / 30, false, 'image/jpeg', .96))) await new Promise(r => ff.stdin.once('drain', r)); } ff.stdin.end(); if (await done) process.exit(1); }
  await br.close();
})();
