import { useSrs } from '../context/SrsContext.jsx'

export default function StatsPage() {
  const { cards, dueCards, reviewStats, deckStats } = useSrs()

  return (
    <section className="page-card">
      <h2>Statistics</h2>
      <p>Track retention, volume, and deck mastery from your local review history.</p>
      <div className="page-grid">
        <article className="metric">
          <h3>Retention</h3>
          <p>{reviewStats.retentionRate}%</p>
        </article>
        <article className="metric">
          <h3>Total Reviews</h3>
          <p>{reviewStats.totalReviews}</p>
        </article>
        <article className="metric">
          <h3>Reviewed Today</h3>
          <p>{reviewStats.reviewedToday}</p>
        </article>
        <article className="metric">
          <h3>Mastered Cards</h3>
          <p>{deckStats.reduce((sum, deck) => sum + deck.mastered, 0)}</p>
        </article>
      </div>

      <p className="inline-note">
        Coverage: {cards.length - dueCards.length} scheduled for future review, {dueCards.length} due now.
      </p>
    </section>
  )
}
