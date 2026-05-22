import { useMemo } from 'react'
import { useSrs } from '../context/SrsContext.jsx'

export default function ReviewQueuePage() {
  const { dueCards, practiceDueCards, practiceDecks } = useSrs()

  const byDeck = useMemo(() => {
    const result = new Map()
    for (const card of practiceDueCards) {
      result.set(card.deck, (result.get(card.deck) || 0) + 1)
    }
    return Array.from(result.entries()).sort((a, b) => b[1] - a[1])
  }, [practiceDueCards])

  return (
    <section className="page-card">
      <h2>Review Queue</h2>
      <p>Inspect what is due now and what is coming later today.</p>
      <p className="inline-note">
        {practiceDecks.length === 0
          ? 'Queue is showing all decks.'
          : `Queue is filtered to ${practiceDecks.length} selected deck${practiceDecks.length === 1 ? '' : 's'}.`}
      </p>
      <div className="page-grid">
        <article className="metric">
          <h3>Due Now</h3>
          <p>{practiceDueCards.length}</p>
        </article>
        <article className="metric">
          <h3>First Deck</h3>
          <p>{practiceDueCards[0]?.deck || 'None'}</p>
        </article>
        <article className="metric">
          <h3>Queue Status</h3>
          <p>{practiceDueCards.length ? 'Active' : 'Clear'}</p>
        </article>
      </div>

      <h3 className="section-title">Due By Deck</h3>
      <ul className="page-list compact-list">
        {byDeck.length === 0 ? <li>No cards are due right now.</li> : null}
        {byDeck.map(([deck, count]) => (
          <li key={deck}>
            {deck}: {count}
          </li>
        ))}
      </ul>
    </section>
  )
}
