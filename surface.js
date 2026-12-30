/* Cylinder segments give consistent 3D line thickness across WebGL implementations. */
function createPlotLine(points,width,color,opacity=1,vertexColors=null){
  const material=new THREE.MeshBasicMaterial({color:vertexColors?'#ffffff':color,transparent:opacity<1,opacity});
  const line=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,8),material,Math.max(0,points.length-1));
  const up=new THREE.Vector3(0,1,0),dummy=new THREE.Object3D(),direction=new THREE.Vector3();
  for(let i=0;i<points.length-1;i++){
    const a=points[i],b=points[i+1];direction.subVectors(b,a);const length=direction.length();
    dummy.position.copy(a).add(b).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(up,length?direction.multiplyScalar(1/length):up);dummy.scale.set(width*.009,length,width*.009);dummy.updateMatrix();line.setMatrixAt(i,dummy.matrix);
    if(vertexColors)line.setColorAt(i,new THREE.Color(...vertexColors[i]));
  }
  line.instanceMatrix.needsUpdate=true;if(line.instanceColor)line.instanceColor.needsUpdate=true;return line;
}
/* Three.js surface and its frequency/thickness projection share the same RL grid. */
class RLSurface {
  constructor(container,options={}) {
    this.host=container;this.viewScale=options.viewScale||1;this.tip=options.tooltip||document.getElementById('surface-tooltip');this.scaleLabels=options.labels||document.getElementById('scale-labels');this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#ffffff');
    this.renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));container.append(this.renderer.domElement);
    this.camera=new THREE.PerspectiveCamera(35,1,.1,100);this.controls=new THREE.OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=false;this.controls.minDistance=8;this.controls.maxDistance=27;this.controls.maxPolarAngle=Math.PI*.49;this.controls.addEventListener('change',()=>this.render());
    this.raycaster=new THREE.Raycaster();this.mouse=new THREE.Vector2();this.reset();
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(container);
    this.renderer.domElement.addEventListener('pointermove',e=>this.hover(e));this.renderer.domElement.addEventListener('pointerleave',()=>this.tip.hidden=true);
  }
  reset(){this.camera.position.set(11,10,13);this.controls.target.set(0,3,0);this.controls.update();this.render();}
  resize(){const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.zoom=Math.min(1,this.camera.aspect/1.2)*this.viewScale;this.camera.updateProjectionMatrix();this.render();}
  render(){this.renderer.render(this.scene,this.camera);}
  clear(){if(!this.group)return;this.scene.remove(this.group);this.group.traverse(o=>{o.geometry?.dispose();if(o.material){const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>{m.map?.dispose();m.dispose();});}});}
  color(v){return ChartColors.sample(this.palette.stops,v/this.floor);}
  label(text,x,y,z,size=.18,color='#63786c'){const canvas=document.createElement('canvas');canvas.width=768;canvas.height=100;const c=canvas.getContext('2d');c.font='65px Arial';c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(text,384,50);const texture=new THREE.CanvasTexture(canvas);const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false,transparent:true}));sprite.scale.set(size*10,size*1.3,1);sprite.position.set(x,y,z);this.group.add(sprite);}
  lines(points,color='#dce5df',opacity=1){const g=new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p)));const m=new THREE.LineBasicMaterial({color,transparent:opacity<1,opacity});const line=new THREE.LineSegments(g,m);this.group.add(line);return line;}
  update(frequencies,thicknesses,grid,selected,projection){
    this.palette=ChartColors.current();this.f=frequencies;this.d=thicknesses;this.grid=grid;this.clear();this.group=new THREE.Group();this.scene.add(this.group);
    let minimum=0;grid.forEach(row=>row.forEach(v=>{if(Number.isFinite(v))minimum=Math.min(minimum,v);}));this.floor=Math.min(-30,Math.floor(minimum/10)*10-5);
    this.bounds={width:6.6,height:6.6,depth:6.6};
    this.x=f=>-3.3+6.6*(f-frequencies[0])/(frequencies.at(-1)-frequencies[0]||1);this.z=d=>3.3-6.6*(d-thicknesses[0])/(thicknesses.at(-1)-thicknesses[0]||1);this.y=v=>6.6*(Math.max(this.floor,v)-this.floor)/-this.floor;
    const nx=frequencies.length,ny=thicknesses.length,positions=[],colors=[],indices=[],floorPositions=[];
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const v=Number.isFinite(grid[j][i])?grid[j][i]:0;positions.push(this.x(frequencies[i]),this.y(v),this.z(thicknesses[j]));floorPositions.push(this.x(frequencies[i]),.025,this.z(thicknesses[j]));colors.push(...this.color(v));}
    for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){if(![grid[j][i],grid[j][i+1],grid[j+1][i],grid[j+1][i+1]].every(Number.isFinite))continue;const p=j*nx+i;indices.push(p,p+nx,p+1,p+1,p+nx,p+nx+1);}
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();
    this.surface=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));this.group.add(this.surface);
    const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(floorPositions,3));pg.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));pg.setIndex(indices);this.projection=new THREE.Mesh(pg,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));this.group.add(this.projection);this.projection.visible=projection;
    const axis=[[-3.3,0,3.3],[3.3,0,3.3],[-3.3,0,3.3],[-3.3,6.6,3.3],[-3.3,0,3.3],[-3.3,0,-3.3],[3.3,0,3.3],[3.3,0,-3.3],[-3.3,0,-3.3],[3.3,0,-3.3],[-3.3,6.6,3.3],[-3.3,6.6,-3.3],[-3.3,0,-3.3],[-3.3,6.6,-3.3],[-3.3,6.6,-3.3],[3.3,6.6,-3.3],[3.3,0,-3.3],[3.3,6.6,-3.3]];this.lines(axis,'#8d9e93');
    for(let v=0;v>=this.floor;v-=10){const y=this.y(v);this.lines([[-3.3,y,3.3],[-3.42,y,3.3],[-3.3,y,3.3],[-3.3,y,-3.3],[-3.3,y,-3.3],[3.3,y,-3.3]],'#e2e9e4');this.label(String(v),-3.65,y,3.33,.17);}
    for(let i=0;i<=4;i++){const f=frequencies[0]+(frequencies.at(-1)-frequencies[0])*i/4,x=this.x(f);this.lines([[x,0,3.3],[x,-.1,3.3]],'#839b8a');this.label(f.toFixed(1),x,-.27,3.4,.18);}
    for(let i=0;i<=4;i++){const d=thicknesses[0]+(thicknesses.at(-1)-thicknesses[0])*i/4,z=this.z(d);this.lines([[3.3,0,z],[3.43,0,z]],'#839b8a');this.label(d.toFixed(1),3.65,-.08,z,.18);}
    this.label('Frequency (GHz)',0,-.65,3.8,.22);this.label('Thickness (mm)',4.03,-.4,0,.22);this.label('RL (dB)',-3.9,6.95,3.3,.23);
    // Trace the threshold crossings on the floor, using linear interpolation per cell edge.
    const contours=[];const threshold=Number(document.getElementById('threshold').value);
    for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
      const corners=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],hits=[];
      for(let e=0;e<4;e++){const a=corners[e],b=corners[(e+1)%4],va=grid[a[1]][a[0]],vb=grid[b[1]][b[0]];if(Number.isFinite(va)&&Number.isFinite(vb)&&(va<threshold)!==(vb<threshold)){const t=(threshold-va)/(vb-va);hits.push([this.x(frequencies[a[0]])+t*(this.x(frequencies[b[0]])-this.x(frequencies[a[0]])),.055,this.z(thicknesses[a[1]])+t*(this.z(thicknesses[b[1]])-this.z(thicknesses[a[1]]))]);}}
      if(hits.length===2)contours.push(...hits);else if(hits.length===4)contours.push(hits[0],hits[1],hits[2],hits[3]);
    }
    this.contour=this.lines(contours,'#586358',.85);this.contour.visible=projection;
    this.scaleLabels.replaceChildren(...Array.from({length:5},(_,i)=>{const s=document.createElement('span');s.textContent=(this.floor*i/4).toFixed(0);return s;}));this.select(selected);this.resize();
  }
  select(d){if(!this.group)return;if(this.slice){this.group.remove(this.slice);this.slice.geometry.dispose();this.slice.material.dispose();}let j=this.d.reduce((a,v,i)=>Math.abs(v-d)<Math.abs(this.d[a]-d)?i:a,0);const points=this.f.map((f,i)=>new THREE.Vector3(this.x(f),this.y(this.grid[j][i])+.025,this.z(this.d[j])));this.slice=createPlotLine(points,Number(document.getElementById('line-width')?.value)||1.8,this.palette.lines[0]);this.group.add(this.slice);this.render();}
  setProjection(value){if(this.projection)this.projection.visible=value;if(this.contour)this.contour.visible=value;this.render();}
  hover(event){if(!this.surface)return;const r=this.renderer.domElement.getBoundingClientRect();this.mouse.set((event.clientX-r.left)/r.width*2-1,-(event.clientY-r.top)/r.height*2+1);this.raycaster.setFromCamera(this.mouse,this.camera);const hit=this.raycaster.intersectObject(this.surface)[0];if(!hit){this.tip.hidden=true;return;}const frequency=this.f[0]+(hit.point.x+3.3)/6.6*(this.f.at(-1)-this.f[0]),thickness=this.d[0]+(3.3-hit.point.z)/6.6*(this.d.at(-1)-this.d[0]);const i=this.f.reduce((best,v,index)=>Math.abs(v-frequency)<Math.abs(this.f[best]-frequency)?index:best,0),j=this.d.reduce((best,v,index)=>Math.abs(v-thickness)<Math.abs(this.d[best]-thickness)?index:best,0);this.tip.textContent=`${this.f[i].toFixed(3)} GHz · ${this.d[j].toFixed(2)} mm · ${this.grid[j][i].toFixed(2)} dB`;this.tip.style.left=Math.max(4,Math.min(event.clientX-r.left+12,r.width-240))+'px';this.tip.style.top=Math.max(8,event.clientY-r.top-40)+'px';this.tip.hidden=false;}
  download(name){this.render();const original=this.renderer.domElement;const canvas=document.createElement('canvas');canvas.width=original.width;canvas.height=original.height;const c=canvas.getContext('2d');c.drawImage(original,0,0);if(this.caption){c.font=`${12*canvas.width/original.clientWidth}px Arial`;c.fillStyle='#53695b';c.fillText(this.caption,18*canvas.width/original.clientWidth,24*canvas.width/original.clientWidth);}const scale=canvas.width/original.clientWidth;c.font=`${11*scale}px Arial`;c.fillStyle='#53695b';c.fillText('RL (dB)',canvas.width-72*scale,25*scale);const gradient=c.createLinearGradient(0,40*scale,0,220*scale);this.palette.stops.forEach(([t,color])=>gradient.addColorStop(t,color));c.fillStyle=gradient;c.fillRect(canvas.width-65*scale,40*scale,10*scale,180*scale);for(let i=0;i<5;i++){c.fillStyle='#53695b';c.fillText((this.floor*i/4).toFixed(0),canvas.width-48*scale,(44+i*45)*scale);}const a=document.createElement('a');a.download=name+'.png';a.href=canvas.toDataURL('image/png');a.click();}
}
