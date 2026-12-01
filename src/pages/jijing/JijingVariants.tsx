import { JijingRankingPage } from './JijingRankingPage'

export function JijingHubPage() {
  return <JijingRankingPage title="机经三科综合实考中心" breadcrumb="机经题库" />
}

export function JijingListeningPage() {
  return (
    <JijingRankingPage
      title="机经三科综合实考中心 · 听读写联考"
      breadcrumb="机经题库"
      highlightSkill="listening"
    />
  )
}

export function JijingReadingPage() {
  return (
    <JijingRankingPage
      title="机经三科综合实考中心 · 听读写联考"
      breadcrumb="机经题库"
      highlightSkill="reading"
    />
  )
}

export function JijingWritingPage() {
  return (
    <JijingRankingPage
      title="机经三科综合实考中心 · 听读写联考"
      breadcrumb="机经题库"
      highlightSkill="writing"
    />
  )
}
