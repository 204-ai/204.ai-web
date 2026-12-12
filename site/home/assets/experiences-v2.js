// Experiences overview: the inside-the-dome loop plays only while it is on screen.
;(()=>{
 const video=document.querySelector('.xp-dome-view video')
 if(!video)return
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let inView=false
 const sync=()=>{
  if(!inView||document.hidden||reduced.matches||navigator.connection?.saveData){video.pause();return}
  if(!video.hasAttribute('src'))video.src=video.dataset.src
  video.play().catch(()=>{})
 }
 new IntersectionObserver(([e])=>{inView=e.isIntersecting;sync()},{threshold:.1}).observe(video)
 document.addEventListener('visibilitychange',sync)
 reduced.addEventListener('change',sync)
})()
