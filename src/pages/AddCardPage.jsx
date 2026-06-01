import { useMemo, useState } from 'react'
import { useSrs } from '../context/SrsContext.jsx'

export default function AddCardPage() {
  const { addCard, cards, deckStats } = useSrs()
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [context, setContext] = useState('')
  const [deckSelection, setDeckSelection] = useState('custom')
  const [newDeck, setNewDeck] = useState('')
  const [status, setStatus] = useState('')

  const deckOptions = useMemo(() => {
    const names = deckStats.map((deck) => deck.deck)
    if (!names.includes('custom')) {
      names.unshift('custom')
    }
    return names.sort((a, b) => a.localeCompare(b))
  }, [deckStats])

  const onSubmit = async (event) => {
    event.preventDefault()
    const chosenDeck = deckSelection === '__new__' ? newDeck.trim() : deckSelection

    if (!chosenDeck) {
      setStatus('Please choose a deck or provide a new deck name.')
      return
    }

    const result = await addCard({ front, back, context, deck: chosenDeck })
    if (!result.ok) {
      setStatus(result.error)
      return
    }
    setFront('')
    setBack('')
    setContext('')
    setNewDeck('')
    if (deckSelection === '__new__') {
      setDeckSelection(chosenDeck)
    }
    setStatus('Card saved.')
  }

  return (
    <section className="page-card">
      <h2>Add Card</h2>
      <p>Add cards to your local collection.</p>

      <form className="card-form" onSubmit={onSubmit}>
        <label>
          Front (word or phrase)
          <textarea value={front} onChange={(event) => setFront(event.target.value)} rows={3} />
        </label>

        <label>
          Back (translation)
          <textarea value={back} onChange={(event) => setBack(event.target.value)} rows={3} />
        </label>

        <label>
          Context (optional)
          <textarea
            value={context}
            onChange={(event) => setContext(event.target.value)}
            rows={3}
            placeholder="Add context, usage notes, or related details"
          />
        </label>

        <label>
          Deck
          <select value={deckSelection} onChange={(event) => setDeckSelection(event.target.value)}>
            {deckOptions.map((deckName) => (
              <option key={deckName} value={deckName}>
                {deckName}
              </option>
            ))}
            <option value="__new__">+ Create new deck</option>
          </select>
        </label>

        {deckSelection === '__new__' ? (
          <label>
            New Deck Name
            <input
              type="text"
              value={newDeck}
              onChange={(event) => setNewDeck(event.target.value)}
              placeholder="e.g. travel_phrases"
            />
          </label>
        ) : null}

        <div className="actions-row">
          <button type="submit" className="action-button">
            Save Card
          </button>
        </div>
      </form>

      <p className="inline-note">For backup and migration, use the Backups section in Settings.</p>

      <p className="inline-note">
        {status || `${cards.length} card${cards.length === 1 ? '' : 's'} currently saved.`}
      </p>
    </section>
  )
}
