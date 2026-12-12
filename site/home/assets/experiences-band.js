// Experiences band: the page pins one curved screen; as you scroll, the current experience is pulled
// off to the left (its text first, the video a beat behind) and the next one slides in from the right.
;(()=>{
 const band=document.querySelector('.xp-band')
 if(!band)return
 const slides=[...band.querySelectorAll('.xp-slide')],n=slides.length
 const copy=slides.map(s=>s.querySelector('.xp-slide-copy')),vids=slides.map(s=>s.querySelector('video'))
 const now=band.querySelector('.xp-band-now'),bar=band.querySelector('.xp-band-count')
 const links=[...document.querySelectorAll('.xp-onpage [data-go]')]
 const flat=matchMedia('(prefers-reduced-motion: reduce)')
 const load=v=>{if(v&&!v.src&&v.dataset.src){v.src=v.dataset.src;v.preload='auto'}}
 const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2
 let active=-1,raf=0,inView=false
 const updatePlayback=()=>{
  const shouldPlay=inView&&!flat.matches&&!document.hidden&&!navigator.connection?.saveData
  vids.forEach((v,k)=>{
   if(!v)return
   if(shouldPlay&&k===active){load(v);v.play().catch(()=>{})}
   else v.pause()
  })
 }
 const range=()=>{const r=band.getBoundingClientRect();return{top:r.top+scrollY,span:Math.max(1,band.offsetHeight-innerHeight)}}
 const setActive=i=>{
  if(i===active)return;active=i
  updatePlayback()
  if(now)now.textContent=String(i+1).padStart(2,'0')
  links.forEach((a,k)=>a.classList.toggle('is-on',k===i))
 }
 // the band moves a whole step at a time: once you scroll past the middle of a stretch the next experience
 // is pulled all the way in (never left half way), and scrolling back pulls the previous one back
 let shown=-1
 const place=i=>{
  slides.forEach((s,k)=>{
   const d=k-i,a=Math.abs(d)
   s.style.transform=`translate3d(${d*100}%,0,0)`
   s.style.visibility=a>1?'hidden':''
   s.inert=a>0
   if(copy[k]){copy[k].style.transform=`translate3d(${d*38}%,0,0)`;copy[k].style.opacity=a?'0':'1'}
   if(vids[k])vids[k].style.transform=`translate3d(${-d*9}%,0,0) scale(${1+a*.06})`
  })
 }
 const frame=()=>{
  raf=0
  if(flat.matches){
   slides.forEach((s,k)=>{
    s.style.transform='';s.style.visibility='';s.inert=false
    if(copy[k]){copy[k].style.transform='';copy[k].style.opacity=''}
    if(vids[k])vids[k].style.transform=''
   })
   shown=-1
   updatePlayback()
   return
  }
  const {top,span}=range(),t=Math.min(1,Math.max(0,(scrollY-top)/span))
  const i=Math.min(n-1,Math.max(0,Math.round(t*(n-1))))
  if(bar)bar.style.setProperty('--p',String(i/(n-1)))
  if(i!==shown){
   // the slides in between stay visible while they travel
   const from=shown<0?i:shown;shown=i
   slides.forEach((s,k)=>{if(k>=Math.min(from,i)-0&&k<=Math.max(from,i))s.style.visibility=''})
   place(i)
  }
  setActive(i)
 }
 const req=()=>{if(!raf)raf=requestAnimationFrame(frame)}
 addEventListener('scroll',req,{passive:true});addEventListener('resize',req);flat.addEventListener('change',req)
 new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;updatePlayback()},{threshold:.35}).observe(band.querySelector('.xp-band-frame'))
 // the links under the hero go to the matching experience on the band
 links.forEach(a=>a.addEventListener('click',e=>{
  if(flat.matches)return
  e.preventDefault();const {top,span}=range(),i=+a.dataset.go
  scrollTo({top:top+span*(i/(n-1)),behavior:'smooth'})
 }))
 if(location.hash){const i=slides.findIndex(s=>'#'+s.id===location.hash);if(i>0&&!flat.matches){const {top,span}=range();scrollTo(0,top+span*(i/(n-1)))}}
 document.addEventListener('visibilitychange',updatePlayback)
 flat.addEventListener('change',updatePlayback)
 frame()
})()
