(function (root) {
  'use strict';
  const palettes = {
    reference: {name:'蓝红',stops:[[0,'#489bb7'],[.43,'#ffe7c5'],[1,'#fa7075']],lines:['#277762','#e77e68','#497fa0','#a99834']},
    viridis: {name:'Viridis',stops:[[0,'#440154'],[.25,'#3b528b'],[.5,'#21918c'],[.75,'#5ec962'],[1,'#fde725']],lines:['#3b528b','#21918c','#75ac30','#85469b']},
    cividis: {name:'Cividis',stops:[[0,'#00224e'],[.25,'#434e6c'],[.5,'#7d7c78'],[.75,'#bcae6c'],[1,'#fee838']],lines:['#224b77','#a08828','#72716b','#867caa']},
    plasma: {name:'Plasma',stops:[[0,'#0d0887'],[.25,'#7e03a8'],[.5,'#cc4778'],[.75,'#f89540'],[1,'#f0f921']],lines:['#7506a6','#cb4778','#d57d26','#4b63b8']},
    turbo: {name:'Turbo',stops:[[0,'#30123b'],[.17,'#466be3'],[.33,'#1bcfd4'],[.5,'#a4fc3c'],[.67,'#f9ba38'],[.83,'#e3440a'],[1,'#7a0403']],lines:['#3465d5','#dc5921','#279681','#a38e17']},
    coolwarm: {name:'冷暖',stops:[[0,'#3b4cc0'],[.25,'#8db0fe'],[.5,'#dddddd'],[.75,'#f4987a'],[1,'#b40426']],lines:['#3b4cc0','#ba3045','#258e8c','#a68125']},
    spectral: {name:'光谱',stops:[[0,'#5e4fa2'],[.2,'#3288bd'],[.4,'#abdda4'],[.5,'#ffffbf'],[.6,'#fee08b'],[.8,'#f46d43'],[1,'#9e0142']],lines:['#5e4fa2','#e0643f','#218f89','#a7801e']},
    gray: {name:'灰阶',stops:[[0,'#f2f2f2'],[.5,'#969696'],[1,'#161616']],lines:['#222222','#777777','#aaaaaa','#505050']}
  };
  let selected='reference',reverse=false;
  function current(){const source=palettes[selected];return {...source,stops:reverse?source.stops.map(([t,c])=>[1-t,c]).reverse():source.stops.map(s=>[...s]),lines:reverse?[...source.lines].reverse():[...source.lines]};}
  function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));}
  function sample(stops,value){const t=Math.max(0,Math.min(1,value));let i=0;while(i<stops.length-2&&t>stops[i+1][0])i++;const [a,ac]=stops[i],[b,bc]=stops[i+1],q=(t-a)/(b-a),left=rgb(ac),right=rgb(bc);return left.map((v,j)=>(v+(right[j]-v)*q)/255);}
  function gradient(stops,direction='to right'){return `linear-gradient(${direction}, ${stops.map(([t,c])=>`${c} ${t*100}%`).join(', ')})`;}
  function set(id,flipped=false){selected=Object.prototype.hasOwnProperty.call(palettes,id)?id:'reference';reverse=Boolean(flipped);return current();}
  root.ChartColors={palettes,current,set,sample,gradient,rgb};
})(window);
