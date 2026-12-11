import { Link } from 'react-router-dom'
import { Rich } from '../components/ui/Rich'
import { SecLab } from '../components/ui/SecLab'
import { describe } from '../data/content'
import { CONTENT } from '../data/studio'
import { useHead } from '../hooks/useHead'
import { imgDims } from '../lib/dims'
import styles from './About.module.css'

const pad2 = (n: number) => String(n).padStart(2, '0')
const initials = (name: string) =>
  name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)

/** About: the team first (large portraits, roles, links), then how we work: stats, practice rows, RnA card. */
export function About() {
  const { people, stats, studio } = CONTENT
  useHead('About', describe.about(CONTENT))
  // stats are derived, never typed (SPEC C22)
  const figures: Array<[number, string]> = [
    [stats.makers, 'makers in the room'],
    [stats.pillars, 'main pillars'],
    [stats.projects, 'projects shipped'],
  ]
  const socialsOf = (p: (typeof people)[number]) =>
    Object.entries(p.socials ?? {}).filter(([k, v]) => v && k !== 'email') as Array<[string, string]>
  return (
    <div className="v2">
      {/* the team comes first: who you work with, then how we work */}
      <section className={styles.team} aria-labelledby="about-team-title">
        <div className={styles.teamHead}>
          <SecLab className={styles.lab}>§ 04 / the team</SecLab>
          <h1 id="about-team-title" className={styles.head}>
            The people
            <br />
            <em>behind</em> 204.
          </h1>
          <p className={styles.teamLead}>
            A small team of artists, engineers and producers in Lisbon. The people you meet on the first call are the
            people who design, build and run your project, from the first sketch to the last night on site.
          </p>
        </div>
        <ul className={styles.roster}>
          {people.map((p, i) => (
            <li key={p.slug} className={styles.card}>
              <Link to={`/makers/${p.slug}`} className={styles.cardLink} aria-label={`${p.name}, ${p.role}`}>
                <div className={styles.portrait}>
                  {p.photo ? (
                    <img src={p.photo} {...imgDims(p.photo)} alt="" loading={i < 3 ? 'eager' : 'lazy'} decoding="async" />
                  ) : (
                    <span className={styles.initials}>{initials(p.name)}</span>
                  )}
                  <span className={styles.num}>{pad2(i + 1)}</span>
                </div>
                <h2 className={styles.cardName}>{p.name}</h2>
                <p className={styles.cardRole}>{p.role}</p>
              </Link>
              {socialsOf(p).length > 0 && (
                <div className={styles.cardLinks}>
                  {socialsOf(p).map(([k, url]) => (
                    <a key={k} href={url} target="_blank" rel="noreferrer">
                      {k === 'linkedin' ? 'LinkedIn' : k === 'instagram' ? 'Instagram' : 'Website'} ↗
                    </a>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.colophon}>
        <div className={styles.left}>
          <SecLab className={styles.lab}>/ how we work together</SecLab>
          <p className={styles.lead}>
            <Rich text={studio.copy.about.lead} />
          </p>
          <div className={styles.stats}>
            {figures.map(([n, cap]) => (
              <div key={cap}>
                <div className={styles.fig}>{pad2(n)}</div>
                <div className={styles.cap}>{cap}</div>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.right}>
          <SecLab className={styles.lab}>/ worldbuilding in practice</SecLab>
          <div className={styles.practice}>
            {studio.practice.map((p) => (
              <div key={p.n} className={styles.prow}>
                <div className={styles.n}>{p.n}</div>
                <div>
                  <div className={styles.t}>{p.label}</div>
                  <div className={styles.d}>{p.body}</div>
                </div>
              </div>
            ))}
          </div>

          <div className={styles.rna}>
            <div className={styles.rnaLab}>/ rna studio — our lab in lisbon</div>
            <p>
              A hybrid studio and cultural platform where ideas are developed, tested and exhibited — workshops,
              installations and collaborative projects. Write to{' '}
              <a href={`mailto:${studio.contact.email}`}>{studio.contact.email}</a>
            </p>
            <a className={styles.link} href={studio.rnaStudioUrl} target="_blank" rel="noreferrer">
              → {new URL(studio.rnaStudioUrl).hostname.replace(/^www\./, '')}
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
