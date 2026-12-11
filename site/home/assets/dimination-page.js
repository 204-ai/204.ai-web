/* Dimination page: arrival zoom on scroll, section reveals, and the three games
   (family of Dimi, sketch → scene peel, find Dimi) laid out one after another. */
;(()=>{
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches

 /* ---- arrival: scrolling drives into town (zoom + fade), then the page opens ---- */
 const arrival=document.querySelector('[data-dimi-arrival]')
 if(arrival){
  const stage=arrival.querySelector('.dimi-arrival-stage')
  let ticking=false
  /* scrolling drives the car into Dunbrae: the first 80% of the section scrubs through the clip,
     the last 20% zooms through the windscreen into the page */
  const drive=arrival.querySelector('[data-dimi-drive]')
  let want=0,shown=0,raf=0
  const seek=()=>{raf=0;if(!drive||!drive.duration)return
   shown+=(want-shown)*.35
   if(Math.abs(want-shown)<.004)shown=want
   const t=shown*(drive.duration-.05)
   if(Math.abs(drive.currentTime-t)>.015&&!drive.seeking)drive.currentTime=t
   if(shown!==want)raf=requestAnimationFrame(seek)}
  const update=()=>{
   ticking=false
   const pinned=getComputedStyle(stage).position==='sticky'
   let p
   if(pinned){const span=arrival.offsetHeight-stage.offsetHeight;p=Math.min(1,Math.max(0,-arrival.getBoundingClientRect().top/Math.max(1,span)))}
   else{p=Math.min(.8,Math.max(0,scrollY/Math.max(1,arrival.offsetHeight*.9))*.8)}  /* tall screens: the clip plays as the frame scrolls by, no zoom */
   const z=Math.max(0,(p-.8)/.2)
   stage.style.setProperty('--p',z.toFixed(4))
   document.body.classList.toggle('dimi-arrived',p>.97)
   want=Math.min(1,p/.8)
   if(!raf)raf=requestAnimationFrame(seek)
  }
  if(drive){
   /* the whole clip is loaded up front so every frame can be reached while scrolling */
   const src=drive.getAttribute('src')
   fetch(src).then(r=>r.ok?r.blob():Promise.reject()).then(b=>{drive.src=URL.createObjectURL(b)}).catch(()=>{})
   drive.addEventListener('seeked',()=>{if(!raf)raf=requestAnimationFrame(seek)})
   drive.addEventListener('loadeddata',()=>{arrival.classList.add('is-playing');if(reduce)drive.currentTime=Math.max(0,drive.duration-.05);else update()},{once:false})
  }
  if(!reduce){addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(update)}},{passive:true});addEventListener('resize',update);update()}
  else document.body.classList.add('dimi-arrived')
 }

 /* ---- "See full film": go to the film and start it ---- */
 const filmLink=document.querySelector('[data-play-film]')
 filmLink?.addEventListener('click',e=>{
  const film=document.querySelector('#dimination-film');if(!film)return
  e.preventDefault();film.scrollIntoView({behavior:reduce?'auto':'smooth',block:'center'})
  setTimeout(()=>film.querySelector('[data-youtube-play]')?.click(),reduce?0:700)
 })
 /* ---- the wide still settles as it scrolls into view ---- */
 const still=document.querySelector('.dimi-film .screen')
 if(still&&!reduce){let t=false;const f=()=>{t=false;const r=still.getBoundingClientRect();const p=Math.min(1,Math.max(0,(innerHeight-r.top)/(innerHeight+r.height*.5)));still.style.setProperty('--fp',p.toFixed(3))};addEventListener('scroll',()=>{if(!t){t=true;requestAnimationFrame(f)}},{passive:true});f()}

 /* ---- reveals ---- */
 const reveal=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('is-in');reveal.unobserve(e.target)}}),{rootMargin:'0px 0px -12% 0px'})
 document.querySelectorAll('[data-dimi-reveal]').forEach(el=>reveal.observe(el))

 /* ---- lazy SVG artwork ---- */
 const games=document.querySelector('.dimi-page main')
 const artworkObserver=new IntersectionObserver(([entry])=>{
  if(!entry.isIntersecting)return
  for(const image of games.querySelectorAll('svg image[data-src]'))image.setAttribute('href',image.dataset.src)
  artworkObserver.disconnect()
 },{rootMargin:'400px'})
 artworkObserver.observe(document.querySelector('#family-hover'))

 /* ---- game 1: a family of Dimi ---- */
 const family=document.querySelector('#family-hover'),familyHint=document.querySelector('#family-hint')
 const familyHeads=family.querySelectorAll('[data-family-head]')
 const familyProgress=document.querySelector('#family-progress')
 const revealed=new Set()
 let hintTimer,familyVisible=false
 const scheduleHint=(delay=4000)=>{
  clearTimeout(hintTimer);familyHint.hidden=true
  if(familyVisible&&!family.querySelector('.is-revealed'))hintTimer=setTimeout(()=>{familyHint.hidden=false},delay)
 }
 const next=sel=>{const el=document.querySelector(sel);if(el)el.scrollIntoView({behavior:reduce?'auto':'smooth',block:'center'})}
 new IntersectionObserver(es=>{familyVisible=es[0].isIntersecting;scheduleHint(1500)},{threshold:.35}).observe(family)
 familyHeads.forEach(head=>{
  const layer=family.querySelector('[data-face-layer="'+head.dataset.familyHead+'"]')
  let hovering=false,focused=false,tapped=false,timer
  const sync=()=>{
   const shown=hovering||focused||tapped
   layer.classList.toggle('is-revealed',shown)
   head.classList.toggle('is-active',shown)
   if(shown&&!revealed.has(head)){
    revealed.add(head)
    const done=revealed.size===familyHeads.length
    familyProgress.textContent=done?'All faces revealed. Up next: Sketch → scene.':`${revealed.size} / ${familyHeads.length} faces revealed`
    if(done){document.querySelector('#dunbrae-making-of')?.classList.add('is-unlocked');setTimeout(()=>next('#dunbrae-compare'),1800)}
   }
   scheduleHint()
  }
  head.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'){hovering=true;sync()}})
  head.addEventListener('pointerleave',()=>{hovering=false;sync()})
  head.addEventListener('focus',()=>{focused=head.matches(':focus-visible');sync()})
  head.addEventListener('blur',()=>{focused=false;sync()})
  head.addEventListener('click',()=>{clearTimeout(timer);tapped=true;sync();timer=setTimeout(()=>{tapped=false;sync()},400)})
 })

 /* ---- game 2: when the peeled shot ends, move on to the cups ---- */
 const peel=document.querySelector('#dunbrae-compare')
 peel?.querySelector('video')?.addEventListener('ended',()=>{if(peel.classList.contains('is-open'))next('#find-dimi .street-cup-board')})

 /* ---- game 3: find Dimi ---- */
 const cups=Array.from(document.querySelectorAll('[data-street-cup]'))
 const cupReplay=document.querySelector('#street-cup-replay')
 const cupProgress=document.querySelector('#street-cup-progress')
 const portraits=[
  {name:'Dimi',src:'assets/street-faces.webp',width:1000,height:558,crop:'424 73 244 244'},
  {name:'Fictional decoy',src:'assets/family-countryside-before.webp',width:1000,height:1336,crop:'411 192 180 180'},
  {name:'Fictional decoy',src:'assets/family-countryside-before.webp',width:1000,height:1336,crop:'552 329 190 190'},
  {name:'Fictional decoy',src:'assets/family-countryside-before.webp',width:1000,height:1336,crop:'260 204 185 185'},
  {name:'Fictional decoy',src:'assets/family-countryside-before.webp',width:1000,height:1336,crop:'227 370 183 183'},
 ]
 let dimiCup=-1,lineup=[]
 const shuffle=()=>{
  const free=cups.map((_,i)=>i).filter(i=>i!==dimiCup)
  dimiCup=free[Math.floor(Math.random()*free.length)]
  const decoys=portraits.slice(1)
  lineup=cups.map((_,i)=>i===dimiCup?portraits[0]:decoys.splice(Math.floor(Math.random()*decoys.length),1)[0])
  cups.forEach((cup,i)=>{delete cup.dataset.result;cup.removeAttribute('aria-disabled');cup.setAttribute('aria-label',`Lift cup ${i+1}`);cup.querySelector('.street-cup-portrait').setAttribute('hidden','')})
  cupReplay.hidden=true;cupProgress.textContent=''
 }
 cups.forEach((cup,pick)=>cup.addEventListener('click',()=>{
  if(cup.hasAttribute('aria-disabled'))return
  cups.forEach((choice,i)=>{
   const face=lineup[i],portrait=choice.querySelector('.street-cup-portrait'),image=portrait.querySelector('image')
   portrait.setAttribute('viewBox',face.crop);image.setAttribute('href',face.src);image.setAttribute('width',face.width);image.setAttribute('height',face.height)
   portrait.removeAttribute('hidden')
   choice.dataset.result=i===dimiCup?'dimi':i===pick?'miss':'decoy'
   choice.setAttribute('aria-label',`Cup ${i+1}: ${face.name}`);choice.setAttribute('aria-disabled','true')
  })
  cupProgress.textContent=pick===dimiCup?'You found Dimi.':`Dimi was under cup ${dimiCup+1}.`
  cupReplay.hidden=false
 }))
 cupReplay.addEventListener('click',()=>{
  shuffle();cupProgress.textContent='Cups shuffled. Pick again.';cups[0].focus({preventScroll:true})
  if(reduce)return
  cups.forEach((cup,i)=>{const d=i===1?-1:1-i;cup.querySelector('.street-cup-shell').animate([{transform:'translate(0,0) rotate(0)'},{transform:`translate(${d*28}%,-15%) rotate(${d*12}deg)`},{transform:'translate(0,0) rotate(0)'}],{duration:360,delay:i*55,easing:'ease-in-out'})})
 })
 shuffle()
})()
