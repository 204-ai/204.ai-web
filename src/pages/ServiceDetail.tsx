import { Link, useParams } from 'react-router-dom'
import { ServiceReel } from '../components/service/ServiceReel'
import { CurtainStage, LightStage, MapStage, RunwayStage, StillsStrip } from '../components/service/ServiceStage'
import { LiveStage } from '../components/service/LiveStage'
import { InstallGenerator } from '../components/service/InstallGenerator'
import { BoothSections, BoothStage, MirrorSections, MirrorStage } from '../components/service/MirrorBooth'
import { Pill } from '../components/ui/Pill'
import { Rich } from '../components/ui/Rich'
import { describe, servicePath, type Service } from '../data/content'
import { CONTENT } from '../data/studio'
import { useHead } from '../hooks/useHead'
import { trackCta } from '../lib/analytics'
import { NotFound } from './NotFound'
import styles from './ServiceDetail.module.css'

/** hand-picked stills where a service's projects also show other services (Live Visuals had mirror shots) */
const STILLS: Record<string, string[]> = {
  visuals: ['tke-04-9ec398', 'syn-02-f8c7d0', 'yxs-02-b69b72', 'tx-02-8217d5', 'li-01-b04de5', 'sen-2-b021f8', 'syn-06-3e2325', 'yrd-05-d40f9e',
    'tx-05-ccaacb', 'yxs-03-b8f522', 'tke-05-fc32f0', 'li-05-734ba0', 'tx-07-7110c2', 'syn-04-1a3feb', 'yrd-02-a97af2', 'sen-4-507548'],
}
/** which service to suggest at the bottom of each one */
const RELATED: Record<string, string> = {
  mirror: 'booth', booth: 'mirror', visuals: 'immersive', immersive: 'visuals', augart: 'immersive',
  artistic: 'branded', branded: 'artistic', fashion: 'booth', custom: 'mirror', archival: 'augart',
}
/** Figma copy for the two interactive experience pages */
const LEADS: Record<string, string> = {
  mirror: 'Custom visual styles, artist or brand references, and a frame or projection shaped around your space. Touch controls and the Mirror app let the experience be directed on site.',
  booth: 'Campaign-specific prompts, branded booth and interface design, an on-site operator, and print or digital delivery. Available as a standalone booth or alongside Magic Mirror.',
}
const MEDIA = `${import.meta.env.BASE_URL}media/`
/** Branded Campaigns: a menu of brands, each opening the film we made */
function brandFilms(all: typeof CONTENT.works) {
  const pick = (title: string, sub: string, mp4?: string) => {
    const w = all.find((x) => x.title === title)
    return w && (mp4 || w.youtube?.length) ? [{ key: w.slug, label: w.title, sub, logo: w.logo, still: w.media?.still ?? '', ...(mp4 ? { mp4: MEDIA + mp4 } : { youtube: w.youtube![0] }) }] : []
  }
  return [
    ...pick('Stand Virtual', 'Car marketplace', 'hero-standv-9e091a.mp4'),
    ...pick('Surrender to Nature', 'Brand film'),
    ...pick('RUBr', 'Concept condom brand'),
    ...pick('Venom', 'Concept perfume brand'),
    ...pick('BioXYZ', 'Biotech'),
  ]
}

/** /services/:slug — unknown slugs fall through to redirects, then 404. */
export function ServiceDetail() {
  const { slug } = useParams()
  const { services } = CONTENT
  const i = services.findIndex((s) => servicePath(s) === `/services/${slug}`)
  if (i < 0) return <NotFound />
  return <ServicePage key={services[i].slug} service={services[i]} index={i} />
}

