// Package the approved static chapters alongside the React case/service routes.
// Code/images/fonts use a versioned directory; large MP4s keep individual content hashes.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync, statSync, existsSync } from 'node:fs'
import { dirname, extname, join, relative, resolve, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { siteHeader, siteFooter } from '../src/lib/site-shell.ts'
import { GA_ID } from '../src/lib/analytics.ts'
import { buildContent, servicePath } from '../src/data/content.ts'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),source=join(root,'site'),dist=join(root,'dist')
const base=process.env.VITE_BASE||'/',siteUrl=(process.env.SITE_URL||'https://studio204-web.web.app').replace(/\/$/,'')
const readContent=name=>JSON.parse(readFileSync(join(root,'content',name+'.json'),'utf8'))
const content=buildContent({studio:readContent('studio'),services:readContent('services'),works:readContent('works'),people:readContent('people'),redirects:readContent('redirects')})
const chapterRoutes={ 'home/index.html':'', 'home/productions.html':'productions/classic/', 'home/experiences.html':'experiences/', 'home/services.html':'services/', 'home/archives.html':'archives/', 'home/alan-watts.html':'work/alan-watts/', 'home/ciurlionis.html':'work/m-k-ciurlionis-trail-of-angels/', 'home/our-work.html':'our-work/classic/', 'home/our-work-loop.html':'our-work/', 'home/dimination.html':'productions/dimination/', 'home/working-title.html':'productions/working-title-animation/', 'home/productions-tv.html':'productions/', 'home/experiences-classic.html':'experiences/classic/', 'home/experiences-sections.html':'experiences/sections/', 'home/experiences-dome.html':'experiences/dome/' }
for(const entry of readdirSync(join(source,'home/artworks')).filter(name=>name.endsWith('.html'))){
 chapterRoutes['home/artworks/'+entry]='artworks/'+entry.slice(0,-5)+'/'
}
const escape=s=>s.replaceAll('&','&amp;').replaceAll('\"','&quot;').replaceAll('<','&lt;')
const hash=data=>createHash('sha256').update(data).digest('hex').slice(0,12)
function walk(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(dir,e.name)):[join(dir,e.name)])}
const sourceFiles=walk(source).filter(f=>!f.endsWith('.md')).sort()
const digest=hash(Buffer.concat(sourceFiles.map(f=>Buffer.concat([Buffer.from(relative(source,f)),readFileSync(f)]))))
const files=sourceFiles.filter(f=>!f.endsWith('.partial.html'))
const chapterPartials=Object.fromEntries(['alan-watts-films','dome-experience','archive-research','archive-article','archive-slides'].map(name=>[name,readFileSync(join(source,'home',name+'.partial.html'),'utf8')]))
const bundle=`assets/site-${digest}`
const urls=new Map()
for(const file of files){
 const rel=relative(source,file).replaceAll('\\','/'),ext=extname(file)
 if(ext==='.html')urls.set(file,base+(rel in chapterRoutes?chapterRoutes[rel]+'index.html':rel))
 else if(ext==='.mp4')urls.set(file,base+`media/site/${rel.replace(/\.mp4$/,'').replaceAll('/','-')}-${hash(readFileSync(file))}.mp4`)
 else urls.set(file,base+`${bundle}/${rel}`)
}

