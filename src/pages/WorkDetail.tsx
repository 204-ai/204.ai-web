import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CaseFrames } from '../components/case/CaseFrames'
import { VideoLightbox } from '../components/case/VideoLightbox'
import { ChatCloser } from '../components/ui/ChatCloser'
import { Pill } from '../components/ui/Pill'
import { Rich } from '../components/ui/Rich'
import { TitleCard } from '../components/ui/TitleCard'
import { describe, type Work } from '../data/content'
import { CONTENT } from '../data/studio'
import { useAmbientVideo, usePauseWhenHidden } from '../hooks/useAmbientVideo'
import { useHead } from '../hooks/useHead'
import { trackVideoOpen } from '../lib/analytics'
import { caseChapters } from '../lib/caseChapters'
import { imgDims } from '../lib/dims'
import { rendition } from '../lib/media'
import { NotFound } from './NotFound'
import styles from './WorkDetail.module.css'

const DOT = ' \u00a0·\u00a0 ' // prototype: `{year} &nbsp;·&nbsp; {kind}`
const CHAPTERS = ['Brief', 'Idea', 'The moment']

/** /work/:slug — unknown slugs fall through to redirects, then 404 (NotFound owns the head then). */
/** client logos keep an even visual weight: wide marks get shorter, square ones taller */
function logoSize(src: string): CSSProperties {
  const d = imgDims(src)
  const ar = d.width && d.height ? d.width / d.height : 3
  const h = Math.round(Math.min(84, Math.max(28, Math.sqrt(5200 / ar))))
  return { height: `calc(${h} * var(--px))` }
}

function ArtistLinks({ name }: { name: string }) {
  const links = CONTENT.studio.artistLinks?.[name]
  if (!links?.length) return null
  return (
    <span className={styles.artistLinks}>
      {links.map((l) => (
        <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">
          {l.label} <span aria-hidden="true">↗</span>
        </a>
      ))}
    </span>
  )
}

export function WorkDetail() {
  const { slug } = useParams()
  const { works } = CONTENT
  const i = works.findIndex((w) => w.slug === slug)
  if (i < 0) return <NotFound />
  // keyed: a new case starts with a closed lightbox and a fresh clip
  return <CasePage key={works[i].slug} work={works[i]} index={i} />
}

