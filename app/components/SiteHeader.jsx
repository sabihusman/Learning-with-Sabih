import Link from 'next/link'
import { SITE_NAME } from '../site'
import FontSizeControl from './FontSizeControl'
import SiteSearch from './search/SiteSearch'
import styles from './SiteHeader.module.css'

// The bar at the top of every page. The wordmark on the left always goes back to the
// home page, the contents page a visitor lands on first; search and the reading-size
// control sit on the right.
export default function SiteHeader() {
  return (
    <header className={styles.header}>
      <Link href="/" className={styles.home} aria-label={`${SITE_NAME}, home page`} data-testid="home-link">
        <span className={styles.mark} aria-hidden="true" />
        <span className={styles.name}>{SITE_NAME}</span>
      </Link>
      <div className={styles.right}>
        <SiteSearch />
        <FontSizeControl />
      </div>
    </header>
  )
}
