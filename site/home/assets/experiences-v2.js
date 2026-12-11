// Experiences overview: the inside-the-dome loop plays only while it is on screen.
;(()=>{
 const video=document.querySelector('.xp-dome-view video')
 if(!video)return
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let inView=false
 const sync=()=>{if(inView&&!document.hidden&&!reduced.matches)video.play().catch(()=>{});else video.pause()}
 new IntersectionObserver(([e])=>{inView=e.isIntersecting;sync()},{threshold:.1}).observe(video)
 document.addEventListener('visibilitychange',sync)
 reduced.addEventListener('change',sync)
})()
