// what gives memory back at once: twelve reads or canvases of 3240 x 5760 in a worker, with no app. node bare.mjs [case,case]
import { browser } from '../../../../tests/front/app.mjs'; import { readFileSync, readdirSync } from 'node:fs'; import { createServer } from 'node:http';
const b = await browser(); const srv = createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<title>x</title>'); }); await new Promise(o => srv.listen(0, '127.0.0.1', o));
const kids = root => { const up = {}; for (const pid of readdirSync('/proc').filter(x => /^\d+$/.test(x))) try { up[pid] = +/PPid:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))[1]; } catch { } const out = [root]; for (let k = 0; k < out.length; k++) for (const q in up) if (up[q] === +out[k]) out.push(+q); return out; };
const one = () => { let m = 0; for (const q of kids(process.pid)) try { if (readFileSync(`/proc/${q}/cmdline`, 'utf8').includes('--type=renderer')) m += +/Rss:\s+(\d+)/.exec(readFileSync(`/proc/${q}/smaps_rollup`, 'utf8'))[1] / 1024; } catch { } return Math.round(m); };
const cases = {
  each: `for (let i=0;i<12;i++) { const d = x.getImageData(0,0,W,H).data; s += d[5]; const {port1,port2}=new MessageChannel(); port2.close(); port1.postMessage(0,[d.buffer]); port1.close(); }`,
  eachBand: `for (let i=0;i<12;i++) for (let y=0;y<H;y+=256) { const d = x.getImageData(0,y,W,256).data; s += d[5]; const {port1,port2}=new MessageChannel(); port2.close(); port1.postMessage(0,[d.buffer]); port1.close(); }`,
  portLater: `const mc=new MessageChannel(); mc.port2.close(); for (let i=0;i<12;i++) { const d = x.getImageData(0,0,W,H).data; s += d[5]; mc.port1.postMessage(0,[d.buffer]); await new Promise(r=>setTimeout(r,30)); }`,
  port: `const mc=new MessageChannel(); mc.port2.close(); for (let i=0;i<12;i++) { const d = x.getImageData(0,0,W,H).data; s += d[5]; mc.port1.postMessage(0,[d.buffer]); }`,
  portOpen: `const mc=new MessageChannel(); mc.port2.onmessage=()=>{}; for (let i=0;i<12;i++) { const d = x.getImageData(0,0,W,H).data; s += d[5]; mc.port1.postMessage(0,[d.buffer]); await new Promise(r=>setTimeout(r,0)); }`,
  portGone: `for (let i=0;i<12;i++) { const d = x.getImageData(0,0,W,H).data; s += d[5]; const mc=new MessageChannel(); mc.port1.close(); mc.port1.postMessage(0,[d.buffer]); }`,
  bands: `for (let i=0;i<12;i++) for (let y=0;y<H;y+=256) { const d = x.getImageData(0,y,W,256).data; s += d[5]; }`,
  bandsT: `for (let i=0;i<12;i++) for (let y=0;y<H;y+=256) { const d = x.getImageData(0,y,W,256).data; s += d[5]; d.buffer.transfer(0); }`,
  bandsPut: `for (let i=0;i<12;i++) for (let y=0;y<H;y+=256) { const d = x.getImageData(0,y,W,256); x.putImageData(d,0,y); }`,
  float: `for (let i=0;i<12;i++) { const d = new Uint8ClampedArray(W*H*4); d.fill(3); s += d[5]; }`,
  floatT: `for (let i=0;i<12;i++) { const d = new Uint8ClampedArray(W*H*4); d.fill(3); s += d[5]; d.buffer.transfer(0); }`,
  read: `for (let i=0;i<12;i++) { const d = x.getImageData(0,0,W,H).data; s += d[5]; }`,
  readT: `for (let i=0;i<12;i++) { const d = x.getImageData(0,0,W,H).data; s += d[5]; d.buffer.transfer(0); }`,
  canvas: `for (let i=0;i<12;i++) { const c2 = new OffscreenCanvas(W,H), y = c2.getContext('2d',{willReadFrequently:true}); y.fillRect(0,0,W,H); s += y.getImageData(0,0,1,1).data[3]; }`,
  canvasF: `for (let i=0;i<12;i++) { const c2 = new OffscreenCanvas(W,H), y = c2.getContext('2d',{willReadFrequently:true}); y.fillRect(0,0,W,H); s += y.getImageData(0,0,1,1).data[3]; c2.width = 0; c2.height = 0; }`,
  canvasF1: `for (let i=0;i<12;i++) { const c2 = new OffscreenCanvas(W,H), y = c2.getContext('2d',{willReadFrequently:true}); y.fillRect(0,0,W,H); s += y.getImageData(0,0,1,1).data[3]; c2.width = 1; c2.height = 1; }`,
  put: `for (let i=0;i<12;i++) { const d = x.getImageData(0,0,W,H); x.putImageData(d,0,0); d.data.buffer.transfer(0); }`,
  draw: `for (let i=0;i<12;i++) { x.drawImage(c,0,0); s += x.getImageData(0,0,1,1).data[0]; }`,
  blob: `await c.convertToBlob({type:'image/jpeg',quality:.92});`,
};
for (const k of process.argv[2] ? process.argv[2].split(',') : Object.keys(cases)) {
  const p = await b.newPage(); await p.goto(`http://127.0.0.1:${srv.address().port}/`); await new Promise(r => setTimeout(r, 400)); const base = one(); let peak = 0; const t = setInterval(() => { peak = Math.max(peak, one()); }, 15);
  const ms = await p.evaluate(src => new Promise(ok => { const w = new Worker(URL.createObjectURL(new Blob([`(async()=>{ const W=3240,H=5760; let s=0; const c=new OffscreenCanvas(W,H), x=c.getContext('2d',{willReadFrequently:true}); x.fillRect(0,0,W,H); s+=x.getImageData(0,0,1,1).data[0]; const t0=performance.now(); ${src}; postMessage(performance.now()-t0+(s>1e9?1:0)); })()`]))); w.onmessage = e => { window.w = w; ok(Math.round(e.data)); }; }), cases[k]);
  const after = one(); clearInterval(t); console.log(k, 'rest', base, 'peak +' + (peak - base), 'after +' + (after - base), ms + ' ms'); await p.close();
}
await b.close(); srv.close();
