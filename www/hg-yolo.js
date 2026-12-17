// YOLO11n sign detector (20 classes, trained by the user) running with onnxruntime-web (wasm, single thread).
(function(root){
let sess=null,names=null,busy=false;
async function load(){
  if(sess) return;
  names=await (await fetch('yolo_labels.json')).json();
  ort.env.wasm.numThreads=1;ort.env.wasm.simd=true;
  const base=new URL('ort/',document.baseURI).href;ort.env.wasm.wasmPaths={mjs:base+'ort-wasm-simd-threaded.js',wasm:base+'ort-wasm-simd-threaded.wasm'};
  sess=await ort.InferenceSession.create('hieroglyphs_best.onnx',{executionProviders:['wasm'],graphOptimizationLevel:'all'});
}
function iou(a,b){const ix=Math.max(0,Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0))*Math.max(0,Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0));
  return ix/Math.max((a.x1-a.x0)*(a.y1-a.y0)+(b.x1-b.x0)*(b.y1-b.y0)-ix,1e-6)}
function nms(bs,t){bs=bs.slice().sort((p,q)=>q.score-p.score);const k=[];for(const b of bs)if(k.every(q=>iou(b,q)<=t))k.push(b);return k}
const tc=typeof document!=='undefined'?document.createElement('canvas'):null;
async function runTile(canvas,x,y,side,conf){
  tc.width=tc.height=640;const c=tc.getContext('2d',{willReadFrequently:true});c.imageSmoothingQuality='high';c.drawImage(canvas,x,y,side,side,0,0,640,640);
  const d=c.getImageData(0,0,640,640).data,N=640*640,inp=new Float32Array(3*N);
  for(let i=0;i<N;i++){inp[i]=d[4*i]/255;inp[N+i]=d[4*i+1]/255;inp[2*N+i]=d[4*i+2]/255}
  const out=await sess.run({images:new ort.Tensor('float32',inp,[1,3,640,640])}),o=out[Object.keys(out)[0]].data,A=8400,K=Object.keys(names).length,res=[],s=side/640;
  for(let a=0;a<A;a++){let best=-1,bs=conf;for(let k=0;k<K;k++){const v=o[(4+k)*A+a];if(v>bs){bs=v;best=k}}
    if(best<0)continue;const cx=o[a],cy=o[A+a],w=o[2*A+a],h=o[3*A+a];
    res.push({x0:x+(cx-w/2)*s,y0:y+(cy-h/2)*s,x1:x+(cx+w/2)*s,y1:y+(cy+h/2)*s,score:bs,code:names[best]})}
  return nms(res,.5);
}
// rows = approx. number of text rows over the image height. A tile should hold ~6 rows.
async function detect(canvas,rows,conf,progress){
  if(busy)return[];busy=true;
  try{await load();const W=canvas.width,H=canvas.height,tile=Math.max(96,Math.min(Math.min(W,H),(H/Math.max(1,rows))*6.1)),step=tile*.75,xs=[],ys=[];
    for(let x=0;x+tile<W+1;x+=step)xs.push(Math.min(x,W-tile));for(let y=0;y+tile<H+1;y+=step)ys.push(Math.min(y,H-tile));
    const X=[...new Set(xs.map(Math.round))],Y=[...new Set(ys.map(Math.round))],all=[];let n=0;
    for(const y of Y)for(const x of X){all.push(...await runTile(canvas,x,y,Math.min(tile,W-x,H-y),conf||.4));if(progress)progress(++n,X.length*Y.length)}
    return nms(all,.45).map(b=>({x:Math.max(0,b.x0),y:Math.max(0,b.y0),w:b.x1-b.x0,h:b.y1-b.y0,score:b.score,code:b.code})).filter(b=>b.w>8&&b.h>8)
  }finally{busy=false}
}
root.HGY={load,detect};
})(this);
