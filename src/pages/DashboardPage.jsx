import { Link } from 'react-router-dom'
import { useSrs } from '../context/SrsContext.jsx'

export default function DashboardPage() {
  const { cards, practiceDueCards, practiceDecks, deckStats, reviewStats } = useSrs()

  return (
    <section className="page-card">
      <h2>Dashboard</h2>
      <p>Overview of your learning pipeline connected to your French dataset.</p>
      <div className="page-grid">
        <article className="metric">
          <h3>Due Today</h3>
          <p>{practiceDueCards.length}</p>
        </article>
        <article className="metric">
          <h3>Total Cards</h3>
          <p>{cards.length}</p>
        </article>
        <article className="metric">
          <h3>Current Streak</h3>
          <p>{reviewStats.streak} days</p>
        </article>
        <article className="metric">
          <h3>Reviewed Today</h3>
          <p>{reviewStats.reviewedToday}</p>
        </article>
      </div>

      <p className="inline-note">
        {practiceDecks.length === 0
          ? 'Due Today reflects all decks.'
          : `Due Today reflects ${practiceDecks.length} selected deck${practiceDecks.length === 1 ? '' : 's'}.`}
      </p>

      <div className="actions-row">
        <Link className="action-button" to="/study">
          Start Study Session
        </Link>
        <Link className="action-button action-button-secondary" to="/review-queue">
          Open Review Queue
        </Link>
      </div>

      <h3 className="section-title">Top Decks</h3>
      <ul className="page-list compact-list">
        {deckStats.slice(0, 5).map((deck) => (
          <li key={deck.deck}>
            {deck.deck}: {deck.due} due / {deck.total} total
          </li>
        ))}
      </ul>
    </section>
  )
}
