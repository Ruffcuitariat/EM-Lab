const obliqueState={angle:0,polarization:'TE',get c(){return EM.lightSpeed(state.profile);},surface:null,cache:null};
function initOblique(){
  const tab=cell('button','斜入射 RL');tab.dataset.view='oblique';
  document.querySelector('.view-tabs').insertBefore(tab,document.querySelector('[data-view="impedance"]'));
  const section=document.createElement('section');section.id='oblique-view';section.className='dielectric-section';section.hidden=true;
  section.innerHTML=`<div class="oblique-controls">
    <div class="angle-control"><label class="field horizontal" for="incidence-angle">入射角 θ（相对法线）<span class="input-unit"><input id="incidence-angle" type="number" min="0" max="89.9" step="0.1" value="0"><span>°</span></span></label><input id="incidence-angle-slider" type="range" min="0" max="89.9" step="0.1" value="0" aria-label="入射角滑动条"><div class="angle-endpoints"><span>0° 正入射</span><span>89.9°</span></div></div>
    <label class="field">三维图偏振<select id="oblique-polarization"><option value="TE">TE（电场垂直入射面）</option><option value="TM">TM（磁场垂直入射面）</option></select></label>
    <button id="oblique-method" class="text-button"><i data-lucide="book-open"></i>公式与文献</button>
  </div>
  <div id="oblique-context" class="oblique-context" role="status"></div>
  <div class="oblique-main"><div class="oblique-surface-wrap"><div id="oblique-surface"></div><div class="surface-scale"><b>RL (dB)</b><div><span class="scale-ramp"></span><span id="oblique-scale-labels"></span></div></div><div id="oblique-tooltip" class="loss-tooltip" hidden></div></div>
    <aside class="oblique-detail"><label class="field">当前厚度 / mm<input id="oblique-d" type="number" min="0.01" step="0.1" value="2.5"></label><input id="oblique-d-slider" type="range" aria-label="斜入射当前厚度" min="0.5" max="6" step="0.1" value="2.5"><div id="oblique-slice"></div><dl id="oblique-stats"></dl></aside>
  </div>
  <div class="oblique-export"><label><input id="oblique-projection" type="checkbox" checked>底面投影</label><button id="oblique-reset" class="text-button">重置视角</button><label for="oblique-export-scope">导出范围</label><select id="oblique-export-scope"><option value="slice">当前角度 · 当前厚度</option><option value="grid">当前角度 · 全部扫描厚度</option></select><button id="oblique-csv" class="button">CSV</button><button id="oblique-txt" class="button">TXT</button></div>`;
  document.querySelector('.scan-section').before(section);
  const dialog=document.createElement('dialog');dialog.id='oblique-method-dialog';
  dialog.innerHTML=`<div class="dialog-title"><h2>斜入射反射损耗 · 公式与依据</h2><button class="icon-button" aria-label="关闭">×</button></div><div class="formula-content">
    <p>自由空间 → 单层均匀、各向同性材料 → PEC 背板；无限平面，θ 相对法线，0–89.9°。ε、μ 为相对复参数，采用 exp(+jωt)，ε = ε′ − jε″、μ = μ′ − jμ″。</p>
    <dl><dt>法向波数</dt><dd>q = √(εμ − sin²θ)，k<sub>z</sub> = k₀q，k₀ = 2πf/c</dd><dt>TE 切向波阻抗</dt><dd>Z<sub>1,TE</sub> = Z₀ μ/q；Z<sub>0,TE</sub> = Z₀/cosθ</dd><dt>TM 切向波阻抗</dt><dd>Z<sub>1,TM</sub> = Z₀ q/ε；Z<sub>0,TM</sub> = Z₀ cosθ</dd><dt>PEC 短路背板</dt><dd>Z<sub>in,p</sub> = Z<sub>1,p</sub> tanh(jk₀qd)，p = TE 或 TM<br>z<sub>p</sub> = Z<sub>in,p</sub>/Z<sub>0,p</sub><br>Γ<sub>p</sub> = (z<sub>p</sub> − 1)/(z<sub>p</sub> + 1)<br>RL<sub>p</sub> = 20 log₁₀|Γ<sub>p</sub>|；R = |Γ|²；A = 1 − R（PEC，T = 0）</dd></dl>
    <p>TE、TM 采用切向电场反射系数。部分教材的 TM 偏振基矢定义使 Γ 相差一个负号，但 |Γ|² 与 RL 一致。两种光速下，θ = 0° 时两者均退化为同一求解器的正入射结果。</p>
    <p>左侧统一选择光速、数据源、厚度和阈值。“c = 3×10⁸”和“标准 c”只改变 c 的数值，均按 k₀ = 2πf/c 计算，内部频率使用 Hz、厚度使用 m。正入射、斜入射、阻抗及 Smith 图采用一致的传输线公式和反射系数。</p>
    <p>参考：Steven W. Ellingson（Virginia Tech），Electromagnetics II：<a target="_blank" rel="noopener" href="https://phys.libretexts.org/Bookshelves/Electricity_and_Magnetism/Electromagnetics_II_(Ellingson)/05%3A_Wave_Reflection_and_Transmission/5.06%3A_Plane_Waves_at_Oblique_Incidence_on_a_Planar_Boundary-_TE_Case">§5.6 TE 边界推导</a>、<a target="_blank" rel="noopener" href="https://phys.libretexts.org/Bookshelves/Electricity_and_Magnetism/Electromagnetics_II_(Ellingson)/05%3A_Wave_Reflection_and_Transmission/5.07%3A_Plane_Waves_at_Oblique_Incidence_on_a_Planar_Boundary-_TM_Case">§5.7 TM 边界推导</a>；Electromagnetics I：<a target="_blank" rel="noopener" href="https://phys.libretexts.org/Bookshelves/Electricity_and_Magnetism/Electromagnetics_I_(Ellingson)/03%3A_Transmission_Lines/3.15%3A_Input_Impedance_of_a_Terminated_Lossless_Transmission_Line">§3.15 端接传输线输入阻抗</a>。这些章节给出边界与传输线依据；本平台在此基础上用复波数及 PEC 条件组合推导，详见随包 OBLIQUE_METHOD.md。</p>
    <p>假定导入的 ε、μ 可作为材料的标量局域本构参数使用。各向异性、空间色散、有限尺寸散射、多层或交叉偏振结构不在本模型范围内。CSV/TXT 同时导出 TE、TM，R/A 无裁零，非有限项留空。</p></div>`;
  document.body.append(dialog);dialog.querySelector('button').addEventListener('click',()=>dialog.close());
  $('oblique-method').addEventListener('click',()=>dialog.showModal());
  let angleFrame;
  let angleError=false;
  const angleChange=value=>{if(!Number.isFinite(value)||value<0||value>89.9){$('incidence-angle').value=obliqueState.angle;angleError=true;notice('入射角须为 0–89.9°，相对于表面法线。',true);return;}if(angleError){notice('');angleError=false;}obliqueState.angle=value;$('incidence-angle').value=value;$('incidence-angle-slider').value=value;obliqueState.cache=null;cancelAnimationFrame(angleFrame);angleFrame=requestAnimationFrame(()=>{if(state.materials.length)renderOblique();});};
  $('incidence-angle').addEventListener('change',e=>angleChange(e.target.value.trim()===''?NaN:Number(e.target.value)));
  $('incidence-angle-slider').addEventListener('input',e=>angleChange(Number(e.target.value)));
  $('oblique-polarization').addEventListener('change',e=>{obliqueState.polarization=e.target.value;if(state.materials.length)renderOblique();});
  const thickness=value=>{if(!Number.isFinite(value)||value<state.thicknesses[0]||value>state.thicknesses.at(-1)){$('oblique-d').value=state.selected;notice('厚度须在当前扫描范围内。',true);return;}selectThickness(value);};
  $('oblique-d').addEventListener('change',e=>thickness(e.target.value.trim()===''?NaN:Number(e.target.value)));
  let dFrame;$('oblique-d-slider').addEventListener('input',e=>{cancelAnimationFrame(dFrame);dFrame=requestAnimationFrame(()=>thickness(Number(e.target.value)));});
  $('oblique-projection').addEventListener('change',e=>obliqueState.surface?.setProjection(e.target.checked));
  $('oblique-reset').addEventListener('click',()=>obliqueState.surface?.reset());
  for(const format of ['csv','txt'])$(`oblique-${format}`).addEventListener('click',()=>exportOblique(format));
}
function obliqueGrid(){
  const o=obliqueState,previous=o.cache;
  if(previous&&previous.materials===state.materials&&previous.thicknesses===state.thicknesses&&previous.angle===o.angle&&previous.c===o.c)return previous;
  const gridTE=[],gridTM=[];
  for(const d of state.thicknesses){gridTE.push(state.materials.map(m=>EM.atIncidence(m,d,o.angle,'TE',state.profile).rl));gridTM.push(state.materials.map(m=>EM.atIncidence(m,d,o.angle,'TM',state.profile).rl));}
  o.cache={materials:state.materials,thicknesses:state.thicknesses,angle:o.angle,c:o.c,gridTE,gridTM};return o.cache;
}
function renderOblique(){
  if(!state.materials.length)return;
  const o=obliqueState,cache=obliqueGrid();
  $('oblique-context').textContent=`θ = ${o.angle}° · ${o.polarization} 三维扫描 · c = ${o.c} m/s · 传输线理论 · 顶部摘要、下方厚度扫描表及全局计算结果导出为正入射`;
  $('oblique-context').classList.toggle('error',state.materials.some(m=>m.ei<0||m.mi<0));
  if(state.materials.some(m=>m.ei<0||m.mi<0))$('oblique-context').textContent+='；含负损耗参数，请核对约定与有效参数适用性。';
  try{
    if(!o.surface)o.surface=new RLSurface($('oblique-surface'),{tooltip:$('oblique-tooltip'),labels:$('oblique-scale-labels'),viewScale:.9});
    const indexes=state.materials.length>401?Array.from({length:401},(_,i)=>Math.round(i*(state.materials.length-1)/400)):state.materials.map((_,i)=>i);
    const rows=state.thicknesses.length>180?Array.from({length:180},(_,i)=>Math.round(i*(state.thicknesses.length-1)/179)):state.thicknesses.map((_,i)=>i);
    const grid=o.polarization==='TE'?cache.gridTE:cache.gridTM;
    o.surface.update(indexes.map(i=>state.materials[i].f),rows.map(i=>state.thicknesses[i]),rows.map(j=>indexes.map(i=>grid[j][i])),state.selected,$('oblique-projection').checked);
    o.surface.caption=`${o.polarization} | theta = ${o.angle} deg | Transmission-line model | c = ${o.c} m/s`;
    $('oblique-view').querySelector('.scale-ramp').style.background=ChartColors.gradient(colorScale,'to bottom');
  }catch(e){notice(`斜入射三维图失败：${e.message}；仍可导出数值。`,true);}
  renderObliqueSlice();
}
function renderObliqueSlice(){
  const o=obliqueState;for(const id of ['oblique-d','oblique-d-slider']){const el=$(id);el.min=state.thicknesses[0];el.max=state.thicknesses.at(-1);el.step=state.settings.step;el.value=state.selected;}
  const f=state.materials.map(m=>m.f),l=layout(`θ = ${o.angle}° · ${number(state.selected,2)} mm`);l.margin={l:48,r:15,t:65,b:48};l.legend={orientation:'h',x:0,y:1.18};l.yaxis.title={text:'RL (dB)'};
  const te=state.materials.map(m=>EM.atIncidence(m,state.selected,o.angle,'TE',state.profile)),tm=state.materials.map(m=>EM.atIncidence(m,state.selected,o.angle,'TM',state.profile));
  l.shapes=[{type:'line',x0:f[0],x1:f.at(-1),y0:state.threshold,y1:state.threshold,line:{color:'#ac9380',width:1,dash:'dash'}}];
  Plotly.react('oblique-slice',[lineTrace(f,te.map(v=>v.rl),'TE',colors[0]),{...lineTrace(f,tm.map(v=>v.rl),'TM',colors[1]),line:{color:colors[1],width:state.lineWidth,dash:'dash'}}],l,plotConfig);
  $('oblique-stats').replaceChildren(...[['TE',te],['TM',tm]].map(([name,v])=>{const s=EM.summarize(state.materials,v,state.threshold);return statItem(`${name} · RL min / 连续 EAB`,`${number(s.min,2)} dB @ ${number(s.frequency,2)} GHz / ${number(s.eab,3)} GHz`);}));
}
function exportOblique(format){
  if(!state.materials.length)return;const o=obliqueState,ds=$('oblique-export-scope').value==='grid'?state.thicknesses:[state.selected];
  const rows=[['Frequency_GHz','Thickness_mm','Incidence_angle_deg','RL_TE_dB','RL_TM_dB','Re_zin_TE_over_Z0TE','Im_zin_TE_over_Z0TE','Re_zin_TM_over_Z0TM','Im_zin_TM_over_Z0TM','Re_Gamma_TE','Im_Gamma_TE','Re_Gamma_TM','Im_Gamma_TM','Reflectance_TE','Reflectance_TM','Absorptance_TE','Absorptance_TM','c_m_per_s','RL_phase_coefficient_per_GHz_mm','Calculation_model']];
  for(const d of ds)for(const m of state.materials){const te=EM.atIncidence(m,d,o.angle,'TE',state.profile),tm=EM.atIncidence(m,d,o.angle,'TM',state.profile);rows.push([m.f,d,o.angle,te.rl,tm.rl,te.z.re,te.z.im,tm.z.re,tm.z.im,te.g.re,te.g.im,tm.g.re,tm.g.im,te.reflectance,tm.reflectance,te.absorptance,tm.absorptance,o.c,te.phaseCoefficient].map(v=>Number.isFinite(v)?v:''));rows.at(-1).push(te.model);}
  const scope=ds.length===1?`${state.selected}mm`:'all_thicknesses';
  saveBlob(new Blob(['\uFEFF'+Papa.unparse(rows,{delimiter:format==='txt'?'\t':',',newline:'\r\n'})],{type:format==='txt'?'text/plain;charset=utf-8':'text/csv;charset=utf-8'}),`${filename()}_oblique_${o.angle}deg_TE_TM_${scope}.${format}`);
}
