(function (root) {
  'use strict';
  const C = 299792458, Z0 = 376.7303135;
  const mul = (a,b) => ({re:a.re*b.re-a.im*b.im, im:a.re*b.im+a.im*b.re});
  const div = (a,b) => { const s=Math.max(Math.abs(b.re),Math.abs(b.im)); if(!s)return {re:NaN,im:NaN};const r=b.re/s,i=b.im/s,d=r*r+i*i;return {re:((a.re/s)*r+(a.im/s)*i)/d,im:((a.im/s)*r-(a.re/s)*i)/d}; };
  const sqrt = a => {const r=Math.hypot(a.re,a.im);return {re:Math.sqrt(Math.max(0,(r+a.re)/2)), im:(a.im<0?-1:1)*Math.sqrt(Math.max(0,(r-a.re)/2))};};
  const abs = a => Math.hypot(a.re,a.im);
  function lightSpeed(profile='approx') {
    if(profile==='approx')return 3e8;
    if(profile==='standard')return C;
    throw new Error('未知的光速选项。');
  }
  // Export metadata only. The solver uses SI frequency/thickness and k0=omega/c.
  const rlPhaseCoefficient = profile => 2*Math.PI*1e6/lightSpeed(profile);
  function tanh(a) {
    if(Math.abs(a.re)>350)return {re:Math.sign(a.re),im:0};
    if(Math.abs(a.re)<.5){const sh=Math.sinh(a.re),co=Math.cos(a.im),d=sh*sh+co*co;return {re:sh*Math.cosh(a.re)/d,im:Math.sin(a.im)*co/d};}
    const q=Math.exp(-2*Math.abs(a.re)),d=1+q*q+2*q*Math.cos(2*a.im);
    return {re:Math.sign(a.re)*(1-q*q)/d,im:2*q*Math.sin(2*a.im)/d};
  }
  const safeDivide = (a,b) => b===0?NaN:a/b;
  function material(row, profile='approx', sign='loss') {
    const [f,er,rawEi,mr,rawMi]=row, ei=sign==='signed'?-rawEi:rawEi, mi=sign==='signed'?-rawMi:rawMi;
    const eps={re:er,im:-ei},mu={re:mr,im:-mi};
    let n=sqrt(mul(eps,mu));
    // Use the passive propagation branch, including negative-index passive media.
    if(ei>=0&&mi>=0&&(n.im>0||(n.im===0&&er<0&&mr<0)))n={re:-n.re,im:-n.im};
    const eta=div(mu,n);
    const c=lightSpeed(profile), te=safeDivide(ei,er),tm=safeDivide(mi,mr);
    return {f,er,ei,mr,mi,c,n,eta,etaRe:eta.re,etaIm:eta.im,nRe:n.re,nIm:n.im,nAbs:abs(n),te,tm,c0:safeDivide(mi,mr*mr*f),alpha:-2*Math.PI*f*1e9/c*n.im,etaAbs:Z0*abs(eta),etaNorm:abs(eta),lambda:c/(f*1e9),quarter:c/(4*f*1e9),tmMM:c/(4*f*1e9*abs(n))*1000};
  }
  function gamma(z) {return div({re:z.re-1,im:z.im},{re:z.re+1,im:z.im});}
  function atThickness(m,d,profile='approx') {
    // Normal incidence uses the same PEC-backed transmission-line solver.
    return atIncidence(m,d,0,'TE',profile);
  }
  function atIncidence(m,d,angle=0,polarization='TE',profile='approx') {
    const c=lightSpeed(profile);
    return {...oblique(m,d,angle,polarization,c),phaseCoefficient:rlPhaseCoefficient(profile),profile,model:'standard-transmission-line'};
  }
  // Free space -> isotropic homogeneous slab -> PEC, exp(+j*omega*t).
  // z is normalized to the incident TE/TM tangential wave impedance.
  function oblique(m,d,angle=0,polarization='TE',c=C) {
    if(!Number.isFinite(angle)||angle<0||angle>89.9)throw new Error('入射角须在 0–89.9°，相对于表面法线。');
    if(!['TE','TM'].includes(polarization))throw new Error('偏振须为 TE 或 TM。');
    if(!Number.isFinite(d)||d<0||!Number.isFinite(c)||c<=0)throw new Error('厚度与光速无效。');
    const theta=angle*Math.PI/180,cos=Math.cos(theta),eps={re:m.er,im:-m.ei},mu={re:m.mr,im:-m.mi};
    const product=mul(eps,mu),q=sqrt({re:product.re-Math.sin(theta)**2,im:product.im});
    // The complete backed-slab formula is invariant under q -> -q.
    const frequencyHz=m.f*1e9,thicknessM=d*1e-3;
    const k0=2*Math.PI*frequencyHz/c,phase=k0*thicknessM;
    const a={re:-q.im*phase,im:q.re*phase};
    let tOverQ;
    // tanh(j*phase*q)/q -> j*phase at q=0 (TE cutoff limit).
    if(abs(q)*Math.abs(phase)<1e-5){
      const a2=mul(a,a),a4=mul(a2,a2),factor={re:1-a2.re/3+2*a4.re/15,im:-a2.im/3+2*a4.im/15};
      tOverQ=mul({re:0,im:phase},factor);
    }else tOverQ=div(tanh(a),q);
    const z=polarization==='TE'||angle===0?mul({re:mu.re*cos,im:mu.im*cos},tOverQ):mul(div(mul(q,q),{re:eps.re*cos,im:eps.im*cos}),tOverQ);
    const g=gamma(z),gammaAbs=abs(g),reflectance=gammaAbs**2;
    return {z,g,q,zAbs:abs(z),gammaAbs,rl:20*Math.log10(Math.max(gammaAbs,1e-15)),reflectance,absorptance:1-reflectance,angle,polarization,c};
  }
  function bands(f,rl,threshold) {
    const intervals=[];let start=null;
    for(let i=0;i<f.length;i++) {
      const inside=Number.isFinite(rl[i])&&rl[i]<=threshold;
      if(inside&&start===null)start=i===0||!Number.isFinite(rl[i-1])?f[i]:f[i-1]+(threshold-rl[i-1])*(f[i]-f[i-1])/(rl[i]-rl[i-1]);
      if(start!==null&&(!inside||i===f.length-1)) {
        const end=inside?f[i]:(!Number.isFinite(rl[i])?f[i-1]:f[i-1]+(threshold-rl[i-1])*(f[i]-f[i-1])/(rl[i]-rl[i-1]));
        intervals.push({start,end,width:Math.max(0,end-start)});start=null;
      }
    }
    return intervals;
  }
  function summarize(materials,values,threshold) {
    let index=-1;values.forEach((v,i)=>{if(Number.isFinite(v.rl)&&(index<0||v.rl<values[index].rl))index=i;});
    const intervals=bands(materials.map(m=>m.f),values.map(v=>v.rl),threshold);
    const best=intervals.reduce((a,b)=>b.width>a.width?b:a,{start:NaN,end:NaN,width:0});
    return {index,min:index<0?NaN:values[index].rl,frequency:index<0?NaN:materials[index].f,intervals,band:best,eab:best.width};
  }
  const api={C,Z0,mul,div,sqrt,abs,tanh,lightSpeed,rlPhaseCoefficient,material,atThickness,oblique,atIncidence,bands,summarize,gamma};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EM=api;
})(typeof window!=='undefined'?window:globalThis);