/** v2 service detail (prototype ServiceDetail) */
function ServicePage({ service: s, index: i }: { service: Service; index: number }) {
  const { services } = CONTENT
  useHead(`${s.label} · Service`, describe.service(s), s.still ?? s.img)
  // the closing link goes to the most closely related service, not simply the next one in the list
  const next = services.find((x) => x.id === RELATED[s.id]) ?? services[(i + 1) % services.length]
  const nextTitle = next.title.replace(/\n/g, ' ')
  const clientStudy = s.id === 'custom' ? s.works.find(work => work.slug === 'oddsgate') : undefined
  const selectedWork = s.works.filter(work => work !== clientStudy)

  // staged pages show every project, the client study first (Oddsgate on Custom Installations)
  const stagedWork = clientStudy ? [clientStudy, ...selectedWork] : selectedWork
  const staged = ['artistic', 'augart', 'fashion', 'immersive', 'visuals', 'branded', 'custom', 'mirror', 'booth'].includes(s.id)
  const pool = s.works.flatMap((w) => w.gallery ?? [])
  const stills = STILLS[s.id]
    ? STILLS[s.id].map((k) => pool.find((src) => src.includes(k)) ?? '').filter(Boolean)
    : s.works.flatMap((w) => (w.gallery ?? []).slice(0, 2)).slice(0, 12)
  /* a row opens on hover to show a line about the project and one picture */
  const workRow = (w: (typeof selectedWork)[number]) => (
    <Link key={w.slug} to={`/work/${w.slug}`} className={styles.wrow}>
      <span className={styles.ttl}>{w.title}</span>
      <span className={styles.ar} aria-hidden="true">→</span>
      {(w.lede || w.media?.still) && (
        <span className={styles.peek}><span className={styles.peekIn}>
          {w.lede && <span className={styles.peekText}>{w.lede}</span>}
          {w.media?.still && <img src={w.media.still} alt="" loading="lazy" />}
        </span></span>
      )}
    </Link>
  )

  const closer = (
    <section className={styles.closer} aria-labelledby="service-closer-title">
        <h2 id="service-closer-title">
          Let’s bring your
          <br />
          story to life.
        </h2>
        <Pill to="/contact" onClick={() => trackCta('closer', { service: s.label })}>Start a collaboration →</Pill>
      </section>
  )
  if (staged) return (
    <div className="v2">
      {s.id === 'artistic' ? <CurtainStage works={s.works} allWorks={CONTENT.works} />
        : s.id === 'augart' ? <LightStage />
        : s.id === 'visuals' ? <LiveStage />
        : s.id === 'fashion' ? <RunwayStage />
        : s.id === 'branded' ? <CurtainStage works={s.works} allWorks={CONTENT.works} menu={brandFilms(CONTENT.works)} />
        : s.id === 'custom' ? <InstallGenerator />
        : s.id === 'mirror' ? <MirrorStage />
        : s.id === 'booth' ? <BoothStage />
        : <MapStage />}
      <div className={`site-page-heading ${styles.heading3}`}><h1><Rich text={s.title} /></h1>
        <div className={styles.leadCol}><p>{LEADS[s.id] ?? s.lead}</p>
          <Pill to="/contact" className={styles.book} onClick={() => trackCta('book_call', { service: s.label })}>Book a call</Pill></div>
      </div>
      {s.id === 'booth' && <BoothSections />}
      {s.id === 'mirror' ? <MirrorSections works={<>
        <div>{stagedWork.slice(0, 3).map(workRow)}</div><div>{stagedWork.slice(3, 6).map(workRow)}</div>
      </>} /> : <section className={styles.detail3}>
        <div>
          <h2 className={styles.title3}>Ways to use it</h2>
          <div className={styles.modes}>
            {s.modes.map((m) => (
              <div key={m.n} className={styles.mrow}><h3 className={styles.t}>{m.label}</h3><div className={styles.d}>{m.body}</div></div>
            ))}
          </div>
          <h2 className={styles.title3}>What's included</h2>
          <p className={styles.incl}>{s.included}</p>
        </div>
        {s.works.length > 0 && (
          <div>
            <h2 className={styles.title3}>Selected work</h2>
            <div className={styles.works}>{stagedWork.slice(0, 6).map(workRow)}</div>
            {stagedWork.length > 6 && <details className={styles.moreWorks}><summary>More projects</summary>{stagedWork.slice(6).map(workRow)}</details>}
          </div>
        )}
      </section>}
      <StillsStrip images={stills} />
      <section className={styles.next}>
        <div className={styles.nextLab}>/ next service</div>
        <Link className={styles.row} to={servicePath(next)}>
          <h2>{nextTitle}</h2>
          <div className={styles.go}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></div>
        </Link>
      </section>
      {closer}
    </div>
  )

  return (
    <div className="v2">
      <nav className={`site-section-links ${styles.breadcrumb}`} aria-label="Service context"><Link to="/services">← Services</Link><a href={`${import.meta.env.BASE_URL}${s.pillar === 'content' ? 'productions/' : 'experiences/'}`}>{s.pillar === 'content' ? 'Productions' : 'Experiences'} →</a></nav>
      <div className="site-page-heading"><h1><Rich text={s.title} /></h1><p>{s.lead}</p></div>
      <section className={styles.detail}>
        <div className={styles.left}>
          <ServiceReel reels={s.reels ?? []} poster={s.still ?? s.img} />
          {clientStudy && <p className={styles.mediaCredit}>MOODSCAPE at NFC Summit · Unicorn Factory, Lisbon</p>}
          <Pill to="/contact" onClick={() => trackCta('bring_to_event', { service: s.label })}>
            → {s.cta}
          </Pill>
        </div>

        <div className={styles.right}>
          {clientStudy && (
            <section className={styles.clientStudy}>
              <p className={styles.mediaCredit}>Client case study · SBC Summit, Lisbon</p>
              <h2 className={styles.sectionTitle}>{clientStudy.title}</h2>
              <p>We turned a conference booth into a projection room where each visitor’s headset reading helped choose a journey into 2050.</p>
              <Link className="text-link" to={`/work/${clientStudy.slug}/`}>See the installation on site →</Link>
            </section>
          )}
          <h2 className={styles.sectionTitle}>Ways to use it</h2>
          <div className={styles.modes}>
            {s.modes.map((m) => (
              <div key={m.n} className={styles.mrow}>
                <div>
                  <h3 className={styles.t}>{m.label}</h3>
                  <div className={styles.d}>{m.body}</div>
                </div>
              </div>
            ))}
          </div>

          <h2 className={styles.sectionTitle}>What's included</h2>
          <p className={styles.incl}>{s.included}</p>

          {/* derived from works[].practices (SPEC C19); a service without work hides the block (V26) */}
          {selectedWork.length > 0 && (
            <>
              <h2 className={styles.sectionTitle}>Selected work</h2>
              <div className={styles.works}>
                {selectedWork.slice(0, 6).map((w) => (
                  <Link key={w.slug} to={`/work/${w.slug}`} className={styles.wrow}>
                    <span className={styles.ttl}>{w.title}</span>
                    <span className={styles.ar} aria-hidden="true">
                      →
                    </span>
                  </Link>
                ))}
              </div>
              {selectedWork.length > 6 && <details className={styles.moreWorks}><summary>More projects</summary>{selectedWork.slice(6).map(w => <Link key={w.slug} to={`/work/${w.slug}`} className={styles.wrow}><span className={styles.ttl}>{w.title}</span><span className={styles.ar} aria-hidden="true">→</span></Link>)}</details>}
            </>
          )}
        </div>
      </section>

      <section className={styles.next}>
        <div className={styles.nextLab}>/ next service</div>
        <Link className={styles.row} to={servicePath(next)}>
          <h2>{nextTitle}</h2>
          <div className={styles.go}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </div>
        </Link>
        <Pill to={servicePath(next)}>Next — {nextTitle} →</Pill>
      </section>
      {closer}
    </div>
  )
}
