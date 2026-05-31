import { useEffect, useState } from 'react'
import { useSrs } from '../context/SrsContext.jsx'

function hasFrenchArticle(text) {
  return /^(l'|le\s+|la\s+|les\s+|un\s+|une\s+|des\s+)/i.test(String(text || '').trim())
}

function looksLikeNounTranslation(text) {
  const value = String(text || '').trim().toLowerCase()
  if (!value) return false
  if (value.startsWith('to ')) return false
  if (value.startsWith('i ')) return false
  if (value.startsWith('you ')) return false
  return /^(a\s+|an\s+|the\s+)/.test(value)
}

function frenchWithArticleHint(front, back) {
  const frontText = String(front || '').trim()
  if (!frontText) return frontText
  if (hasFrenchArticle(frontText)) return frontText
  if (!looksLikeNounTranslation(back)) return frontText
  return `le/la ${frontText.charAt(0).toLowerCase()}${frontText.slice(1)}`
}

export default function StudyPage() {
  const { deckStats, practiceDecks, setPracticeDeckSelection, practiceDueCards, gradeCard, updateCard } = useSrs()
  const [revealed, setRevealed] = useState(false)
  const [isFlipped, setIsFlipped] = useState(false)
  const [isEditingCard, setIsEditingCard] = useState(false)
  const [frontDraft, setFrontDraft] = useState('')
  const [answerDraft, setAnswerDraft] = useState('')
  const [examplesDraft, setExamplesDraft] = useState('')
  const [deckDraft, setDeckDraft] = useState('')
  const [editStatus, setEditStatus] = useState('')

  const current = practiceDueCards[0]
  const promptLabel = isFlipped ? 'Back (translation)' : 'Front'
  const answerLabel = isFlipped ? 'Front' : 'Back (translation)'
  const frenchFrontDisplay = frenchWithArticleHint(current?.front, current?.back)
  const promptValue = isFlipped ? current?.back : frenchFrontDisplay
  const answerValue = isFlipped ? frenchFrontDisplay : current?.back

  useEffect(() => {
    setIsEditingCard(false)
    setFrontDraft(current?.front || '')
    setAnswerDraft(current?.back || '')
    setExamplesDraft(current?.examples || '')
    setDeckDraft(current?.deck || '')
    setEditStatus('')
  }, [current?.id])

  const toggleDeck = (deck) => {
    const next = practiceDecks.includes(deck)
      ? practiceDecks.filter((item) => item !== deck)
      : [...practiceDecks, deck]
    setPracticeDeckSelection(next)
    setRevealed(false)
    setIsEditingCard(false)
    setEditStatus('')
  }

  const selectAll = () => {
    setPracticeDeckSelection([])
    setRevealed(false)
    setIsEditingCard(false)
    setEditStatus('')
  }

  const onGrade = async (grade) => {
    if (!current) return
    await gradeCard(current.id, grade)
    setRevealed(false)
    setIsEditingCard(false)
    setEditStatus('')
  }

  const onFlipToggle = () => {
    setIsFlipped((prev) => !prev)
    setRevealed(false)
    setIsEditingCard(false)
    setEditStatus('')
  }

  const startEditCard = () => {
    if (!current) return
    setFrontDraft(current.front)
    setAnswerDraft(current.back)
    setExamplesDraft(current.examples || '')
    setDeckDraft(current.deck || '')
    setIsEditingCard(true)
    setEditStatus('')
  }

  const cancelEditCard = () => {
    if (!current) return
    setFrontDraft(current.front)
    setAnswerDraft(current.back)
    setExamplesDraft(current.examples || '')
    setDeckDraft(current.deck || '')
    setIsEditingCard(false)
    setEditStatus('')
  }

  const saveEditedCard = async () => {
    if (!current) return
    const updated = await updateCard(current.id, {
      front: frontDraft,
      back: answerDraft,
      examples: examplesDraft,
      deck: deckDraft,
    })
    if (!updated) {
      setEditStatus('Could not save card. Make sure front and back are not empty.')
      return
    }
    setIsEditingCard(false)
    setEditStatus('Card updated for this session.')
  }

  return (
    <section className="page-card">
      <h2>Study Session</h2>
      <p>Run focused sessions with reveal + grade flow like Anki.</p>

      <label className="flip-toggle">
        <input type="checkbox" checked={isFlipped} onChange={onFlipToggle} />
        front/back
      </label>

      <div className="study-filter-panel">
        <div className="study-filter-header">
          <h3>Practice decks</h3>
          <div className="actions-row compact-actions">
            <button type="button" className="action-button action-button-secondary" onClick={selectAll}>
              All decks
            </button>
          </div>
        </div>
        <div className="deck-chip-list">
          {deckStats.map((deck) => {
            const active = practiceDecks.length === 0 || practiceDecks.includes(deck.deck)
            return (
              <button
                key={deck.deck}
                type="button"
                className={`deck-chip ${active ? 'deck-chip-active' : ''}`}
                onClick={() => toggleDeck(deck.deck)}
              >
                {deck.deck}
              </button>
            )
          })}
        </div>
        <p className="inline-note">
          {practiceDecks.length === 0
            ? 'All decks are included in practice.'
            : `Practicing ${practiceDecks.length} selected deck${practiceDecks.length === 1 ? '' : 's'}.`}
        </p>
      </div>

      {!current ? (
        <p className="inline-note">
          No cards are due for the selected decks right now. Switch decks or include all decks to continue.
        </p>
      ) : (
        <>
          <div className="study-card">
            <p className="study-label">{isEditingCard ? 'Front (stored)' : promptLabel}</p>
            {!isEditingCard ? <p className="study-deck-badge">Deck: {current.deck}</p> : null}
            {isEditingCard ? (
              <textarea
                className="inline-input"
                rows={2}
                value={isFlipped ? answerDraft : frontDraft}
                onChange={(event) => {
                  if (isFlipped) {
                    setAnswerDraft(event.target.value)
                  } else {
                    setFrontDraft(event.target.value)
                  }
                }}
              />
            ) : (
              <h3>{promptValue}</h3>
            )}
            {revealed ? (
              <>
                <p className="study-label">{isEditingCard ? 'Back (stored translation)' : answerLabel}</p>
                {isEditingCard ? (
                  <textarea
                    className="inline-input"
                    rows={3}
                    value={isFlipped ? frontDraft : answerDraft}
                    onChange={(event) => {
                      if (isFlipped) {
                        setFrontDraft(event.target.value)
                      } else {
                        setAnswerDraft(event.target.value)
                      }
                    }}
                  />
                ) : (
                  <p>{answerValue}</p>
                )}

                <p className="study-label">Examples</p>
                {isEditingCard ? (
                  <textarea
                    className="inline-input"
                    rows={3}
                    value={examplesDraft}
                    onChange={(event) => setExamplesDraft(event.target.value)}
                  />
                ) : (
                  <p>{current.examples || '-'}</p>
                )}

                <p className="study-label">Deck</p>
                {isEditingCard ? (
                  <select className="inline-input" value={deckDraft} onChange={(event) => setDeckDraft(event.target.value)}>
                    {deckStats.map((deck) => (
                      <option key={deck.deck} value={deck.deck}>
                        {deck.deck}
                      </option>
                    ))}
                    {!deckStats.some((deck) => deck.deck === deckDraft) && deckDraft ? (
                      <option value={deckDraft}>{deckDraft}</option>
                    ) : null}
                  </select>
                ) : (
                  <p>{current.deck}</p>
                )}
              </>
            ) : null}
          </div>

          <div className="actions-row">
            {!revealed ? (
              <button className="action-button" type="button" onClick={() => setRevealed(true)}>
                Reveal Answer
              </button>
            ) : isEditingCard ? (
              <>
                <button className="action-button action-good" type="button" onClick={saveEditedCard}>
                  Save Card
                </button>
                <button className="action-button action-button-secondary" type="button" onClick={cancelEditCard}>
                  Cancel Edit
                </button>
              </>
            ) : (
              <>
                <button className="action-button action-button-secondary" type="button" onClick={startEditCard}>
                  Edit Card
                </button>
                <button className="action-button action-bad" type="button" onClick={() => onGrade('again')}>
                  Again
                </button>
                <button className="action-button action-warn" type="button" onClick={() => onGrade('hard')}>
                  Hard
                </button>
                <button className="action-button action-good" type="button" onClick={() => onGrade('good')}>
                  Good
                </button>
                <button className="action-button action-easy" type="button" onClick={() => onGrade('easy')}>
                  Easy
                </button>
              </>
            )}
          </div>
          {editStatus ? <p className="inline-note">{editStatus}</p> : null}
          <p className="inline-note">{practiceDueCards.length} cards currently due for the selected decks.</p>
        </>
      )}
    </section>
  )
}
