import styles from './layout.module.css'
import TopicNav from './TopicNav'
import ContentsDrawer from '../components/ContentsDrawer'
import ScrollAreas from '../components/ScrollAreas'
import SiteHeader from '../components/SiteHeader'
import TopicSources from '../components/sources/TopicSources'

export default function TopicsLayout({ children }) {
  return (
    <>
      <ContentsDrawer />
      <SiteHeader />
      <main className={styles.container}>
        <article className={styles.prose}>{children}</article>
        <TopicSources />
        <TopicNav />
      </main>
      <ScrollAreas />
    </>
  )
}
