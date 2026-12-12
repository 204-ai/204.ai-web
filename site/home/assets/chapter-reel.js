document.querySelectorAll('[data-chapter-reel]').forEach(hero => {
  const video = hero.querySelector('video')
  const toggle = hero.querySelector('.chapter-reel-toggle')
  const sound = hero.querySelector('.hero-audio-toggle')
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const small = matchMedia('(max-width: 620px)')
  let inView = false
  let preference = null

  function sync() {
    const playing = !video.paused
    hero.classList.toggle('reel-playing', playing)
    toggle.textContent = playing ? 'Ⅱ' : '▶'
    toggle.setAttribute('aria-label', playing ? 'Pause background reel' : 'Play background reel')
  }

  function update() {
    const autoplay = !small.matches && !still.matches && !navigator.connection?.saveData
    if (document.hidden || !inView || !(preference ?? autoplay)) {
      video.pause()
      return
    }
    if (!video.hasAttribute('src')) video.src = video.dataset.reelSrc
    video.play().catch(sync)
  }

  toggle.addEventListener('click', () => {
    preference = video.paused
    update()
  })
  sound.addEventListener('click', () => {
    video.muted = !video.muted
    sound.setAttribute('aria-pressed', String(!video.muted))
    sound.title = video.muted ? 'Turn sound on' : 'Turn sound off'
    if (!video.muted && video.paused) {
      preference = true
      update()
    }
  })
  for (const event of ['playing', 'pause', 'error']) video.addEventListener(event, sync)
  document.addEventListener('visibilitychange', update)
  for (const media of [still, small]) media.addEventListener('change', update)
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    update()
  }, {threshold: 0.15}).observe(hero)
})

const reel = document.querySelector('#production-overview')
document.querySelectorAll('a[href="#production-overview"]').forEach(link => {
  link.addEventListener('click', () => { reel.open = true })
})

// Clicking the top video (anywhere except its text links and buttons) opens the full video in a popup, with sound.
;(()=>{
 const heroes=[...document.querySelectorAll('[data-chapter-reel]')]
 if(!heroes.length)return
 let box,player,last
 const close=()=>{if(!box)return;player.pause();player.removeAttribute('src');player.load();box.hidden=true;document.documentElement.style.overflow='';last&&last.focus&&last.focus()}
 const open=(src,title)=>{
  if(!box){
   box=document.createElement('div');box.className='reel-pop';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-modal','true')
   box.innerHTML='<div class="reel-pop-inner"><video controls playsinline></video><button type="button" class="reel-pop-close" aria-label="Close video">×</button></div>'
   document.body.appendChild(box);player=box.querySelector('video')
   box.addEventListener('click',e=>{if(e.target===box)close()})
   box.querySelector('.reel-pop-close').addEventListener('click',close)
   addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden)close()})
  }
  last=document.activeElement;box.setAttribute('aria-label',title);player.src=src;player.muted=false;box.hidden=false
  document.documentElement.style.overflow='hidden';player.play().catch(()=>{});box.querySelector('.reel-pop-close').focus()
 }
 heroes.forEach(hero=>{
  const v=hero.querySelector('video'),src=hero.dataset.fullSrc||v?.dataset.reelSrc||v?.currentSrc
  if(!src)return
  hero.classList.add('reel-can-open')
  const title=(hero.querySelector('h1')?.textContent||'Video').trim()
  const btn=document.createElement('button');btn.type='button';btn.className='chapter-reel-full';btn.innerHTML='<span aria-hidden="true">▶</span> Full video'
  hero.querySelector('.chapter-reel-controls')?.prepend(btn)
  btn.addEventListener('click',e=>{e.stopPropagation();open(src,title)})
  hero.addEventListener('click',e=>{if(e.target.closest('a,button,input,label')||String(getSelection()).length)return;open(src,title)})
 })
})()
