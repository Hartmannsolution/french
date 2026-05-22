import { useMemo, useState } from 'react'
import { useSrs } from '../context/SrsContext.jsx'

export default function AddCardPage() {
  const { addCard, cards, deckStats } = useSrs()
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [examples, setExamples] = useState('')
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

  const onSubmit = (event) => {
    event.preventDefault()
    const chosenDeck =
      deckSelection === '__new__' ? newDeck.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_') : deckSelection

    if (!chosenDeck) {
      setStatus('Please choose a deck or provide a new deck name.')
      return
    }

    const ok = addCard({ front, back, examples, deck: chosenDeck })
    if (!ok) {
      setStatus('Please fill both front and back before saving.')
      return
    }
    setFront('')
    setBack('')
    setExamples('')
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
          Examples (optional)
          <textarea
            value={examples}
            onChange={(event) => setExamples(event.target.value)}
            rows={3}
            placeholder="Add one or more usage examples"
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
