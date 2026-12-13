import Link from 'next/link'
import styles from './page.module.css'
import { SECTIONS, TOPICS, pluralTopics } from './topicList'
import { colorForSection, sectionSlug, SECTION_BLURBS } from './sectionColors'
import FontSizeControl from './components/FontSizeControl'
import SiteSearch from './components/search/SiteSearch'

export const metadata = {
  title: 'Learn with Sabih',
}

export default function ContentsPage() {
  const topicCount = TOPICS.length
  const chapterCount = SECTIONS.length

  return (
    <main className={styles.main}>
      <div className={styles.topBar}>
        <SiteSearch />
        <FontSizeControl />
      </div>

      <header className={styles.hero}>
        <span className={styles.circleLarge} aria-hidden="true" />
        <span className={styles.circleSmall} aria-hidden="true" />
        <p className={styles.eyebrow}>Learn with Sabih</p>
        <h1 className={styles.headline}>Computer Science, an interactive study guide</h1>
        <p className={styles.subline}>
          {topicCount} hands-on topics across {chapterCount} chapters. Every one is a live demo, drag, slide and break things until they make sense.
        </p>
        <p className={styles.prereq}>
          The topics assume you can read a short program in any language: variables, if statements, loops, functions and
          lists. If that is new, work through the{' '}
          <a href="https://docs.python.org/3/tutorial/" rel="noopener noreferrer">
            official Python tutorial
          </a>{' '}
          first, then start with chapter one.
        </p>
      </header>

      <div className={styles.grid}>
        {SECTIONS.map((section) => {
          return (
            <Link
              key={section.name}
              href={`/chapters/${sectionSlug(section.name)}/`}
              className={styles.card}
            >
              <div className={styles.cardTop}>
                <span className={styles.countPill} style={{ backgroundColor: colorForSection(section.name) }}>
                  {pluralTopics(section.topics.length)}
                </span>
                <span className={styles.arrow} aria-hidden="true">
                  &rarr;
                </span>
              </div>
              <h2 className={styles.cardTitle}>{section.name}</h2>
              <p className={styles.cardBlurb}>{SECTION_BLURBS[section.name]}</p>
            </Link>
          )
        })}
      </div>
    </main>
  )
}