// Lazy chapter images get the pipeline's smaller renditions, so the browser only downloads the size it shows.
const mediaDir=join(root,'public/media'),webpWidths=new Map()
function webpWidth(file){
 if(webpWidths.has(file))return webpWidths.get(file)
 let w=0
 try{
  const b=readFileSync(file),kind=b.toString('ascii',12,16)
  if(kind==='VP8 ')w=b.readUInt16LE(26)&0x3fff
  else if(kind==='VP8L')w=1+(((b[22]&0x3f)<<8)|b[21])
  else if(kind==='VP8X')w=1+b.readUIntLE(24,3)
 }catch{w=0}
 webpWidths.set(file,w);return w
}
function responsiveImages(text){
 return text.replace(/<img\b[^>]*>/g,tag=>{
  if(/\ssrcset=/.test(tag)||!/\sloading="lazy"/.test(tag))return tag
  const m=tag.match(/\ssrc="\/media\/([\w.-]+?)\.(webp|jpe?g|png)"/);if(!m)return tag
  const [,name,ext]=m,set=[]
  for(const r of [320,500,800]){const f=join(mediaDir,`${name}-p-${r}.webp`),w=existsSync(f)&&webpWidth(f);if(w)set.push(`${base}media/${name}-p-${r}.webp ${w}w`)}
  const own=ext==='webp'?webpWidth(join(mediaDir,`${name}.webp`)):0
  if(set.length<2||!own)return tag
  set.push(`${base}media/${name}.${ext} ${own}w`)
  return tag.replace(/<img\b/,`<img srcset="${set.join(', ')}" sizes="auto, (max-width: 700px) 100vw, 50vw"`)
 })
}
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
function transform(text,file){
 if(file.endsWith('.html'))text=responsiveImages(text)
 const rel=relative(source,file).replaceAll('\\','/'),group=rel.startsWith('home/')?'home':'sentient-studio'
 const docDir=rel.includes('/presentation/')?join(source,'sentient-studio/presentation'):join(source,group)
 const refDir=file.endsWith('.css')?dirname(file):docDir
 for(const target of files){
  const ref=relative(refDir,target).replaceAll('\\','/'),url=urls.get(target)
  for(const variant of [ref,'./'+ref])text=text.replace(new RegExp(`(["'\x60])${esc(variant)}(?=[#?"'\x60])`,'g'),(_,quote)=>quote+url)
 }
 // Dynamic thumbnail templates use the same versioned asset directory.
 text=text.replace(/(["'`])assets\//g,`$1${base}${bundle}/${group}/assets/`)
 // Static chapter links must select generated route directories on any static host.
 text=text.replace(/(["'`])(\/(?:productions|experiences|technology|archives|artworks|our-work|work|services|about|contact|makers)(?:\/[^"'`?#\s]*)?)(?=[?#"'`])/g,(_,quote,path)=>quote+(path.endsWith('/')||/\.[a-z0-9]+$/i.test(path)?path:path+'/'))
 // Root-relative navigation/media stay valid for both Firebase and the retained GH Pages build.
 if(base!=='/')text=text.replace(/(["'`])\/(favicon\.svg|media|productions|experiences|technology|archives|artworks|our-work|work|services|about|contact|makers|sentient-studio)(?=[\/\?#"'`])/g,`$1${base}$2`).replace(/(href=["'])\/(#|["'])/g,`$1${base}$2`)
 if(/127\.0\.0\.1|localhost|\/Users\//.test(text))throw Error(`Local path leaked into public chapter ${rel}`)
 return text
}
const bridge=urls.get(join(source,'home/assets/review-navigation.js'))
const headingInkCss=urls.get(join(source,'home/assets/heading-ink.css'))
const headingInkJs=urls.get(join(source,'home/assets/heading-ink.js'))
const headerScroll=urls.get(join(source,'home/assets/site-header-scroll.js'))
const headingEffects=`<link rel="stylesheet" href="${headingInkCss}"><script defer src="${headingInkJs}"></script>`
const siteEffects=headingEffects+`<script defer src="${headerScroll}"></script>`
// Standalone pages use the tag's automatic page_view. React tracks its routes separately.
const chapterAnalytics = `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', '${GA_ID}');
</script>`
for(const file of walk(dist).filter(f=>f.endsWith('.html'))){
 let html=readFileSync(file,'utf8');if(html.includes('http-equiv="refresh"'))continue
 const effects=html.includes('id="root"')?headingEffects:''
 html=html.replace('</head>',`<meta name="204-site-base" content="${base}"><script src="${bridge}"></script>${effects}</head>`)
 writeFileSync(file,html)
}
copyFileSync(join(dist,'index.html'),join(dist,'app-shell.html'))
for(const file of files){
 const url=urls.get(file),target=join(dist,url.slice(base.length));mkdirSync(dirname(target),{recursive:true})
 if(/\.(html|css|js|json|svg)$/.test(file)){
  const raw=readFileSync(file,'utf8')
  let text=transform(file.endsWith('.html')?raw.replace(/<!-- site:([a-z-]+) -->/g,(marker,name)=>chapterPartials[name]??marker):raw,file)
  if(file.endsWith('.html')){
   const rel=relative(source,file).replaceAll('\\','/'),route=chapterRoutes[rel]
   if(route!==undefined){
    const navigationRoute=route.startsWith('artworks/')?'services/':route==='archives/'||route.startsWith('work/')?'productions/':route
    text=text.replace('<!-- site:header -->',siteHeader(base,content.studio,navigationRoute)).replace('<!-- site:footer -->',siteFooter(base,content.studio))
    if(route==='')text=text.replace('<!-- site:mission -->',escape(content.studio.copy.home.who))
    text=text.replace(/<!-- site:services:(content|interactive) -->/g,(_,pillar)=>{
     const title=pillar==='content'?'Production services':'Experience services'
     const heading=route==='services/'?'h3':'h2'
     const allServices=route==='services/'?'':`<a href="${base}services/#services">All services ↗</a>`
     if(route==='services/'||route==='productions/'||route==='productions/classic/'){
      // Art & Tech page: tall columns, grey until hovered, then the colour image wipes up (Figma 112:822)
      const order=pillar==='content'?['branded','archival','artistic','fashion','immersive']:null
      const list=order?order.map(id=>content.pillars[pillar].find(s=>s.id===id)).filter(Boolean).concat(content.pillars[pillar].filter(s=>!order.includes(s.id))):content.pillars[pillar]
      const arrow='<i class="svc-arrow" aria-hidden="true"><svg viewBox="0 0 42 42" fill="none"><circle cx="21" cy="21" r="20.6" stroke="currentColor" stroke-width=".8"/><path d="M13.5 28.5 28.5 13.5M28.6 25.2V13.4H16.8" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/></svg></i>'
      const cols=list.map((service,k)=>{
       const src=base+service.img.slice(1)
       const imgs=`<span class="svc-media" aria-hidden="true"><img class="svc-grey" src="${src}" width="623" height="934" alt="" loading="lazy" decoding="async"><img class="svc-colour" src="${src}" width="623" height="934" alt="" loading="eager" decoding="async"></span>`
       return `<a class="svc-col" style="--i:${k}" href="${base}${servicePath(service).slice(1)}/">${imgs}<span class="svc-text"><span class="svc-row"><strong>${escape(service.label)}</strong>${arrow}</span><small>${escape(service.desc.replace(/\n/g,' '))}</small></span></a>`
      }).join('')
      return (route==='services/'?`<p class="svc-kicker">// ${title}</p>`:'')+`<div class="svc-cols">${cols}</div>`
     }
     const services=content.pillars[pillar].map(service=>{
      const thumbnail=urls.get(join(source,'home/assets/service-thumbnails',service.id+'.webp'))
      const image=thumbnail?`<img class="chapter-service-thumb" src="${thumbnail}" width="420" height="168" alt="" loading="lazy" decoding="async">`:''
      const description=escape(service.desc.replace(/\n/g,' '))
      return `<a href="${base}${servicePath(service).slice(1)}/">${image}<span class="chapter-service-copy"><strong>${escape(service.label)}</strong><small>${description}</small></span><span aria-hidden="true">↗</span></a>`
     }).join('')
     return `<div class="chapter-services-head"><${heading}>${title}</${heading}>${allServices}</div><div class="chapter-services-list">${services}</div>`
    })
   }
   if(rel==='sentient-studio/index.html'){
    text=text.replace(/<header[\s\S]*?<\/header>/,siteHeader(base,content.studio,'experiences/')).replace(/<footer>[\s\S]*?<\/footer>/,siteFooter(base,content.studio))
    text=text.replace('</head>',`<link rel="stylesheet" href="${urls.get(join(source,'home/assets/site-shell.css'))}"></head>`)
   }
   if(route!==undefined||rel==='sentient-studio/index.html'){
    text=text.replace('</head>',siteEffects+chapterAnalytics+'</head>')
    const title=text.match(/<title>([\s\S]*?)<\/title>/)[1],desc=text.match(/<meta name="description" content="([^"]*)"/)[1]
    const canonical=siteUrl+'/'+(route??'sentient-studio/')
    const image=siteUrl+'/media/204white-p-800.jpg'
    text=text.replace('</head>',`<meta name="204-site-base" content="${base}"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${desc}"><meta property="og:type" content="website"><meta property="og:image" content="${image}"><meta property="og:url" content="${canonical}"><meta name="twitter:card" content="summary_large_image"><link rel="canonical" href="${canonical}"></head>`)
    // Shell assets come from the same source as the catalog; prefix their media URLs too.
    if(base!=='/')text=text.replace(/(["'])\/media\//g,`$1${base}media/`)
   }
  }
  writeFileSync(target,text)
 }else copyFileSync(file,target)
}
// All work (/work/) is the horizontal-scroll Our Work page too.
mkdirSync(join(dist,'work'),{recursive:true});copyFileSync(join(dist,'our-work/index.html'),join(dist,'work/index.html'))
// Include the new physical-space page in the generated sitemap; chapter anchors share /.
const sitemap=join(dist,'sitemap.xml')
try{
 let xml=readFileSync(sitemap,'utf8')
 for(const route of Object.values(chapterRoutes).filter(route=>route.startsWith('work/'))){
  xml=xml.replace(`<loc>${siteUrl}/${route.slice(0,-1)}</loc>`,`<loc>${siteUrl}/${route}</loc>`)
 }
 const chapterUrls=['productions/','experiences/','archives/','sentient-studio/',...Object.values(chapterRoutes).filter(route=>route.startsWith('artworks/'))]
 xml=xml.replace('</urlset>',chapterUrls.map(path=>`<url><loc>${siteUrl}/${path}</loc></url>`).join('')+'</urlset>')
 writeFileSync(sitemap,xml)
}catch{/* SITE_URL may be intentionally absent in a local build. */}
const all=walk(dist),bytes=all.reduce((n,f)=>n+statSync(f).size,0)
if(bytes>256*1024*1024)throw Error(`Deployment exceeds the 256 MiB release budget: ${bytes}`)
for(const f of files)if(f.endsWith('.mp4')&&statSync(f).size>10*1024*1024)throw Error(`Chapter video exceeds 10 MiB: ${relative(source,f)}`)
writeFileSync(join(dist,'release.json'),JSON.stringify({format:1,chapterVersion:digest,sourceCommit:process.env.GITHUB_SHA||null,files:all.length,bytes},null,2)+'\n')
console.log(`curated build: ${digest}, ${(bytes/1e6).toFixed(1)} MB, ${all.length} files; home + Productions + Experiences + Services + Archives + Sentient Studio + catalog`)
