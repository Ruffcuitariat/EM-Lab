/* Cubic XYZ trajectory: frequency, polarization loss, conduction loss. */
class LossSurface {
  constructor(host){
    this.host=host;this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#ffffff');
    this.renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));host.append(this.renderer.domElement);
    this.camera=new THREE.PerspectiveCamera(35,1,.1,100);
    this.controls=new THREE.OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=false;
    this.controls.minDistance=9;this.controls.maxDistance=32;this.controls.addEventListener('change',()=>this.render());
    this.raycaster=new THREE.Raycaster();this.raycaster.params.Points.threshold=.12;this.mouse=new THREE.Vector2();
    this.tip=document.createElement('div');this.tip.className='loss-tooltip';this.tip.hidden=true;host.append(this.tip);
    this.renderer.domElement.addEventListener('pointermove',e=>this.hover(e));this.renderer.domElement.addEventListener('pointerleave',()=>this.tip.hidden=true);
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);this.reset();
  }
  reset(){this.camera.position.set(12,10,14);this.controls.target.set(0,3,0);this.controls.update();this.render();}
  render(){this.renderer.render(this.scene,this.camera);}
  resize(){const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.zoom=Math.min(1,this.camera.aspect);this.camera.updateProjectionMatrix();this.render();}
  clear(){if(!this.group)return;this.scene.remove(this.group);this.group.traverse(o=>{o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose();}});this.tip.hidden=true;}
  label(text,x,y,z,size=.2){
    const c=document.createElement('canvas');c.width=768;c.height=100;const ctx=c.getContext('2d');ctx.font='65px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#52695d';ctx.fillText(text,384,50);
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false}));sprite.scale.set(size*10,size*1.3,1);sprite.position.set(x,y,z);this.group.add(sprite);
  }
  segments(points,color='#dce4df'){
    const line=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p))),new THREE.LineBasicMaterial({color}));this.group.add(line);return line;
  }
  trajectory(points,colorValues,projection=false){
    const geometry=new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p)));
    const colors=colorValues.flatMap(v=>ChartColors.sample(this.palette.stops,Number.isFinite(v)?v:0));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.dispose();
    const line=createPlotLine(points.map(p=>new THREE.Vector3(...p)),this.lineWidth,'#ffffff',projection?.45:1,colorValues.map(v=>ChartColors.sample(this.palette.stops,Number.isFinite(v)?v:0)));
    if(projection)this.projections.add(line);else this.group.add(line);return line;
  }
  update(result,projection,lineWidth=1.8){
    this.clear();this.lineWidth=lineWidth;this.result=result;this.palette=ChartColors.current();this.group=new THREE.Group();this.scene.add(this.group);this.projections=new THREE.Group();this.group.add(this.projections);
    this.bounds={width:6,height:6,depth:6};
    const all=result.rows,indexes=all.length<=2400?all.map((_,i)=>i):Array.from({length:2400},(_,i)=>Math.round(i*(all.length-1)/2399));
    this.rows=indexes.map(i=>all[i]);const rows=this.rows;
    const range=key=>{let min=0,max=0;for(const r of all){min=Math.min(min,r[key]);max=Math.max(max,r[key]);}if(max===min)max=min+1;const pad=(max-min)*.06;return [min<0?min-pad:0,max+pad];};
    const f=[all[0].f,all.at(-1).f],p=range('polarization'),c=range('conduction');this.ranges={frequency:f,polarization:p,conduction:c};
    const x=v=>-3+6*(v-f[0])/(f[1]-f[0]),y=v=>6*(v-c[0])/(c[1]-c[0]),z=v=>3-6*(v-p[0])/(p[1]-p[0]);
    const points=rows.map(r=>[x(r.f),y(r.conduction),z(r.polarization)]),fractions=rows.map(r=>r.conductionFraction);
    const edges=[];for(const a of [-3,3])for(const b of [-3,3]){edges.push([a,0,b],[a,6,b]);edges.push([-3,(a+3),b],[3,(a+3),b]);edges.push([b,(a+3),-3],[b,(a+3),3]);}
    this.segments(edges,'#96a79d');
    for(let i=0;i<=4;i++){
      const t=i/4,xx=-3+6*t,yy=6*t,zz=3-6*t;
      this.segments([[xx,0,3],[xx,0,-3],[xx,0,-3],[xx,6,-3],[-3,yy,-3],[3,yy,-3],[-3,0,zz],[3,0,zz]]);
      const fmt=v=>Math.abs(v)>0&&(Math.abs(v)<.01||Math.abs(v)>=1e4)?v.toExponential(1):Number(v.toPrecision(3)).toString();
      this.label(fmt(f[0]+t*(f[1]-f[0])),xx,-.28,3.12,.2);
      this.label(fmt(c[0]+t*(c[1]-c[0])),-3.45,yy,3.1,.2);
      this.label(fmt(p[0]+t*(p[1]-p[0])),3.4,-.1,zz,.2);
    }
    this.label('Frequency (GHz)',0,-.7,3.5,.26);this.label('Polarization loss',3.6,-.55,-.1,.26);this.label('Conduction loss',-3.1,6.5,3,.26);
    this.trajectory(points,fractions);
    this.trajectory(points.map(p=>[p[0],.015,p[2]]),fractions,true);
    this.trajectory(points.map(p=>[p[0],p[1],-2.985]),fractions,true);
    this.trajectory(points.map(p=>[-2.985,p[1],p[2]]),fractions,true);
    const geo=new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p)));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(fractions.flatMap(v=>ChartColors.sample(this.palette.stops,Number.isFinite(v)?v:0)),3));
    this.dots=new THREE.Points(geo,new THREE.PointsMaterial({size:.09,vertexColors:true,sizeAttenuation:true}));this.group.add(this.dots);
    this.setProjection(projection);this.resize();
  }
  setProjection(value){if(this.projections)this.projections.visible=value;this.render();}
  hover(event){
    if(!this.dots)return;const rect=this.renderer.domElement.getBoundingClientRect();this.mouse.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);this.raycaster.setFromCamera(this.mouse,this.camera);
    const hits=this.raycaster.intersectObject(this.dots);if(!hits.length){this.tip.hidden=true;return;}
    const r=this.rows[hits[0].index];this.tip.textContent=`${r.f.toPrecision(4)} GHz · εp″ ${r.polarization.toPrecision(4)} · εc″ ${r.conduction.toPrecision(4)}`;
    this.tip.style.left=Math.max(4,Math.min(event.clientX-rect.left+10,rect.width-260))+'px';this.tip.style.top=Math.max(4,event.clientY-rect.top-36)+'px';this.tip.hidden=false;
  }
  download(name){
    this.render();const original=this.renderer.domElement,canvas=document.createElement('canvas');canvas.width=original.width;canvas.height=original.height;const ctx=canvas.getContext('2d');ctx.drawImage(original,0,0);
    const s=canvas.width/original.clientWidth;ctx.font=`${10*s}px Arial`;ctx.fillStyle='#52695d';ctx.fillText('Conduction fraction',18*s,22*s);
    const gradient=ctx.createLinearGradient(18*s,0,150*s,0);this.palette.stops.forEach(([t,c])=>gradient.addColorStop(t,c));ctx.fillStyle=gradient;ctx.fillRect(18*s,30*s,132*s,8*s);ctx.fillStyle='#52695d';ctx.fillText('0',18*s,52*s);ctx.fillText('1',145*s,52*s);
    ctx.fillText(this.result.mode==='fit'?(this.result.model==='cole-cole'?'Cole-Cole fit + sigma':this.result.resonanceTerms?'Debye-Lorentz fit + sigma':'Debye fit + sigma'):'Given sigma: residual polarization',18*s,canvas.height-14*s);
    const a=document.createElement('a');a.href=canvas.toDataURL('image/png');a.download=name+'.png';a.click();
  }
}