/** v2 case page (prototype CasePage) */
function CasePage({ work: w, index: i }: { work: Work; index: number }) {
  const { works, studio } = CONTENT
  /* a short line under each Up next title, like "Magic Mirror × Hulaween" on Experiences */
  const shortLine = (n: (typeof works)[number]) => {
    const kind = CONTENT.services.find((x) => x.id === n.practices[0])?.label
    const who = n.client && n.client !== '—' ? n.client.replace(/ × /g, ' & ') : ''
    return [kind, who].filter(Boolean).join(' × ') || n.note
  }
  useHead(`${w.title} · Work`, describe.case(w), w.media?.still)
  const [reel, setReel] = useState<string | null>(null)
  const closeReel = useCallback(() => setReel(null), [])
  const ambient = useAmbientVideo()
  const clipRef = useRef<HTMLVideoElement>(null)
  const clip = ambient ? w.media?.video?.mp4 : undefined
  usePauseWhenHidden(clipRef, Boolean(clip))

  const still = w.media?.still
  /* the muted film behind the hero only shows once YouTube says it is playing, so a blocked embed leaves the still in place */
  const ytRef = useRef<HTMLIFrameElement>(null)
  const [ytOn, setYtOn] = useState(false)
  useEffect(() => {
    setYtOn(false)
    const onMsg = (e: MessageEvent) => {
      if (!/youtube(-nocookie)?\.com$/.test(new URL(e.origin).hostname) || e.source !== ytRef.current?.contentWindow) return
      try {
        const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data
        if (d?.info?.playerState === 1 || (d?.event === 'onStateChange' && d.info === 1)) setYtOn(true)
      } catch {
        /* not a player message */
      }
    }
    addEventListener('message', onMsg)
    return () => removeEventListener('message', onMsg)
  }, [w.slug])
  const [yt, ...moreReels] = w.youtube ?? []
  const body = Array.isArray(w.body) ? w.body : w.body ? [w.body] : [w.note]
  const open = (id: string) => {
    setReel(id)
    trackVideoOpen(w.title, id)
  }
  const next = [1, 2, 3].map((k) => works[(i + k) % works.length]).filter((x, k, a) => x && x !== w && a.indexOf(x) === k)
  const story = w.story
  const isCase = Boolean(w.caseStudy)
  const chapters = isCase ? caseChapters(body) : []
  const gallery = w.gallery ?? []
  // the long layout shows two photos beside "the moment"; the frames strip gets the rest
  const momentImgs = isCase ? (story?.momentImages ?? (gallery.length >= 5 ? gallery.slice(0, 2) : [])) : []
  const frames = gallery.filter((g) => !momentImgs.includes(g))
  const page = useRef<HTMLDivElement>(null)
  useReveal(page)

  return (
    <div className="v2" ref={page}>
      <section className={styles.hero}>
        {still && (
          <img
            className={styles.bg}
            src={rendition(still, 800)}
            srcSet={`${rendition(still, 800)} 800w, ${still} 1920w`}
            sizes="100vw"
            {...imgDims(still)}
            alt=""
            fetchPriority="high"
            style={w.media?.focus ? { objectPosition: w.media.focus } : undefined}
          />
        )}
        {clip && (
          <video
            key={clip}
            ref={clipRef}
            className={styles.clip}
            src={clip}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            style={w.media?.focus ? { objectPosition: w.media.focus } : undefined}
          />
        )}
        {!clip && yt && ambient && (
          /* no short clip of our own: the film itself plays muted behind the title; a click opens it with sound */
          <iframe
            key={yt}
            ref={ytRef}
            className={`${styles.ytBg} ${ytOn ? styles.ytOn : ''}`}
            onLoad={() => ytRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: yt }), '*')}
            src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&mute=1&loop=1&playlist=${yt}&controls=0&disablekb=1&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`}
            title=""
            aria-hidden="true"
            tabIndex={-1}
            allow="autoplay; encrypted-media"
          />
        )}
        <div className={styles.scrim} />
        {yt && (
          <button type="button" className={styles.play} onClick={() => open(yt)} aria-label={`Play ${w.title} with sound`}>
            <span className={styles.circ}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </button>
        )}
        <div className={styles.metas}>
          <div className={styles.metaTl}>
            {w.year}
            {DOT}
            {w.format}
            {yt && (
              <>
                {DOT}click to play with sound
              </>
            )}
          </div>
          <div className={styles.metaTr}>{`// ${w.note}`}</div>
        </div>
        <div className={styles.titleWrap}>
          <span className={styles.kicker}>Case study</span>
          <h1 className={styles.title}>
            <span>{w.title}</span>
          </h1>
        </div>
      </section>

      <section className={`${styles.meta} ${isCase ? styles.metaStory : ''}`}>
        <div className={styles.left} data-reveal>
          {w.client && w.client !== '—' && (
          <div className={styles.row}>
            <span className={styles.lab}>Client</span>
            <span className={styles.val}>
              {w.logo && (
                <img
                  className={styles.logo}
                  src={rendition(w.logo, 320)}
                  {...imgDims(w.logo)}
                  style={logoSize(w.logo)}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                  onLoad={(e) => {
                    e.currentTarget.style.display = ''
                  }}
                />
              )}
              {w.client}
            </span>
          </div>
          )}
          <div className={styles.row}>
            <span className={styles.lab}>Format</span>
            <span className={styles.val}>
              {w.format}
              {!w.date && ` · ${w.year}`}
            </span>
          </div>
          <div className={styles.row}>
            <span className={styles.lab}>Direction</span>
            <span className={styles.val}>
              {studio.name} · {studio.suffix}
            </span>
          </div>
          {w.products && (
            <div className={styles.row}>
              <span className={styles.lab}>Products used</span>
              <span className={styles.val}>{w.products}</span>
            </div>
          )}
          {w.date && (
            <div className={styles.row}>
              <span className={styles.lab}>Date</span>
              <span className={styles.val}>{w.date}</span>
            </div>
          )}
          {w.place && (
            <div className={styles.row}>
              <span className={styles.lab}>Place</span>
              <span className={styles.val}>{w.place}</span>
            </div>
          )}
        </div>
        {isCase ? (
          <div className={styles.side} data-reveal>
            {story?.stats && (
              <div className={styles.stats}>
                {story.stats.map((st) => (
                  <div key={st.label} className={styles.stat}>
                    <span className={styles.statN}>{st.n}</span>
                    <span className={styles.lab}>{st.label}</span>
                  </div>
                ))}
              </div>
            )}
            {w.lede && (
              <blockquote className={styles.quote}>
                <p>{w.lede}</p>
              </blockquote>
            )}
          </div>
        ) : (
        <div className={styles.body} data-reveal>
          {body.map((p, k) => (
            <p key={k}>
              <Rich text={p} />
            </p>
          ))}
          {moreReels.length > 0 && (
            <div className={styles.reels}>
              {moreReels.map((id, k) => (
                <Pill key={id} sm onClick={() => open(id)}>
                  Play reel {String(k + 2).padStart(2, '0')}
                </Pill>
              ))}
            </div>
          )}
          {w.credits && w.credits.length > 0 && (
            <div className={styles.credits}>
              <div className={styles.creditsLab}>Artists involved</div>
              {w.credits.map((c) => (
                <div key={c.name} className={styles.crow}>
                  <span className={styles.n}>{c.name}<ArtistLinks name={c.name} /></span>
                  <span className={styles.r}>{c.role}</span>
                  {c.handle && <span className={styles.h}>{c.handle}</span>}
                </div>
              ))}
            </div>
          )}
          {w.collab && (
            <div className={styles.collab}>
              <span className={styles.collabLab}>{w.collab.label}</span>
              <span className={styles.who}>{w.collab.name}<ArtistLinks name={w.collab.name} /></span>
            </div>
          )}
        </div>
        )}
      </section>

      {isCase && (
        <section className={styles.chapters}>
          {chapters.map((paras, k) => (
            <div key={k} className={`${styles.chapter} ${k === 1 ? styles.chapterRight : ''}`} data-reveal>
              <span className={styles.chapN}>{String(k + 1).padStart(2, '0')}</span>
              <span className={styles.lab}>{CHAPTERS[k]}</span>
              <div className={styles.chapText}>
                {paras.map((p, j) => (
                  <p key={j}>
                    <Rich text={p} />
                  </p>
                ))}
              </div>
            </div>
          ))}
          {momentImgs.length > 0 && (
            <div className={styles.momentImgs} data-reveal>
              {momentImgs.map((src) => {
                /* each photo gets width in proportion to its shape, so the row shares one height and every photo shows whole */
                const d = imgDims(src)
                const ar = d.width && d.height ? d.width / d.height : 1.5
                return (
                  <img key={src} src={rendition(src, 800)} srcSet={`${rendition(src, 800)} 800w, ${src} 1600w`} sizes="50vw" {...d} alt="" loading="lazy" decoding="async" style={{ flexGrow: ar, aspectRatio: String(ar) }} />
                )
              })}
            </div>
          )}
          {moreReels.length > 0 && (
            <div className={`${styles.reels} ${styles.caseReels}`} data-reveal>
              {moreReels.map((id, k) => (
                <Pill key={id} sm onClick={() => open(id)}>
                  Play reel {String(k + 2).padStart(2, '0')}
                </Pill>
              ))}
            </div>
          )}
        </section>
      )}

      {frames.length > 0 && (
        <>
          <TitleCard chapter={isCase ? '04. // chapter' : '01. // chapter'} name="The frames" tail={'tight crops\nhard contrast'} />
          <CaseFrames srcs={frames} ratios={frames.map((f) => {
            const d = imgDims(f)
            return d.width && d.height ? d.width / d.height : 0
          })} />
        </>
      )}

      {isCase && ((w.credits && w.credits.length > 0) || w.collab) && (
        <section className={styles.creditList} data-reveal>
          <span className={styles.lab}>Credits</span>
          <div>
            {w.credits && w.credits.length > 0 && (
              <div className={styles.credits}>
                <div className={styles.creditsLab}>Artists involved</div>
                {w.credits.map((c) => (
                  <div key={c.name} className={styles.crow}>
                    <span className={styles.n}>{c.name}<ArtistLinks name={c.name} /></span>
                    <span className={styles.r}>{c.role}</span>
                    {c.handle && <span className={styles.h}>{c.handle}</span>}
                  </div>
                ))}
              </div>
            )}
            {w.collab && (
              <div className={styles.collab}>
                <span className={styles.collabLab}>{w.collab.label}</span>
                <span className={styles.who}>{w.collab.name}<ArtistLinks name={w.collab.name} /></span>
              </div>
            )}
          </div>
        </section>
      )}

      <section className={styles.next} aria-labelledby="up-next-title">
        <div className={styles.upHead}>
          <h2 className={styles.upNextH} id="up-next-title">Up next</h2>
          <Pill to="/work">Explore other works</Pill>
        </div>
        <div className={styles.upGrid}>
          {next.map((n) => (
            <Link key={n.slug} className={styles.upCard} to={`/work/${n.slug}`}>
              {n.media?.still ? (
                <img
                  className={styles.upImg}
                  src={rendition(n.media.still, 800)}
                  srcSet={`${rendition(n.media.still, 500)} 500w, ${rendition(n.media.still, 800)} 800w, ${n.media.still} 1920w`}
                  sizes="(max-width: 700px) 100vw, 34vw"
                  {...imgDims(n.media.still)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <span className={styles.upImg} />
              )}
              <span className={styles.upShade} aria-hidden="true" />
              <span className={styles.upText}>
                <strong>{n.title}</strong>
                <span>{shortLine(n)}</span>
              </span>
              <span className={styles.upArrow} aria-hidden="true">
                <svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="17.5" /><path d="M12 24 24 12M24.1 21.2V11.9H14.8" /></svg>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <ChatCloser copy={studio.copy.closer} />

      {reel && <VideoLightbox youtubeId={reel} title={w.title} meta={`${w.year} · ${w.format}`} onClose={closeReel} />}
    </div>
  )
}

/** fades sections in as they scroll into view ([data-reveal] → .is-in) */
function useReveal(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const els = root.current?.querySelectorAll<HTMLElement>('[data-reveal]') ?? []
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            e.target.classList.add('is-in')
            io.unobserve(e.target)
          }
      },
      { rootMargin: '0px 0px -12% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [root])
}
