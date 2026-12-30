/* Two-component mass-to-volume conversion; independent of electromagnetic data. */
(function(root){
  'use strict';
  function volumeFraction(paraffinDensity,absorberDensity,weightPercent){
    if(!Number.isFinite(paraffinDensity)||paraffinDensity<=0)throw new Error('石蜡密度须为大于 0 的有限数值。');
    if(!Number.isFinite(absorberDensity)||absorberDensity<=0)throw new Error('吸波剂密度须为大于 0 的有限数值。');
    if(!Number.isFinite(weightPercent)||weightPercent<0||weightPercent>100)throw new Error('吸波剂质量分数须在 0–100 wt% 之间。');
    if(weightPercent===0)return 0;
    if(weightPercent===100)return 1;
    // Equivalent to (w/rho_a) / [(w/rho_a)+(1-w)/rho_p].
    const w=weightPercent/100,scale=Math.max(paraffinDensity,absorberDensity);
    const a=w*(paraffinDensity/scale),p=(1-w)*(absorberDensity/scale);
    return a/(a+p);
  }
  function readInputs(){
    const ids=['paraffin-density','absorber-density','absorber-wt'];
    const fields=ids.map(id=>document.getElementById(id));
    const values=fields.map(el=>el.value.trim()===''?null:Number(el.value));
    const invalid=fields.map((el,i)=>el.validity.badInput||(values[i]!==null&&(!Number.isFinite(values[i])||(i<2?values[i]<=0:values[i]<0||values[i]>100))));
    if(invalid.some(Boolean)){
      const i=invalid.indexOf(true),messages=['石蜡密度须大于 0。','吸波剂密度须大于 0。','吸波剂质量分数须在 0–100 wt% 之间。'];
      return {values,invalid,fraction:null,status:'invalid',message:messages[i]};
    }
    if(values.some(v=>v===null))return {values,invalid,fraction:null,status:'incomplete',message:'填写两种密度和质量分数后计算。'};
    return {values,invalid,fraction:volumeFraction(...values),status:'valid',message:'已计算 · 两相体积可加假设'};
  }
  function update(){
    const r=readInputs(),value=document.getElementById('metric-filling'),note=document.getElementById('metric-filling-note'),status=document.getElementById('filling-status');
    value.replaceChildren(document.createTextNode(r.fraction===null?'—':(r.fraction*100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})),Object.assign(document.createElement('small'),{textContent:'vol%'}));
    note.textContent=r.fraction===null?(r.status==='invalid'?'请核对左侧输入':'待填写密度与质量分数'):`吸波剂 ${r.values[2]} wt% · 两相换算`;
    status.textContent=r.message;status.classList.toggle('error',r.status==='invalid');
    ['paraffin-density','absorber-density','absorber-wt'].forEach((id,i)=>document.getElementById(id).setAttribute('aria-invalid',String(r.invalid[i])));
  }
  const api={volumeFraction,readInputs,update};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else{
    root.Filling=api;
    for(const id of ['paraffin-density','absorber-density','absorber-wt'])document.getElementById(id).addEventListener('input',update);
    update();
  }
})(typeof window!=='undefined'?window:globalThis);
