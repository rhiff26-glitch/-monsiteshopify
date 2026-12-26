// Rend les modèles du jeu : carte des parties + normales (pour le trait) et version couleur (couverture)
// Usage : node rendu.js <dossier de travail contenant three.min.js>
const {chromium}=require('playwright'),fs=require('fs'),W=process.argv[2];
let h=fs.readFileSync(__dirname+'/../../coloriage-3d/index.html','utf8');
h=h.replace('for(const id in MODELS){tint(id);thumb(id)}','window.X={T,scene,groups,only,table,plate,inkMat,MODELS};$&').replace(/https:\/\/cdnjs[^"]+/,'three.min.js');
fs.writeFileSync(W+'/jeu.html',h);
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']}),p=await b.newPage();
await p.route('https://**',r=>r.abort());await p.goto('file://'+W+'/jeu.html');
const views={chat:-.25,voiture:-.6,chateau:-.35,fusee:-.3,dino:-.45,licorne:-.5};
for(const id in views)for(const mode of ['id','nor','col']){
 const d=await p.evaluate(([id,yaw,mode])=>{const {T,scene,groups,only,table,plate,inkMat}=X,N=mode==='col'?3600:4400;
  const R=window.RR||(window.RR=new T.WebGLRenderer({alpha:true,antialias:false,preserveDrawingBuffer:true}));R.setSize(N,N,false);
  only(id);plate.visible=false;table.rotation.y=yaw;table.scale.set(1,1,1);const g=groups[id],keep=[];
  const pal=['#e63946','#ffd60a','#6cc5ff','#ff8c2b','#90d743','#c59bff','#ff70b5','#2ec4b6'];
  let n=0;g.children.forEach(m=>{keep.push([m,m.material,m.visible]);
   if(m.material===inkMat){m.visible=mode==='col';return}
   const f=m.userData.fixed,white=f&&m.material.color.r>.9;n++;
   if(mode==='id')m.material=new T.MeshBasicMaterial({color:new T.Color((f?(white?252:250):n*2)/255,0,0)});
   else if(mode==='nor')m.material=new T.MeshNormalMaterial();
   else if(!f){m.material=m.material.clone();m.material.color.set(pal[(n*3+id.length)%8])}});
  const c=new T.PerspectiveCamera(24,1,.1,60);c.position.set(0,4.6,14.5);c.lookAt(0,2.1,0);R.render(scene,c);
  const u=R.domElement.toDataURL();keep.forEach(([m,a,v])=>{m.material=a;m.visible=v});return u},[id,views[id],mode]);
 fs.writeFileSync(`${W}/${id}-${mode}.png`,Buffer.from(d.split(',')[1],'base64'))}
await b.close()})();
