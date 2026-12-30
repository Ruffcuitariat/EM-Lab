/* Passive Debye, Cole-Cole and Lorentz polarization with constant conductivity. */
(function(root,factory){
  const api=factory(typeof module==='object'?require('./vendor/fmin.js'):root.fmin);
  if(typeof module==='object')module.exports=api;else root.Dielectric=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(optimizer){
  'use strict';
  const EPS0=8.8541878128e-12;
  const HEADERS=['Frequency_GHz_X','Polarization_loss_Y','Conduction_loss_Z','Epsilon_real_measured','Epsilon_loss_measured','Epsilon_real_model','Epsilon_loss_model','Residual_real_measured_minus_model','Residual_loss_measured_minus_model','Conduction_fraction','Polarization_fraction','Sigma_S_per_m','Frequency_Hz','Debye_polarization_loss','Lorentz_polarization_loss','Cole_Cole_polarization_loss'];
  function validate(data){
    if(data.length<2||data.some(m=>![m.f,m.er,m.ei].every(Number.isFinite)||m.f<=0))throw new Error('需要至少两个有效的正频率复介电常数数据点。');
    if(data.some((m,i)=>i&&m.f<=data[i-1].f))throw new Error('频率必须按升序排列且不重复。');
  }
  function coleBasis(x,alpha){
    const beta=1-alpha,q=x**beta,theta=beta*Math.PI/2,a=1+q*Math.cos(theta),b=q*Math.sin(theta),den=a*a+b*b;
    return {re:a/den,loss:b/den};
  }
  function predict(f,params){
    const w=2*Math.PI*f*1e9;
    let er=params.epsilonInfinity,pol=0,debyePolarization=0,coleColePolarization=0;
    for(const r of params.relaxations){
      const x=w*r.tauSeconds;
      if(r.alpha!==undefined){const p=coleBasis(x,r.alpha);er+=r.deltaEpsilon*p.re;coleColePolarization+=r.deltaEpsilon*p.loss;}
      else{er+=r.deltaEpsilon/(1+x*x);debyePolarization+=r.deltaEpsilon*x/(1+x*x);}
    }
    pol=debyePolarization+coleColePolarization;let lorentzPolarization=0;
    for(const r of params.resonances||[]){const x=f/r.resonanceGHz,a=1-x*x,b=r.dampingRatio*x,den=a*a+b*b;er+=r.deltaEpsilon*a/den;lorentzPolarization+=r.deltaEpsilon*b/den;}
    pol+=lorentzPolarization;
    const conduction=params.sigma/(w*EPS0);
    return {er,ei:pol+conduction,polarization:pol,conduction,debyePolarization,lorentzPolarization,coleColePolarization};
  }
  function rowsFor(data,params,measured=false){
    return data.map(m=>{
      const p=predict(m.f,params),pol=measured?m.ei-p.conduction:p.polarization,total=pol+p.conduction;
      const physical=pol>=0&&p.conduction>=0&&total>0;
      return {f:m.f,er:m.er,ei:m.ei,erFit:measured?null:p.er,eiFit:measured?null:p.ei,polarization:pol,conduction:p.conduction,debyePolarization:measured?null:p.debyePolarization,lorentzPolarization:measured?null:p.lorentzPolarization,coleColePolarization:measured?null:p.coleColePolarization,
        residualReal:measured?null:m.er-p.er,residualLoss:measured?0:m.ei-p.ei,
        conductionFraction:physical?p.conduction/total:null,polarizationFraction:physical?pol/total:null};
    });
  }
  function summarize(rows){
    let c=0,p=0;
    for(let i=1;i<rows.length;i++){const a=rows[i-1],b=rows[i],df=b.f-a.f;c+=df*(a.conduction+b.conduction)/2;p+=df*(a.polarization+b.polarization)/2;}
    return {conductionFraction:rows.every(r=>r.conductionFraction!==null)&&c+p>0?c/(c+p):null,conductionIntegral:c,polarizationIntegral:p};
  }
  function measured(data,sigma){
    validate(data);
    if(!Number.isFinite(sigma)||sigma<0)throw new Error('实测电导率必须为不小于 0 的数值，单位 S/m。');
    const params={sigma,epsilonInfinity:null,relaxations:[]},rows=rowsFor(data,params,true),warnings=[];
    if(rows.some(r=>r.polarization<0))warnings.push('扣除后出现负极化损耗；请核对电导率、单位和频率依赖性。负值已保留，相关贡献比例不报告。');
    warnings.push('采用频率无关的给定 σ；若 GHz 频段电导率存在色散，直流实测值的扣除仍是近似。');
    return {mode:'measured',params,rows,warnings,summary:summarize(rows),quality:null};
  }
  // At most six linear coefficients allow exact enumeration of nonnegative active sets.
  function solve(matrix,rhs){
    const n=rhs.length,a=matrix.map((r,i)=>[...r,rhs[i]]);
    for(let j=0;j<n;j++){
      let pivot=j;for(let i=j+1;i<n;i++)if(Math.abs(a[i][j])>Math.abs(a[pivot][j]))pivot=i;
      if(Math.abs(a[pivot][j])<1e-12)return null;
      [a[j],a[pivot]]=[a[pivot],a[j]];
      const v=a[j][j];for(let k=j;k<=n;k++)a[j][k]/=v;
      for(let i=0;i<n;i++)if(i!==j){const t=a[i][j];for(let k=j;k<=n;k++)a[i][k]-=t*a[j][k];}
    }
    return a.map(r=>r[n]);
  }
  function nnls(columns,y){
    const count=columns.length,gram=columns.map(a=>columns.map(b=>a.reduce((s,v,i)=>s+v*b[i],0))),rhs=columns.map(a=>a.reduce((s,v,i)=>s+v*y[i],0));
    const norms=gram.map((r,i)=>Math.sqrt(r[i])||1),g=gram.map((r,i)=>r.map((v,j)=>v/(norms[i]*norms[j]))),h=rhs.map((v,i)=>v/norms[i]);
    let best=Array(count).fill(0),gain=0;
    for(let mask=1;mask<(1<<count);mask++){
      const ids=Array.from({length:count},(_,i)=>i).filter(i=>mask&(1<<i));
      const x=solve(ids.map(i=>ids.map(j=>g[i][j])),ids.map(i=>h[i]));
      if(!x||x.some(v=>v<0||!Number.isFinite(v)))continue;
      const improvement=x.reduce((s,v,i)=>s+v*h[ids[i]],0);
      if(improvement>gain){gain=improvement;best=Array(count).fill(0);ids.forEach((id,i)=>best[id]=x[i]/norms[id]);}
    }
    let error=0;for(let i=0;i<y.length;i++){let value=0;for(let j=0;j<count;j++)value+=columns[j][i]*best[j];error+=(value-y[i])**2;}
    return {coefficients:best,error:error/y.length};
  }
  function quality(rows){
    function channel(key,residual){
      const mean=rows.reduce((s,r)=>s+r[key],0)/rows.length,ss=rows.reduce((s,r)=>s+(r[key]-mean)**2,0),sse=rows.reduce((s,r)=>s+r[residual]**2,0);
      return {rmse:Math.sqrt(sse/rows.length),rSquared:ss>1e-20?1-sse/ss:null};
    }
    return {real:channel('er','residualReal'),loss:channel('ei','residualLoss')};
  }
  async function fit(data,options={}){
    validate(data);
    const terms=Number(options.terms||1),resonanceTerms=Number(options.resonances||0),cole=options.model==='cole-cole';
    if(options.model!==undefined&&!['debye','cole-cole'].includes(options.model))throw new Error('未知的弛豫模型。');
    if(cole&&resonanceTerms)throw new Error('当前 Cole–Cole 模式仅包含展宽弛豫与电导项，请单独选择共振模型。');
    if(![1,2,3].includes(terms))throw new Error('弛豫项数须为 1、2 或 3。');
    if(![0,1,2,3].includes(resonanceTerms)||terms+resonanceTerms>4)throw new Error('共振项数须为 0–3，Debye 与共振项合计最多 4 项。');
    if(resonanceTerms&&data.length<Math.max(12,2*(2+2*terms+3*resonanceTerms)))throw new Error('当前共振模型参数较多，需要更多频点或减少模型项数。');
    if(data.length<Math.max(8,3*terms+3))throw new Error(`当前 ${terms} 项拟合至少需要 ${Math.max(8,3*terms+3)} 个频点。`);
    if(cole&&data.length<Math.max(10,2*(2+3*terms)))throw new Error('Cole–Cole 模型参数较多，请增加频点或减少弛豫项数。');
    if(data.some(m=>m.ei<0||(!resonanceTerms&&m.er<0)))throw new Error(resonanceTerms?'被动极化模型要求 ε″ ≥ 0；请先核对虚部约定。':`被动 ${cole?'Cole–Cole':'Debye'} 模型要求 ε′、ε″ ≥ 0；请先核对虚部约定，或使用给定 σ 模式。`);
    const n=Math.min(data.length,320),sample=Array.from({length:n},(_,i)=>data[Math.round(i*(data.length-1)/(n-1))]);
    const fLow=data[0].f,fHigh=data.at(-1).f,ref=Math.sqrt(fLow*fHigh),lo=Math.log10(fLow)-2,hi=Math.log10(fHigh)+2;
    const resonanceLow=Math.log10(fLow/2),resonanceHigh=Math.log10(fHigh*2),dampingLow=Math.log10(.06),dampingHigh=Math.log10(4);
    const rms=key=>Math.sqrt(sample.reduce((s,m)=>s+m[key]*m[key],0)/n),common=Math.max(rms('er'),rms('ei'),1e-12);
    const sr=Math.max(rms('er'),common*1e-6),si=Math.max(rms('ei'),common*1e-6);
    const y=[...sample.map(m=>m.er/sr),...sample.map(m=>m.ei/si)];
    const relaxationCoordinates=terms*(cole?2:1);
    function evaluate(coordinates){
      const logF=coordinates.slice(0,terms);
      if(coordinates.some((v,i)=>{const bounds=i<terms?[lo,hi]:i<relaxationCoordinates?[0,.95]:(i-relaxationCoordinates)%2===0?[resonanceLow,resonanceHigh]:[dampingLow,dampingHigh];return !Number.isFinite(v)||v<bounds[0]||v>bounds[1];}))return {error:1e3};
      const columns=[y.map((_,i)=>i<n?1/sr:0)];
      for(let j=0;j<terms;j++){
        const fr=10**logF[j];
        if(cole){const basis=sample.map(m=>coleBasis(m.f/fr,coordinates[terms+j]));columns.push([...basis.map(v=>v.re/sr),...basis.map(v=>v.loss/si)]);}
        else columns.push([...sample.map(m=>1/(1+(m.f/fr)**2)/sr),...sample.map(m=>(m.f/fr)/(1+(m.f/fr)**2)/si)]);
      }
      for(let j=0;j<resonanceTerms;j++){
        const f0=10**coordinates[relaxationCoordinates+2*j],damping=10**coordinates[relaxationCoordinates+2*j+1];
        const basis=sample.map(m=>{const x=m.f/f0,a=1-x*x,b=damping*x,den=a*a+b*b;return {re:a/den,im:b/den};});
        columns.push([...basis.map(v=>v.re/sr),...basis.map(v=>v.im/si)]);
      }
      columns.push([...sample.map(()=>0),...sample.map(m=>ref/m.f/si)]);
      return nnls(columns,y);
    }
    const starts=cole?24:resonanceTerms?24:terms===1?10:14,candidates=[];
    // The nested Debye optimum supplies a feasible alpha=0 baseline.
    const debyeSeed=cole?await fit(data,{terms,cancelled:options.cancelled,progress:(i,n)=>options.progress?.(i,n,'Debye 初值')}):null;
    if(debyeSeed)candidates.push({error:debyeSeed.diagnostics.objective,params:{...debyeSeed.params,relaxations:debyeSeed.params.relaxations.map(r=>({...r,alpha:0}))}});
    const peaks=[];
    // Loss maxima seed resonances; evenly spaced starts cover weak or overlapping peaks.
    for(let i=2;i<sample.length-2;i++)if(sample[i].ei>=sample[i-1].ei&&sample[i].ei>sample[i+1].ei)peaks.push({f:sample[i].f,prominence:sample[i].ei-Math.min(sample[0].ei,sample.at(-1).ei)});
    peaks.sort((a,b)=>b.prominence-a.prominence);
    for(let s=0;s<starts;s++){
      if(options.cancelled?.())throw new Error('已取消分解。');
      const initial=Array.from({length:terms},(_,j)=>{
        if(s===0)return Math.log10(fLow)+(Math.log10(fHigh/fLow))*(j+1)/(terms+1);
        return lo+(hi-lo)*(.06+.88*((s*.61803398875+j*.38196601125)%1));
      });
      if(cole){
        if(s<8)initial.splice(0,terms,...debyeSeed.params.relaxations.map(r=>Math.log10(r.relaxationGHz)));
        initial.push(...Array.from({length:terms},(_,j)=>s===0?0:[.08,.25,.45,.7][(s+j)%4]));
      }
      for(let j=0;j<resonanceTerms;j++){
        const peak=peaks[j]?.f,fraction=((j+.6+(s%4)*.16)/resonanceTerms)%1;
        const f0=s<12&&peak?peak:fLow+(fHigh-fLow)*fraction;
        initial.push(Math.log10(f0),Math.log10([.18,.35,.65,1.2][s%4]));
      }
      if(s===0&&options.seed){
        const seed=options.seed;
        if(seed.relaxations.length===terms&&(seed.resonances||[]).length===resonanceTerms){initial.splice(0,initial.length,...seed.relaxations.map(p=>Math.log10(p.relaxationGHz)),...(cole?seed.relaxations.map(p=>p.alpha??0):[]),...(seed.resonances||[]).flatMap(p=>[Math.log10(p.resonanceGHz),Math.log10(p.dampingRatio)]));}
      }
      const result=optimizer.nelderMead(x=>evaluate(x).error,initial,{maxIterations:cole?1800:resonanceTerms?1600:terms===1?220:650,minErrorDelta:1e-13,minTolerance:1e-7});
      const logs=result.x,linear=evaluate(logs);
      if(linear.coefficients){const c=linear.coefficients,relaxations=logs.slice(0,terms).map((v,j)=>({deltaEpsilon:c[j+1],tauSeconds:1/(2*Math.PI*10**v*1e9),relaxationGHz:10**v,...(cole?{alpha:logs[terms+j]}:{})})).sort((a,b)=>a.tauSeconds-b.tauSeconds);
        const resonances=Array.from({length:resonanceTerms},(_,j)=>({deltaEpsilon:c[terms+1+j],resonanceGHz:10**logs[relaxationCoordinates+2*j],dampingRatio:10**logs[relaxationCoordinates+2*j+1]})).sort((a,b)=>a.resonanceGHz-b.resonanceGHz);
        candidates.push({error:linear.error,params:{epsilonInfinity:c[0],sigma:c.at(-1)*EPS0*2*Math.PI*ref*1e9,relaxations,resonances}});}
      options.progress?.(s+1,starts);
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    if(options.cancelled?.())throw new Error('已取消分解。');
    candidates.sort((a,b)=>a.error-b.error);
    if(!candidates.length)throw new Error('拟合未收敛，请减少弛豫项数或检查数据。');
    const best=candidates[0],params=best.params,rows=rowsFor(data,params),q=quality(rows),warnings=[];
    const near=candidates.filter(c=>c.error<=Math.max(best.error*1.05,best.error+1e-7)),sigmas=near.map(c=>c.params.sigma);
    const sigmaRange=[Math.min(...sigmas),Math.max(...sigmas)];
    warnings.push('σ 为所选模型在当前频段内的拟合有效值；有限频段不能保证传导与极化分解唯一。');
    if(params.relaxations.some(r=>r.relaxationGHz<fLow||r.relaxationGHz>fHigh))warnings.push('存在频段外弛豫峰，σ 与极化尾部可能互相补偿，分解可信度有限。');
    if(sigmaRange[1]-sigmaRange[0]>Math.max(params.sigma*.2,1e-6))warnings.push('多个相近残差解给出不同 σ，分解存在明显非唯一性。');
    if(q.real.rmse/sr>.08||q.loss.rmse/si>.08)warnings.push('拟合误差较大，当前模型可能不适用；建议核对原始谱、极化模型及电导率色散。');
    if(params.relaxations.some(r=>r.deltaEpsilon<1e-5*common))warnings.push('存在接近零强度的弛豫项，建议减少项数。');
    if(resonanceTerms)warnings.push('Lorentz 项描述有效共振色散，不足以单独证明微观共振机制；极化损耗包含 Debye 与 Lorentz 两部分。');
    if(params.resonances.some(r=>r.resonanceGHz<fLow||r.resonanceGHz>fHigh))warnings.push('存在测量频段外的共振项，其参数依赖外推，不能当作已测得的共振峰。');
    if(params.resonances.some(r=>r.dampingRatio<.0601||r.dampingRatio>3.999||r.resonanceGHz<fLow/2*1.001||r.resonanceGHz>fHigh*2*.999))warnings.push('共振参数接近搜索边界；虽然残差可能较小，相关参数及损耗分解仍需独立实验约束。');
    if(cole){
      warnings.push('Cole–Cole 展宽项的实部仍随频率单调下降，不能描述实部回升的共振色散。');
      if(params.relaxations.some(r=>r.alpha>.9499))warnings.push('α 接近 0.95 搜索上限，宽弛豫与电导项可能互相补偿，参数需谨慎解释。');
      if(params.relaxations.some(r=>r.alpha<1e-4))warnings.push('部分 α 接近 0，对应项退化为 Debye；展宽未带来可辨识改善。');
    }
    const result={mode:'fit',model:cole?'cole-cole':resonanceTerms?'debye-lorentz':'debye',terms,resonanceTerms,params,rows,warnings,quality:q,summary:summarize(rows),diagnostics:{samplePoints:n,totalPoints:data.length,starts,objective:best.error,scaleReal:sr,scaleLoss:si,sigmaRange,relaxationBoundsGHz:[10**lo,10**hi],alphaBounds:cole?[0,.95]:null,resonanceBoundsGHz:resonanceTerms?[10**resonanceLow,10**resonanceHigh]:null,dampingBounds:resonanceTerms?[.06,4]:null}};
    if(cole)result.diagnostics.debyeComparison={terms,quality:debyeSeed.quality,objective:debyeSeed.diagnostics.objective};
    return result;
  }
  async function autoFit(data,options={}){
    validate(data);
    const progress=(stage)=>(i,n)=>options.progress?.(i,n,stage);
    const baseOptions={cancelled:options.cancelled};
    let baseline=null;
    if(data.every(m=>m.er>=0))baseline=await fit(data,{...baseOptions,terms:1,progress:progress('Debye 基准')});
    else if(data.some(m=>m.ei<0))throw new Error('被动极化模型要求 ε″ ≥ 0；请核对虚部约定。');
    const candidates=[],holdout=data.length>=30?data.filter((_,i)=>i%5===2):[],training=holdout.length?data.filter((_,i)=>i%5!==2):data;
    function assess(r,points){return points.reduce((s,m)=>{const p=predict(m.f,r.params);return s+((m.er-p.er)/r.diagnostics.scaleReal)**2+((m.ei-p.ei)/r.diagnostics.scaleLoss)**2;},0)/(2*points.length);}
    function record(r,validateHoldout=true){
      const k=2+2*r.terms+3*r.resonanceTerms,n=2*r.diagnostics.samplePoints;
      const aicc=n*Math.log(Math.max(r.diagnostics.objective,1e-24))+2*k+(n>k+1?2*k*(k+1)/(n-k-1):Infinity);
      const validationError=assess(r,validateHoldout&&holdout.length?holdout:training);
      const row={model:r.model,terms:r.terms,resonanceTerms:r.resonanceTerms,parameters:k,aicc,validationNRMSE:validateHoldout&&holdout.length?Math.sqrt(validationError):null,trainingNRMSE:Math.sqrt(r.diagnostics.objective)};
      candidates.push(row);return {result:r,row,validationError};
    }
    if(baseline&&Math.sqrt(baseline.diagnostics.objective)<.003){
      const item=record(baseline,false);baseline.diagnostics.selection={method:'normalized residual tolerance',holdoutPoints:0,trainingPoints:data.length,candidates,selected:item.row,earlyStopTolerance:.003};return baseline;
    }
    let best=null;
    const specs=[...(baseline?[{terms:1,resonances:0},{terms:2,resonances:0},{terms:3,resonances:0}]:[]),{terms:1,resonances:1},{terms:1,resonances:2},{terms:1,resonances:3}];
    for(const spec of specs){
      const parameterCount=2+2*spec.terms+3*spec.resonances;
      const minimumPoints=spec.resonances?Math.max(12,2*parameterCount):Math.max(8,3*spec.terms+3);
      if(training.length<minimumPoints)continue;
      const stage=spec.resonances?`Debye + ${spec.resonances} Lorentz`:`${spec.terms} 项 Debye`;
      const r=await fit(training,{...baseOptions,...spec,progress:progress(stage)}),item=record(r);
      if(!best||(item.row.aicc<best.row.aicc-6&&item.validationError<best.validationError*.95))best=item;
      if(!spec.resonances&&Math.max(item.row.validationNRMSE,item.row.trainingNRMSE)<.003)break;
    }
    if(!best)throw new Error('频点不足以比较共振模型；请增加频点或手动使用更少的模型项。');
    const result=await fit(data,{...baseOptions,terms:best.result.terms,resonances:best.result.resonanceTerms,seed:best.result.params,progress:progress('最终全频段拟合')});
    result.diagnostics.selection={method:'AICc + interleaved holdout (every fifth point)',trainingPoints:training.length,holdoutPoints:holdout.length,candidates,selected:best.row,minAiccImprovement:6,minValidationImprovement:.05};
    if(baseline)result.diagnostics.baseline={model:'debye',terms:1,quality:baseline.quality,lossRmseReduction:1-result.quality.loss.rmse/(baseline.quality.loss.rmse||1),realRmseReduction:1-result.quality.real.rmse/(baseline.quality.real.rmse||1)};
    result.warnings.push(holdout.length?'自动选型结合 AICc 与交错留出误差；相邻频点可能相关，此验证不等同于独立重复实验。':'频点较少，未进行留出验证；自动选型的可信度有限。');
    return result;
  }
  function table(result){return [HEADERS,...result.rows.map(r=>[r.f,r.polarization,r.conduction,r.er,r.ei,r.erFit,r.eiFit,r.residualReal,r.residualLoss,r.conductionFraction,r.polarizationFraction,result.params.sigma,r.f*1e9,r.debyePolarization,r.lorentzPolarization,r.coleColePolarization])];}
  return {EPS0,HEADERS,predict,fit,autoFit,measured,table};
});
