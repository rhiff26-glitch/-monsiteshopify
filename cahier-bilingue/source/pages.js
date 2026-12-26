// Met en page l'intérieur (verso vide) et la face avant de la couverture, en 8,5 x 11 pouces
const {chromium}=require('playwright'),fs=require('fs'),W=process.argv[2],OUT=__dirname+'/..';
const star=(x,y,r)=>`<path d="M${Array.from({length:10},(_,i)=>{const a=i*Math.PI/5-Math.PI/2,q=i%2?r*.48:r;return (x+Math.cos(a)*q).toFixed(1)+' '+(y+Math.sin(a)*q).toFixed(1)}).join('L')}Z"/>`;
const cloud=(x,y,s=1)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M-60 25a26 26 0 0 1 4-51a36 36 0 0 1 66-12a28 28 0 0 1 44 20a22 22 0 0 1 2 43Z"/>`;
const sun=(x,y)=>Array.from({length:10},(_,i)=>`<path d="M-8 -50L0 -74L8 -50Z" transform="translate(${x} ${y}) rotate(${i*36})"/>`).join('')+`<circle cx="${x}" cy="${y}" r="42"/>`;
const flower=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-4 20V92H4V20Z"/><path d="M4 74q26 -4 32 -30q-28 0 -32 30Z"/>${[0,72,144,216,288].map(a=>`<circle r="16" cy="-21" transform="rotate(${a})"/>`).join('')}<circle r="13"/></g>`;
const tree=(x,y)=>`<path d="M${x-13} ${y}V${y-85}H${x+13}V${y}Z"/><path d="M${x-50} ${y-75}a34 34 0 0 1 -4 -62a42 42 0 0 1 54 -58a42 42 0 0 1 54 58a34 34 0 0 1 -4 62Z"/>`;
const ground=(y)=>`<path d="M58 ${y+30}Q230 ${y-22} 408 ${y}T758 ${y+14}V880H58Z"/>`;
const P=[
{m:'chat',a:['le chat','el gato'],box:[218,300,420,520],bg:ground(740)+flower(120,650,1.15)+`<circle cx="692" cy="790" r="46"/><path d="M650 772Q692 802 734 772M650 808Q692 778 734 808" fill="none"/>`,l:[[122,570,'la fleur','la flor'],[692,698,'la balle','la pelota']]},
{m:'voiture',a:['la voiture','el coche'],box:[118,400,580,430],bg:sun(150,340)+cloud(640,345,1.15)+`<path d="M58 730H758M58 880H758" /><path d="M90 852h90v12h-90zM270 852h90v12h-90zM450 852h90v12h-90zM630 852h90v12h-90z"/>`,l:[[290,322,'le soleil','el sol'],[640,415,'le nuage','la nube']]},
{m:'chateau',a:['le château','el castillo'],box:[178,280,440,560],bg:ground(735)+tree(116,770)+tree(700,765)+cloud(130,345,.95)+cloud(690,325,.9),l:[[126,415,'le nuage','la nube'],[694,815,"l'arbre",'el árbol']]},
{m:'fusee',a:['la fusée','el cohete'],box:[238,280,350,590],bg:`<path d="M160 290a78 78 0 1 0 62 126a64 64 0 1 1 -62 -126Z"/>`+star(650,340,44)+star(112,610,30)+star(700,600,34)+star(196,790,38)+star(610,800,28)+star(560,300,18),l:[[140,480,'la lune','la luna'],[664,425,"l'étoile",'la estrella']]},
{m:'dino',a:['le dinosaure','el dinosaurio'],box:[138,390,560,450],bg:`<path d="M70 760L190 440Q225 462 262 440L400 760Z"/><path d="M190 440q8 46 22 44q8 -2 12 26q10 0 12 -30q18 -2 26 -40"/>`+cloud(226,372,1.1)+ground(735)+flower(706,690,1),l:[[108,410,'le volcan','el volcán'],[706,608,'la fleur','la flor']]}];
const F=n=>fs.readFileSync(`${W}/font/package/files/fredoka-latin-${n}-normal.woff2`).toString('base64');
const css=`@font-face{font-family:F;font-weight:500;src:url(data:font/woff2;base64,${F(500)})}@font-face{font-family:F;font-weight:600;src:url(data:font/woff2;base64,${F(600)})}
@page{size:8.5in 11in;margin:0}*{margin:0}svg{display:block;width:8.5in;height:11in;break-after:page;font-family:F}svg:last-child{break-after:auto}`;
const page=p=>`<svg viewBox="0 0 816 1056">
<g font-weight="600" font-size="${p.a[0].length>11?74:84}" text-anchor="middle" fill="#fff" stroke="#000" stroke-width="7" stroke-linejoin="round" paint-order="stroke"><text x="408" y="130">${p.a[0]}</text><text x="408" y="226">${p.a[1]}</text></g>
<g fill="#fff" stroke="#000" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">${p.bg}</g>
<image href="${p.m}.png" x="${p.box[0]}" y="${p.box[1]}" width="${p.box[2]}" height="${p.box[3]}" preserveAspectRatio="xMidYMax"/>
<g font-size="21" font-weight="500" text-anchor="middle" stroke="#fff" stroke-width="7" stroke-linejoin="round" paint-order="stroke">${p.l.map(([x,y,f,e])=>`<text x="${x}" y="${y}">${f}</text><text x="${x}" y="${y+25}">${e}</text>`).join('')}</g>
<g fill="none" stroke="#000" stroke-width="1.5"><path d="M58 990H388M428 990H758"/><path d="M58 947H388M428 947H758" stroke-dasharray="5 6" stroke="#888"/></g>
<g font-weight="500" font-size="60" text-anchor="middle" fill="#d4d4d4"><text x="223" y="990">${p.a[0].split(' ')[1]}</text><text x="593" y="990">${p.a[1].split(' ')[1]}</text></g></svg>`;
const img=(m,x,y,w,h)=>`<image href="${m}-c.png" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax"/>`;
const cover=`<svg viewBox="0 0 816 1056"><rect width="816" height="1056" fill="#3cc4c6"/>
<g fill="#fff" opacity=".9">${cloud(110,470,1.1)}${cloud(720,440,1.2)}</g><path d="M0 800Q210 700 420 760T816 730V1056H0Z" fill="#ffd23f"/><path d="M0 960Q300 900 816 965V1056H0Z" fill="#f4b41a"/>
${img('chateau',20,430,270,370)}${img('fusee',560,400,220,400)}${img('dino',36,730,300,240)}${img('voiture',500,760,290,210)}${img('chat',248,440,330,500)}
<g text-anchor="middle" font-weight="600" fill="#10252b"><text x="408" y="128" font-size="80">Mon coloriage</text><text x="408" y="212" font-size="80">bilingue</text>
<text x="408" y="282" font-size="42" fill="#fff" stroke="#10252b" stroke-width="9" stroke-linejoin="round" paint-order="stroke">Mi libro bilingüe para colorear</text>
<text x="408" y="345" font-size="32">français – español</text><text x="408" y="1016" font-size="34">3-7 ans / años</text></g></svg>`;
(async()=>{const b=await chromium.launch();
await Promise.all([['interieur',P.map(page).join('<svg viewBox="0 0 816 1056"></svg>')+'<svg viewBox="0 0 816 1056"></svg>'],['couverture',cover]].map(async([n,s])=>{
 fs.writeFileSync(`${W}/${n}.html`,`<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><title>${n}</title><style>${css}</style><body>${s}</body></html>`);
 const p=await b.newPage();await p.goto(`file://${W}/${n}.html`);await p.evaluate(()=>document.fonts.ready);await p.pdf({path:`${OUT}/echantillon-${n}.pdf`,preferCSSPageSize:true,printBackground:true});}));
await b.close()})();
