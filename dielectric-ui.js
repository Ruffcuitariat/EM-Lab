const dielectricState={result:null,surface:null,busy:false,token:0,materials:null};

function invalidateDielectric(){
  dielectricState.token++;dielectricState.result=null;dielectricState.busy=false;dielectricState.materials=state.materials;
  $('loss-results').hidden=true;$('loss-status').textContent='待分解';$('loss-message').textContent='分解结果依赖所选模型与测量频段。';
  $('loss-message').classList.remove('error');$('loss-run').disabled=false;$('loss-cancel').hidden=true;
  if(state.view==='loss'){$('export-png').disabled=true;$('export-svg').disabled=true;}
}
function squareLayout(host,l){
  const w=Math.max(1,host.clientWidth-l.margin.l-l.margin.r),h=Math.max(1,host.clientHeight-l.margin.t-l.margin.b),side=Math.min(w,h);
  l.xaxis.domain=[(1-side/w)/2,(1+side/w)/2];l.yaxis.domain=[(1-side/h)/2,(1+side/h)/2];
  l.xaxis.automargin=false;l.yaxis.automargin=false;return side;
}
function renderCole(){
  const host=$('cole-chart'),m=state.materials,l=layout();l.margin={l:64,r:88,t:48,b:58};
  l.xaxis.title={text:'ε′',font:{size:14}};l.yaxis.title={text:'ε″',font:{size:14}};
  const fit=dielectricState.result?.mode==='fit'?dielectricState.result:null;
  const xs=m.map(r=>r.er),ys=m.map(r=>r.ei);if(fit){xs.push(...fit.rows.map(r=>r.erFit));ys.push(...fit.rows.map(r=>r.eiFit));}
  const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys),span=Math.max(xmax-xmin,ymax-ymin,Math.max(Math.abs(xmin),Math.abs(ymin),1)*.02)*1.16;
  l.xaxis.range=[(xmin+xmax-span)/2,(xmin+xmax+span)/2];l.yaxis.range=[(ymin+ymax-span)/2,(ymin+ymax+span)/2];
  l.xaxis.mirror=true;l.yaxis.mirror=true;const side=squareLayout(host,l);
  l.legend={orientation:'h',x:l.xaxis.domain[0],y:1.08,font:{size:10}};
  const traces=[{type:'scatter',mode:'lines+markers',name:'实测',x:m.map(r=>r.er),y:m.map(r=>r.ei),customdata:m.map(r=>r.f),line:{color:colors[0],width:state.lineWidth},
    marker:{size:5,color:m.map(r=>r.f),colorscale:colorScale,showscale:true,colorbar:{title:{text:'GHz',font:{size:10}},x:l.xaxis.domain[1]+.035,len:side/(host.clientHeight-l.margin.t-l.margin.b),thickness:10,outlinewidth:0,tickfont:{size:9}}},
    hovertemplate:'%{customdata:.4g} GHz<br>ε′ = %{x:.5g}<br>ε″ = %{y:.5g}<extra>实测</extra>'}];
  if(fit)traces.push({type:'scatter',mode:'lines',name:fit.model==='cole-cole'?'Cole–Cole 模型':fit.resonanceTerms?'Debye–Lorentz':'Debye 模型',x:fit.rows.map(r=>r.erFit),y:fit.rows.map(r=>r.eiFit),line:{color:colors[1],width:state.lineWidth,dash:'dash'},hovertemplate:'ε′ = %{x:.5g}<br>ε″ = %{y:.5g}<extra>模型</extra>'});
  Plotly.react(host,traces,l,plotConfig);
}
function renderDielectric(){
  $('cole-view').hidden=state.view!=='cole';$('loss-view').hidden=state.view!=='loss';
  if(state.view==='cole')renderCole();
  if(state.view==='loss'){
    $('export-svg').disabled=true;$('export-png').disabled=!dielectricState.result;
    if(dielectricState.result)renderLossResult();
  }
}
function statItem(label,value){const item=document.createElement('div');item.append(cell('dt',label),cell('dd',value));return item;}
function scientific(v){return Number.isFinite(v)?Number(v.toPrecision(5)).toString():'—';}
function dielectricModelName(r){return r.model==='cole-cole'?`${r.terms} 项 Cole–Cole`:r.resonanceTerms?`${r.terms} Debye + ${r.resonanceTerms} Lorentz`:`${r.terms} 项 Debye`;}
function renderLossResult(){
  const r=dielectricState.result;if(!r)return;$('loss-results').hidden=false;
  $('loss-result-title').textContent=r.mode==='fit'?`${dielectricModelName(r)} · 拟合损耗贡献`:'给定 σ · 损耗贡献';
  $('loss-ramp').style.background=ChartColors.gradient(colorScale);
  const s=r.summary.conductionFraction,stats=[['σ / (S·m⁻¹)',scientific(r.params.sigma)],['带内传导 / 极化比例',s===null?'未定义':`${number(s*100,2)}% / ${number((1-s)*100,2)}%`]];
  if(r.mode==='fit')stats.push(['ε∞',scientific(r.params.epsilonInfinity)],['RMSE ε′ / ε″',`${scientific(r.quality.real.rmse)} / ${scientific(r.quality.loss.rmse)}`],['R² ε′ / ε″',`${r.quality.real.rSquared===null?'—':number(r.quality.real.rSquared,4)} / ${r.quality.loss.rSquared===null?'—':number(r.quality.loss.rSquared,4)}`],['拟合 / 输出频点',`${r.diagnostics.samplePoints} / ${r.diagnostics.totalPoints}`]);
  else stats.push(['分解依据','实测 ε″ − σ/(ωε₀)'],['输出频点',String(r.rows.length)]);
  if(r.diagnostics?.baseline){const b=r.diagnostics.baseline;stats.push(['一项 Debye 基准 RMSE',`${scientific(b.quality.real.rmse)} / ${scientific(b.quality.loss.rmse)}`],['ε′ / ε″ RMSE 降低',`${number(b.realRmseReduction*100,1)}% / ${number(b.lossRmseReduction*100,1)}%`]);}
  if(r.diagnostics?.selection){const s=r.diagnostics.selection;stats.push(['选型验证',s.holdoutPoints?`${s.trainingPoints} 训练 / ${s.holdoutPoints} 留出`:s.earlyStopTolerance?'简单模型误差已达容差':'频点不足，未做留出验证']);}
  if(r.diagnostics?.debyeComparison){const b=r.diagnostics.debyeComparison;stats.push([`${b.terms} 项 Debye 对照 RMSE`,`${scientific(b.quality.real.rmse)} / ${scientific(b.quality.loss.rmse)}`]);}
  $('loss-stats').replaceChildren(...stats.map(([k,v])=>statItem(k,v)));
  $('loss-params').replaceChildren(...r.params.relaxations.map((p,i)=>{const div=document.createElement('div');div.append(cell('b',`弛豫 ${i+1}`),cell('span',`Δε = ${scientific(p.deltaEpsilon)}`),cell('span',`τ = ${scientific(p.tauSeconds*1e12)} ps`),cell('span',`fᵣ = ${scientific(p.relaxationGHz)} GHz`));return div;}));
  if(r.model==='cole-cole')r.params.relaxations.forEach((p,i)=>$('loss-params').children[i].append(cell('span',`α = ${scientific(p.alpha)}`)));
  $('loss-params').append(...(r.params.resonances||[]).map((p,i)=>{const div=document.createElement('div');div.append(cell('b',`共振 ${i+1}`),cell('span',`A = ${scientific(p.deltaEpsilon)}`),cell('span',`f₀ = ${scientific(p.resonanceGHz)} GHz`),cell('span',`γ/ω₀ = ${scientific(p.dampingRatio)}`));return div;}));
  try{if(!dielectricState.surface)dielectricState.surface=new LossSurface($('loss-3d'));dielectricState.surface.update(r,$('loss-projection').checked,state.lineWidth);}
  catch(e){$('loss-message').textContent=`三维图初始化失败：${e.message}。计算结果仍可导出。`;$('loss-message').classList.add('error');}
  renderLossDiagnostics();
}
function renderLossDiagnostics(){
  const r=dielectricState.result,f=r.rows.map(p=>p.f),rows=r.rows;
  const a=layout('介电损耗贡献');a.margin={l:58,r:25,t:78,b:52};a.legend.y=1.2;a.yaxis.title={text:'ε″',font:{size:12}};
  const curves=[lineTrace(f,rows.map(p=>p.ei),'实测 ε″',colors[2]),lineTrace(f,rows.map(p=>p.conduction),'传导 εc″',colors[0]),lineTrace(f,rows.map(p=>p.polarization),'极化 εp″',colors[1])];
  if(r.mode==='fit')curves.push({...lineTrace(f,rows.map(p=>p.eiFit),'模型合计',colors[3]),line:{color:colors[3],width:state.lineWidth,dash:'dash'}});
  if($('loss-contributions').clientWidth<430){a.margin.t=128;a.legend={orientation:'h',x:0,y:1.04,yanchor:'bottom',font:{size:9}};}
  Plotly.react('loss-contributions',curves,a,plotConfig);
  const b=layout(r.mode==='fit'?'实部拟合与损耗残差':'贡献比例');b.margin={l:58,r:58,t:78,b:52};b.legend.y=1.2;
  let traces;
  if(r.mode==='fit'){
    b.yaxis.title={text:'ε′',font:{size:12}};b.yaxis2={title:{text:'ε″ residual',font:{size:10}},overlaying:'y',side:'right',zeroline:true,zerolinecolor:'#dce4df',showgrid:false,color:'#7d8e82',tickformat:'.1e'};
    traces=[lineTrace(f,rows.map(p=>p.er),'实测 ε′',colors[2]),{...lineTrace(f,rows.map(p=>p.erFit),'模型 ε′',colors[0]),line:{color:colors[0],dash:'dash',width:state.lineWidth}}, {...lineTrace(f,rows.map(p=>p.residualLoss),'ε″ 残差',colors[1]),yaxis:'y2'}];
  }else{b.yaxis.title={text:'Contribution (%)',font:{size:11}};b.yaxis.range=[0,100];traces=[lineTrace(f,rows.map(p=>p.conductionFraction===null?null:p.conductionFraction*100),'传导',colors[0]),lineTrace(f,rows.map(p=>p.polarizationFraction===null?null:p.polarizationFraction*100),'极化',colors[1])];}
  if($('loss-complex').clientWidth<430){b.margin.t=108;b.legend={orientation:'h',x:0,y:1.04,yanchor:'bottom',font:{size:9}};}
  Plotly.react('loss-complex',traces,b,plotConfig);
}
async function runDecomposition(e){
  e.preventDefault();if(!state.materials.length||dielectricState.busy)return;
  invalidateDielectric();const token=dielectricState.token,data=state.materials;dielectricState.busy=true;$('loss-run').disabled=true;$('loss-cancel').hidden=false;
  $('loss-status').textContent='分解中';$('loss-message').textContent='';
  try{
    const mode=$('loss-mode').value;
    if(mode==='measured'&&$('loss-sigma').value.trim()==='')throw new Error('请输入实测电导率，单位 S/m。');
    const model=$('loss-model').value,options={model:model==='cole-cole'?'cole-cole':'debye',terms:model==='resonant'?1:Number($('loss-terms').value),resonances:model==='resonant'?Number($('loss-resonances').value):0,
      cancelled:()=>token!==dielectricState.token||data!==state.materials,
      progress:(i,n,stage)=>{if(token===dielectricState.token)$('loss-status').textContent=`${stage||'拟合'} ${i} / ${n}`;}};
    const r=mode==='measured'?Dielectric.measured(data,Number($('loss-sigma').value)):await (model==='auto'?Dielectric.autoFit(data,options):Dielectric.fit(data,options));
    if(token!==dielectricState.token||data!==state.materials)return;
    dielectricState.result=r;$('loss-status').textContent=mode==='fit'?'拟合完成':'分解完成';$('loss-message').textContent=r.warnings.join(' ');$('loss-message').classList.remove('error');
    if(state.view==='loss'){renderLossResult();$('export-png').disabled=false;}
    if(state.view==='cole')renderCole();
  }catch(error){if(token===dielectricState.token){$('loss-status').textContent='分解失败';$('loss-message').textContent=error.message;$('loss-message').classList.add('error');}}
  finally{if(token===dielectricState.token){dielectricState.busy=false;$('loss-run').disabled=false;$('loss-cancel').hidden=true;}}
}
function exportDielectricData(kind,format){
  let rows;
  if(kind==='cole')rows=[['Epsilon_real_X','Epsilon_loss_Y','Frequency_GHz'],...state.materials.map(m=>[m.er,m.ei,m.f])];
  else{if(!dielectricState.result)return;rows=Dielectric.table(dielectricState.result);}
  const text=Papa.unparse(rows,{delimiter:format==='txt'?'\t':',',newline:'\r\n'});
  saveBlob(new Blob(['\uFEFF'+text],{type:format==='txt'?'text/plain;charset=utf-8':'text/csv;charset=utf-8'}),`${filename()}_${kind==='cole'?'Cole-Cole':'loss_'+dielectricState.result.mode+'_XYZ'}.${format}`);
}
function exportLossMetadata(){
  const r=dielectricState.result;if(!r)return;const {rows,...metadata}=r;
  const contents={platform:'电磁参数计算平台_EM-Lab_v9',source:state.resultDataset.name,imaginaryConvention:state.settings.sign,frequencyUnit:'GHz',sigmaUnit:'S/m',tauUnit:'s',epsilon0:Dielectric.EPS0,
    modelFormula:r.mode==='measured'?'conductionLoss=sigma/(epsilon0*omega); polarizationLoss=epsilonLossMeasured-conductionLoss':r.model==='cole-cole'?'epsilon*=epsilonInfinity+sum(deltaEpsilon/(1+(j*omega*tau)^(1-alpha)))-j*sigma/(epsilon0*omega)':'epsilon*=epsilonInfinity+sum(deltaEpsilon/(1+j*omega*tau))+sum(A*omega0^2/(omega0^2-omega^2+j*gamma*omega))-j*sigma/(epsilon0*omega)',coleColeConvention:'alpha in [0,0.95]; alpha=0 is Debye; beta=1-alpha; principal complex power',resonanceConvention:'omega0=2*pi*resonanceGHz*1e9; gamma=dampingRatio*omega0',fractionDefinition:'conduction/(conduction+polarization); null for negative components or zero total',bandFractionDefinition:'trapezoidal integral in linear frequency',
    columnOrder:Dielectric.HEADERS,references:['https://doi.org/10.1063/1.1750906','https://doi.org/10.1002/advs.202508379','https://meep.readthedocs.io/en/latest/Materials/#material-dispersion'],...metadata};
  saveBlob(new Blob([JSON.stringify(contents,null,2)],{type:'application/json'}),`${filename()}_loss_parameters.json`);
}
function exportDielectricChart(format){
  if(state.view==='loss'){dielectricState.surface?.download(`${filename()}_loss_${dielectricState.result.mode}_3D`);return;}
  const chart=$('cole-chart');return Plotly.downloadImage(chart,{format,filename:`${filename()}_Cole-Cole`,width:chart.clientWidth,height:chart.clientHeight,scale:3});
}
function initDielectric(){
  $('loss-form').addEventListener('submit',runDecomposition);
  ['loss-mode','loss-model','loss-terms','loss-resonances','loss-sigma'].forEach(id=>$(id).addEventListener('input',()=>{invalidateDielectric();const fit=$('loss-mode').value==='fit',model=$('loss-model').value;$('loss-model-field').hidden=!fit;$('loss-terms-field').hidden=!fit||!['debye','cole-cole'].includes(model);$('loss-resonances-field').hidden=!fit||model!=='resonant';$('loss-sigma-field').hidden=fit;}));
  $('loss-cancel').addEventListener('click',()=>{invalidateDielectric();$('loss-status').textContent='已取消';});
  $('loss-method').addEventListener('click',()=>$('loss-method-dialog').showModal());
  $('loss-projection').addEventListener('change',e=>dielectricState.surface?.setProjection(e.target.checked));$('loss-reset').addEventListener('click',()=>dielectricState.surface?.reset());
  for(const kind of ['cole','loss'])for(const format of ['csv','txt'])$(`${kind}-${format}`).addEventListener('click',()=>exportDielectricData(kind,format));
  $('loss-json').addEventListener('click',exportLossMetadata);
  let frame;new ResizeObserver(()=>{if(state.view==='cole'&&state.materials.length){cancelAnimationFrame(frame);frame=requestAnimationFrame(renderCole);}}).observe($('cole-chart'));
  let diagnosticWidth=0,diagnosticFrame;
  new ResizeObserver(()=>{const width=$('loss-contributions').clientWidth;if(width&&width!==diagnosticWidth){diagnosticWidth=width;if(state.view==='loss'&&dielectricState.result){cancelAnimationFrame(diagnosticFrame);diagnosticFrame=requestAnimationFrame(renderLossDiagnostics);}}}).observe($('loss-contributions'));
}
