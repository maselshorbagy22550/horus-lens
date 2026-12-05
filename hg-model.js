// Tiny CNN inference (3 conv + pool + fc), weights in model.json. Input: 48x48 grayscale.
(function(root){
let MODEL=null;
async function loadModel(){
  if(MODEL) return MODEL;
  const m=await (await fetch('model.json')).json();
  for(const k of ['c1','c2','c3','fc']){m[k].W=Float32Array.from(m[k].W.flat());m[k].b=Float32Array.from(m[k].b)}
  MODEL=m; return m;
}
function conv(x,C,H,W,w,b,F){
  const o=new Float32Array(F*H*W);
  for(let f=0;f<F;f++)for(let y=0;y<H;y++)for(let xx=0;xx<W;xx++){
    let s=b[f];
    for(let c=0;c<C;c++)for(let i=0;i<3;i++){const yy=y+i-1;if(yy<0||yy>=H)continue;
      for(let j=0;j<3;j++){const x2=xx+j-1;if(x2<0||x2>=W)continue;s+=x[(c*H+yy)*W+x2]*w[(c*9+i*3+j)*F+f]}}
    o[(f*H+y)*W+xx]=s>0?s:0;
  }
  return o;
}
function pool(x,C,H,W){
  const h=H>>1,w=W>>1,o=new Float32Array(C*h*w);
  for(let c=0;c<C;c++)for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){
    const b=(c*H+2*y)*W+2*xx;o[(c*h+y)*w+xx]=Math.max(x[b],x[b+1],x[b+W],x[b+W+1]);
  }
  return o;
}
// gray: array/Uint8Array of 48*48 values (0..255). Returns {idx, conf, probs}
function predict(m,gray){
  const n=gray.length;let mean=0;for(let i=0;i<n;i++)mean+=gray[i];mean/=n;
  let v=0;for(let i=0;i<n;i++){const d=gray[i]-mean;v+=d*d}const sd=Math.sqrt(v/n)+1e-6;
  const x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=(gray[i]-mean)/sd;
  let a=pool(conv(x,1,48,48,m.c1.W,m.c1.b,8),8,48,48);
  a=pool(conv(a,8,24,24,m.c2.W,m.c2.b,16),16,24,24);
  a=pool(conv(a,16,12,12,m.c3.W,m.c3.b,32),32,12,12);
  const K=m.classes,z=new Float32Array(K);
  for(let k=0;k<K;k++){let s=m.fc.b[k];for(let i=0;i<a.length;i++)s+=a[i]*m.fc.W[i*K+k];z[k]=s}
  let mx=-1e9;for(const t of z)mx=Math.max(mx,t);let sum=0;const p=Array.from(z,t=>{const e=Math.exp(t-mx);sum+=e;return e});
  let idx=0;for(let k=0;k<K;k++){p[k]/=sum;if(p[k]>p[idx])idx=k}
  return {idx,conf:p[idx],probs:p,logits:Array.from(z)};
}
const api={loadModel,predict,_set:m=>{MODEL=m}};
if(typeof module!=='undefined')module.exports=api;else root.HG=api;
})(this);
