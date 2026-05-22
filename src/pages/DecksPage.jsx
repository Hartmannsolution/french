import { useMemo, useState } from 'react'
import { useSrs } from '../context/SrsContext.jsx'

export default function DecksPage() {
  const { deckStats, cards, updateCard, deleteCard, addCard } = useSrs()
  const [selectedDeck, setSelectedDeck] = useState('')
  const [editingId, setEditingId] = useState('')
  const [editFront, setEditFront] = useState('')
  const [editBack, setEditBack] = useState('')
  const [editExamples, setEditExamples] = useState('')
  const [editDeck, setEditDeck] = useState('')
  const [newFront, setNewFront] = useState('')
  const [newBack, setNewBack] = useState('')
  const [newExamples, setNewExamples] = useState('')
  const [status, setStatus] = useState('')

  const activeDeck = deckStats.some((deck) => deck.deck === selectedDeck) ? selectedDeck : deckStats[0]?.deck || ''

  const deckCards = useMemo(() => {
    if (!activeDeck) return []
    return cards.filter((card) => card.deck === activeDeck)
  }, [cards, activeDeck])

  const startEdit = (card) => {
    setEditingId(card.id)
    setEditFront(card.front)
    setEditBack(card.back)
    setEditExamples(card.examples || '')
    setEditDeck(card.deck)
    setStatus('')
  }

  const cancelEdit = () => {
    setEditingId('')
    setEditFront('')
    setEditBack('')
    setEditExamples('')
    setEditDeck('')
  }

  const saveEdit = (cardId) => {
    const ok = updateCard(cardId, {
      front: editFront,
      back: editBack,
      examples: editExamples,
      deck: editDeck,
    })
    if (!ok) {
      setStatus('Could not save. Make sure front/back/deck are not empty.')
      return
    }
    setStatus('Card updated.')
    setEditingId('')
  }

  const removeCard = (cardId) => {
    const ok = window.confirm('Delete this card permanently?')
    if (!ok) return

    const deleted = deleteCard(cardId)
    if (!deleted) {
      setStatus('Could not delete the card.')
      return
    }

    if (editingId === cardId) {
      cancelEdit()
    }

    setStatus('Card deleted.')
  }

  const addToSelectedDeck = (event) => {
    event.preventDefault()
    const targetDeck = activeDeck || 'custom'
    const ok = addCard({
      front: newFront,
      back: newBack,
      examples: newExamples,
      deck: targetDeck,
    })

    if (!ok) {
      setStatus('Could not add card. Make sure front and back are not empty.')
      return
    }

    setNewFront('')
    setNewBack('')
    setNewExamples('')
    setStatus(`New card added to ${targetDeck}.`)
  }

  return (
    <section className="page-card">
      <h2>Deck Management</h2>
      <p>Decks are inferred from your source filenames and tracked with live review stats.</p>
      <div className="table-wrap">
        <table className="stats-table">
          <thead>
            <tr>
              <th>Deck</th>
              <th>Total</th>
              <th>Due</th>
              <th>New</th>
              <th>Mastered</th>
            </tr>
          </thead>
          <tbody>
            {deckStats.map((deck) => (
              <tr key={deck.deck}>
                <td>{deck.deck}</td>
                <td>{deck.total}</td>
                <td>{deck.due}</td>
                <td>{deck.newCards}</td>
                <td>{deck.mastered}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="section-title">Edit Cards</h3>
      <div className="deck-edit-toolbar">
        <label>
          Deck
          <select value={activeDeck} onChange={(event) => setSelectedDeck(event.target.value)}>
            {deckStats.map((deck) => (
              <option key={deck.deck} value={deck.deck}>
                {deck.deck}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="table-wrap">
        <table className="stats-table card-table">
          <thead>
            <tr>
              <th>Front</th>
              <th>Back (translation)</th>
              <th>Examples</th>
              <th>Deck</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {deckCards.length === 0 ? (
              <tr>
                <td colSpan={5}>No cards in this deck.</td>
              </tr>
            ) : null}
            {deckCards.slice(0, 80).map((card) => {
              const isEditing = editingId === card.id
              return (
                <tr key={card.id}>
                  <td>
                    {isEditing ? (
                      <textarea
                        className="inline-input"
                        value={editFront}
                        rows={2}
                        onChange={(event) => setEditFront(event.target.value)}
                      />
                    ) : (
                      card.front
                    )}
                  </td>
                  <td>
                    {isEditing ? (
                      <textarea
                        className="inline-input"
                        value={editBack}
                        rows={2}
                        onChange={(event) => setEditBack(event.target.value)}
                      />
                    ) : (
                      card.back
                    )}
                  </td>
                  <td>
                    {isEditing ? (
                      <textarea
                        className="inline-input"
                        value={editExamples}
                        rows={2}
                        onChange={(event) => setEditExamples(event.target.value)}
                      />
                    ) : (
                      card.examples || '-'
                    )}
                  </td>
                  <td>
                    {isEditing ? (
                      <input
                        className="inline-input"
                        value={editDeck}
                        onChange={(event) => setEditDeck(event.target.value)}
                      />
                    ) : (
                      card.deck
                    )}
                  </td>
                  <td>
                    {isEditing ? (
                      <div className="actions-row compact-actions">
                        <button type="button" className="action-button action-good" onClick={() => saveEdit(card.id)}>
                          Save
                        </button>
                        <button type="button" className="action-button action-button-secondary" onClick={cancelEdit}>
                          Cancel
                        </button>
                        <button type="button" className="action-button action-bad" onClick={() => removeCard(card.id)}>
                          Delete
                        </button>
                      </div>
                    ) : (
                      <div className="actions-row compact-actions">
                        <button type="button" className="action-button action-button-secondary" onClick={() => startEdit(card)}>
                          Edit
                        </button>
                        <button type="button" className="action-button action-bad" onClick={() => removeCard(card.id)}>
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
            <tr>
              <td>
                <textarea
                  className="inline-input"
                  value={newFront}
                  rows={2}
                  placeholder="Word or phrase"
                  onChange={(event) => setNewFront(event.target.value)}
                />
              </td>
              <td>
                <textarea
                  className="inline-input"
                  value={newBack}
                  rows={2}
                  placeholder="Translation"
                  onChange={(event) => setNewBack(event.target.value)}
                />
              </td>
              <td>
                <textarea
                  className="inline-input"
                  value={newExamples}
                  rows={2}
                  placeholder="Optional examples"
                  onChange={(event) => setNewExamples(event.target.value)}
                />
              </td>
              <td>{activeDeck || 'custom'}</td>
              <td>
                <button type="button" className="action-button" onClick={addToSelectedDeck}>
                  Add
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="inline-note">{status || `Showing ${Math.min(deckCards.length, 80)} of ${deckCards.length} cards.`}</p>
    </section>
  )
}
