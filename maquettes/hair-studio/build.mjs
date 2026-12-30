import {build} from 'esbuild';
import {readFileSync as r, writeFileSync as w} from 'node:fs';
const b64 = p => r(p).toString('base64');
const font = n => `data:font/woff2;base64,${b64(`node_modules/@fontsource-variable/${n}/files/${n}-latin-wght-normal.woff2`)}`;
const js = (await build({entryPoints:['src/main.js'],bundle:true,minify:true,write:false,format:'iife',legalComments:'none'})).outputFiles[0].text;
w('index.html', r('src/index.html','utf8')
  .replace(/%FONT:(\w+)%/g, (_, n) => font(n))
  .replace(/%FOTO:([\w-]+)%/g, (_, n) => `data:image/webp;base64,${b64(`fotos/${n}.webp`)}`)
  .replace(/%POSTER:(\w+)%/g, (_, n) => `data:image/webp;base64,${b64(`videos/${n}.webp`)}`)
  .replace('%VIDEOS%', () => JSON.stringify(Object.fromEntries(['violeta','rubio','trenzas'].map(n => [n, b64(`videos/${n}.mp4`)]))))
  .replace('%JS%', () => js.replaceAll('</script', '<\\/script')));
