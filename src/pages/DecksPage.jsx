import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useSrs } from '../context/SrsContext.jsx'

const DECK_GROUP_ORDER = ['Verb & Conjugation', 'Expressions & Idioms', 'Vocabulary & Topics']

function toDeckSlug(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
}

function resolveDeckNameFromRoute(deckStats, routeDeckName) {
  const raw = String(routeDeckName || '').trim()
  if (!raw) return ''

  const exact = deckStats.find((deck) => deck.deck === raw)
  if (exact) return exact.deck

  const lower = raw.toLowerCase()
  const caseInsensitive = deckStats.find((deck) => deck.deck.toLowerCase() === lower)
  if (caseInsensitive) return caseInsensitive.deck

  const bySlug = deckStats.find((deck) => toDeckSlug(deck.deck) === lower)
  if (bySlug) return bySlug.deck

  return ''
}

function classifyDeckGroup(deck) {
  const name = String(deck?.deck || '').toLowerCase()
  const description = String(deck?.description || '').toLowerCase()
  const combined = `${name} ${description}`

  if (
    /(verbe|verb|présent|present|passé|passe|imparfait|futur|conditionnel|subjonctif|subjunctive|conjug|tense|ending|participle|auxiliary)/.test(
      combined,
    )
  ) {
    return 'Verb & Conjugation'
  }

  if (/(idiom|idiomat|expression|phrase)/.test(combined)) {
    return 'Expressions & Idioms'
  }

  return 'Vocabulary & Topics'
}

export default function DecksPage() {
  const {
    deckStats,
    cards,
    updateCard,
    deleteCard,
    addCard,
    renameDeck,
    createDeck,
    setDeckVisibility,
    listSharedDecks,
    incorporatePublicDeck,
    deleteDeck,
  } = useSrs()
  const navigate = useNavigate()
  const { subject = 'francais', deckName: routeDeckName } = useParams()
  const [collapsedGroups, setCollapsedGroups] = useState({})
  const [renamingDeck, setRenamingDeck] = useState('')
  const [renameDeckName, setRenameDeckName] = useState('')
  const [renameDeckDescription, setRenameDeckDescription] = useState('')
  const [newDeckName, setNewDeckName] = useState('')
  const [newDeckDescription, setNewDeckDescription] = useState('')
  const [newDeckVisibility, setNewDeckVisibility] = useState('private')
  const [sharedDecks, setSharedDecks] = useState([])
  const [editingId, setEditingId] = useState('')
  const [editFront, setEditFront] = useState('')
  const [editBack, setEditBack] = useState('')
  const [editContext, setEditContext] = useState('')
  const [editDeck, setEditDeck] = useState('')
  const [newFront, setNewFront] = useState('')
  const [newBack, setNewBack] = useState('')
  const [newContext, setNewContext] = useState('')
  const [status, setStatus] = useState('')
  const [recentlyMovedCardId, setRecentlyMovedCardId] = useState('')
  const cardsSectionRef = useRef(null)
  const selectedDeck = useMemo(
    () => resolveDeckNameFromRoute(deckStats, routeDeckName),
    [deckStats, routeDeckName],
  )
  const activeDeck = selectedDeck || deckStats[0]?.deck || ''

  const deckCards = useMemo(() => {
    if (!activeDeck) return []
    return cards.filter((card) => card.deck === activeDeck)
  }, [cards, activeDeck])

  const activeDeckMeta = useMemo(
    () => deckStats.find((deck) => deck.deck === activeDeck) || null,
    [deckStats, activeDeck],
  )

  const groupedDeckStats = useMemo(() => {
    const groups = new Map(DECK_GROUP_ORDER.map((label) => [label, []]))
    for (const deck of deckStats) {
      const groupLabel = classifyDeckGroup(deck)
      groups.get(groupLabel)?.push(deck)
    }
    return DECK_GROUP_ORDER.map((label) => ({
      label,
      decks: groups.get(label) || [],
    })).filter((group) => group.decks.length > 0)
  }, [deckStats])

  const activeDeckGroup = useMemo(() => {
    if (!activeDeckMeta) return ''
    return classifyDeckGroup(activeDeckMeta)
  }, [activeDeckMeta])

  useEffect(() => {
    if (!recentlyMovedCardId) return
    const timer = window.setTimeout(() => setRecentlyMovedCardId(''), 2200)
    return () => window.clearTimeout(timer)
  }, [recentlyMovedCardId])

  useEffect(() => {
    if (!activeDeckGroup) return
    setCollapsedGroups((prev) => ({
      ...prev,
      [activeDeckGroup]: false,
    }))
  }, [activeDeckGroup])

  useEffect(() => {
    if (!deckStats.length) return
    if (!activeDeck) return
    const currentSlug = String(routeDeckName || '').trim().toLowerCase()
    const expectedSlug = toDeckSlug(activeDeck)
    if (currentSlug === expectedSlug) return
    navigate(`/${subject}/decks/${encodeURIComponent(expectedSlug)}`, { replace: true })
  }, [deckStats, activeDeck, routeDeckName, navigate, subject])

  useEffect(() => {
    let active = true
    listSharedDecks().then((rows) => {
      if (!active) return
      setSharedDecks(rows)
    })
    return () => {
      active = false
    }
  }, [listSharedDecks, deckStats])

  const setDeckInRoute = (deckName, replace = false) => {
    if (!deckName) {
      navigate(`/${subject}/decks`, { replace })
      return
    }
    navigate(`/${subject}/decks/${encodeURIComponent(toDeckSlug(deckName))}`, { replace })
  }

  const selectDeckFromTable = (deckName) => {
    setDeckInRoute(deckName)
    cardsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const toggleDeckGroup = (groupLabel) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupLabel]: !prev[groupLabel],
    }))
  }

  const startEdit = (card) => {
    setEditingId(card.id)
    setEditFront(card.front)
    setEditBack(card.back)
    setEditContext(card.context || '')
    setEditDeck(card.deck)
    setStatus('')
  }

  const cancelEdit = () => {
    setEditingId('')
    setEditFront('')
    setEditBack('')
    setEditContext('')
    setEditDeck('')
  }

  const saveEdit = async (cardId) => {
    const ok = await updateCard(cardId, {
      front: editFront,
      back: editBack,
      context: editContext,
      deck: editDeck,
    })
    if (!ok) {
      setStatus('Could not save. Make sure front/back/deck are not empty.')
      return
    }
    setStatus('Card updated.')
    setEditingId('')
  }

  const removeCard = async (cardId) => {
    const ok = window.confirm('Delete this card permanently?')
    if (!ok) return

    const deleted = await deleteCard(cardId)
    if (!deleted) {
      setStatus('Could not delete the card.')
      return
    }

    if (editingId === cardId) {
      cancelEdit()
    }

    setStatus('Card deleted.')
  }

  const addToSelectedDeck = async (event) => {
    event.preventDefault()
    const targetDeck = activeDeck || 'custom'
    const result = await addCard({
      front: newFront,
      back: newBack,
      context: newContext,
      deck: targetDeck,
    })

    if (!result.ok) {
      setStatus(result.error)
      return
    }

    setNewFront('')
    setNewBack('')
    setNewContext('')
    setStatus(`New card added to ${targetDeck}.`)
  }

  const moveCardToDeck = async (card, nextDeck) => {
    if (!nextDeck || nextDeck === card.deck) return
    const ok = await updateCard(card.id, { deck: nextDeck })
    if (!ok) {
      setStatus('Could not move card to the selected deck.')
      return
    }
    setRecentlyMovedCardId(card.id)
    if (editingId === card.id) {
      cancelEdit()
    }
    setStatus(`Moved card to ${nextDeck}.`)
  }

  const onRenameDeck = async () => {
    if (!renamingDeck) {
      setStatus('No deck selected for renaming.')
      return
    }

    const target = renameDeckName.trim()
    if (!target) {
      setStatus('Deck name cannot be empty.')
      return
    }

    const ok = await renameDeck(renamingDeck, target, renameDeckDescription)
    if (!ok) {
      setStatus('Could not rename deck. A deck with that name may already exist.')
      return
    }

    if (activeDeck === renamingDeck) {
      setDeckInRoute(target)
    }
    setRenamingDeck('')
    setRenameDeckName('')
    setRenameDeckDescription('')
    setStatus(`Deck renamed to ${target}.`)
  }

  const startRenameDeck = (deckName) => {
    const currentDeck = deckStats.find((deck) => deck.deck === deckName)
    setRenamingDeck(deckName)
    setRenameDeckName(deckName)
    setRenameDeckDescription(currentDeck?.description || '')
    setStatus('')
  }

  const cancelRenameDeck = () => {
    setRenamingDeck('')
    setRenameDeckName('')
    setRenameDeckDescription('')
  }

  const onCreateDeck = async () => {
    const created = await createDeck(newDeckName, newDeckDescription, newDeckVisibility)
    if (!created) {
      setStatus('Could not create deck. Name may be empty or already used.')
      return
    }
    const deck = newDeckName.trim()
    setDeckInRoute(deck)
    setNewDeckName('')
    setNewDeckDescription('')
    setNewDeckVisibility('private')
    setStatus(`Deck created: ${deck}.`)
  }

  const onChangeVisibility = async (deckName, nextVisibility) => {
    const result = await setDeckVisibility(deckName, nextVisibility)
    if (!result.ok) {
      setStatus(result.error)
      return
    }
    setStatus(`Deck visibility updated to ${nextVisibility}.`)
  }

  const onIncorporateSharedDeck = async (deck) => {
    const result = await incorporatePublicDeck(deck.id)
    if (!result.ok) {
      setStatus(result.error)
      return
    }
    setDeckInRoute(result.deckName)
    setStatus(`Added public deck "${deck.deck}" to your collection (${result.copiedCards} cards).`)
  }

  const onDeleteDeck = async (deck) => {
    if (deck.total > 0) {
      setStatus(`Deck "${deck.deck}" has ${deck.total} cards. Move or delete its cards before deleting the deck.`)
      return
    }

    const confirmed = window.confirm(`Delete deck "${deck.deck}"? This cannot be undone.`)
    if (!confirmed) return

    const result = await deleteDeck(deck.deck)
    if (!result.ok) {
      setStatus(result.error)
      return
    }

    if (activeDeck === deck.deck) {
      const nextDeck = deckStats.find((item) => item.deck !== deck.deck)?.deck || ''
      setDeckInRoute(nextDeck, true)
    }
    setStatus(`Deck deleted: ${deck.deck}.`)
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
              <th>Action</th>
            </tr>
          </thead>
          {groupedDeckStats.map((group) => (
            <tbody key={group.label}>
              <tr className="deck-group-row">
                <td colSpan={6}>
                  <button
                    type="button"
                    className="deck-group-toggle"
                    onClick={() => toggleDeckGroup(group.label)}
                    aria-expanded={!collapsedGroups[group.label]}
                  >
                    <span className="deck-group-toggle-icon">{collapsedGroups[group.label] ? '+' : '-'}</span>
                    <span>{group.label}</span>
                    <span className="deck-group-toggle-count">{group.decks.length}</span>
                  </button>
                </td>
              </tr>
              {collapsedGroups[group.label]
                ? null
                : group.decks.map((deck) => {
                const isRenaming = renamingDeck === deck.deck
                const nextVisibility = deck.visibility === 'public' ? 'private' : 'public'
                return (
                  <tr key={deck.deck} className={activeDeck === deck.deck ? 'deck-row-active' : ''}>
                    <td>
                      <button
                        type="button"
                        className={`deck-select-button ${activeDeck === deck.deck ? 'deck-select-button-active' : ''}`}
                        onClick={() => selectDeckFromTable(deck.deck)}
                      >
                        {deck.deck}
                      </button>
                      <div className="deck-meta-badges">
                        <span className="deck-badge deck-badge-owner">Mine</span>
                        <button
                          type="button"
                          className={`deck-badge deck-badge-toggle ${deck.visibility === 'public' ? 'deck-badge-public' : 'deck-badge-private'}`}
                          onClick={() => onChangeVisibility(deck.deck, nextVisibility)}
                          title={`Click to make ${nextVisibility}`}
                        >
                          {deck.visibility === 'public' ? 'Public' : 'Private'}
                        </button>
                      </div>
                    </td>
                    <td>{deck.total}</td>
                    <td>{deck.due}</td>
                    <td>{deck.newCards}</td>
                    <td>{deck.mastered}</td>
                    <td>
                      {isRenaming ? (
                        <div className="actions-row compact-actions">
                          <input
                            className="inline-input"
                            value={renameDeckName}
                            onChange={(event) => setRenameDeckName(event.target.value)}
                            placeholder="New deck name"
                          />
                          <textarea
                            className="inline-input"
                            value={renameDeckDescription}
                            rows={2}
                            onChange={(event) => setRenameDeckDescription(event.target.value)}
                            placeholder="Optional deck explanation"
                          />
                          <button type="button" className="action-button action-good" onClick={onRenameDeck}>
                            Save
                          </button>
                          <button
                            type="button"
                            className="action-button action-button-secondary"
                            onClick={cancelRenameDeck}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="actions-row compact-actions">
                          <select
                            className="inline-input"
                            value={deck.visibility || 'private'}
                            onChange={(event) => onChangeVisibility(deck.deck, event.target.value)}
                          >
                            <option value="private">Private</option>
                            <option value="public">Public</option>
                          </select>
                          <button
                            type="button"
                            className="action-button action-button-secondary"
                            onClick={() => startRenameDeck(deck.deck)}
                          >
                            Rename
                          </button>
                          <button type="button" className="action-button action-bad" onClick={() => onDeleteDeck(deck)}>
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          ))}
          <tbody>
            <tr>
              <td>
                <input
                  className="inline-input"
                  value={newDeckName}
                  onChange={(event) => setNewDeckName(event.target.value)}
                  placeholder="New deck name"
                />
                <textarea
                  className="inline-input"
                  value={newDeckDescription}
                  onChange={(event) => setNewDeckDescription(event.target.value)}
                  rows={2}
                  placeholder="Optional deck explanation"
                />
                <select
                  className="inline-input"
                  value={newDeckVisibility}
                  onChange={(event) => setNewDeckVisibility(event.target.value)}
                >
                  <option value="private">Private</option>
                  <option value="public">Public</option>
                </select>
              </td>
              <td>0</td>
              <td>0</td>
              <td>0</td>
              <td>0</td>
              <td>
                <button type="button" className="action-button" onClick={onCreateDeck}>
                  Add Deck
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3 className="section-title">Public Decks From Other Users</h3>
      <div className="table-wrap">
        <table className="stats-table">
          <thead>
            <tr>
              <th>Deck</th>
              <th>Owner</th>
              <th>Total</th>
              <th>Due</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {sharedDecks.length === 0 ? (
              <tr>
                <td colSpan={5}>No public decks from other users are available in this topic yet.</td>
              </tr>
            ) : null}
            {sharedDecks.map((deck) => (
              <tr key={deck.id}>
                <td>
                  {deck.deck}
                  <div className="deck-meta-badges">
                    <span className="deck-badge deck-badge-shared">Shared</span>
                    <span className="deck-badge deck-badge-public">Public</span>
                  </div>
                </td>
                <td>{deck.ownerUsername || 'unknown'}</td>
                <td>{deck.total}</td>
                <td>{deck.due}</td>
                <td>
                  <button type="button" className="action-button action-button-secondary" onClick={() => onIncorporateSharedDeck(deck)}>
                    Add To My Study
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 ref={cardsSectionRef} className="section-title deck-cards-heading">
        <span>Cards in: {activeDeck || 'No deck selected'}</span>
        {activeDeckMeta ? (
          <span className="deck-meta-badges">
            <span className={`deck-badge ${activeDeckMeta.ownedByActor ? 'deck-badge-owner' : 'deck-badge-shared'}`}>
              {activeDeckMeta.ownedByActor ? 'Mine' : 'Shared'}
            </span>
            {activeDeckMeta.ownedByActor ? (
              <button
                type="button"
                className={`deck-badge deck-badge-toggle ${activeDeckMeta.visibility === 'public' ? 'deck-badge-public' : 'deck-badge-private'}`}
                onClick={() =>
                  onChangeVisibility(activeDeckMeta.deck, activeDeckMeta.visibility === 'public' ? 'private' : 'public')
                }
                title={`Click to make ${activeDeckMeta.visibility === 'public' ? 'private' : 'public'}`}
              >
                {activeDeckMeta.visibility === 'public' ? 'Public' : 'Private'}
              </button>
            ) : (
              <span
                className={`deck-badge ${activeDeckMeta.visibility === 'public' ? 'deck-badge-public' : 'deck-badge-private'}`}
              >
                {activeDeckMeta.visibility === 'public' ? 'Public' : 'Private'}
              </span>
            )}
          </span>
        ) : null}
      </h3>
      {activeDeckMeta?.description ? <p className="inline-note">{activeDeckMeta.description}</p> : null}

      <div className="table-wrap">
        <table className="stats-table card-table">
          <thead>
            <tr>
              <th>Front</th>
              <th>Back (translation)</th>
              <th>Context</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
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
                  value={newContext}
                  rows={2}
                  placeholder="Optional context"
                  onChange={(event) => setNewContext(event.target.value)}
                />
              </td>
              <td>
                <div className="actions-row compact-actions deck-affiliation-actions">
                  <span className="inline-note">Adding to: {activeDeck || 'custom'}</span>
                  <button type="button" className="action-button" onClick={addToSelectedDeck}>
                    Add
                  </button>
                </div>
              </td>
            </tr>
            {deckCards.length === 0 ? (
              <tr>
                <td colSpan={4}>No cards in this deck.</td>
              </tr>
            ) : null}
            {deckCards.map((card) => {
              const isEditing = editingId === card.id
              const isRecentlyMoved = recentlyMovedCardId === card.id
              return (
                <tr key={card.id} className={isRecentlyMoved ? 'card-row-moved' : ''}>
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
                        value={editContext}
                        rows={2}
                        onChange={(event) => setEditContext(event.target.value)}
                      />
                    ) : (
                      card.context || '-'
                    )}
                  </td>
                  <td>
                    {isEditing ? (
                      <div className="actions-row compact-actions deck-affiliation-actions">
                        <select className="inline-input" value={editDeck} onChange={(event) => setEditDeck(event.target.value)}>
                          {deckStats.map((deck) => (
                            <option key={deck.deck} value={deck.deck}>
                              {deck.deck}
                            </option>
                          ))}
                          {!deckStats.some((deck) => deck.deck === editDeck) && editDeck ? (
                            <option value={editDeck}>{editDeck}</option>
                          ) : null}
                        </select>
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
                      <div className="actions-row compact-actions deck-affiliation-actions">
                        <select
                          className="inline-input"
                          value={card.deck}
                          onChange={(event) => moveCardToDeck(card, event.target.value)}
                          aria-label={`Move card ${card.front} to deck`}
                        >
                          {deckStats.map((deck) => (
                            <option key={deck.deck} value={deck.deck}>
                              {deck.deck}
                            </option>
                          ))}
                        </select>
                        {isRecentlyMoved ? <span className="inline-note">Moved</span> : null}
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
          </tbody>
        </table>
      </div>
      <p className="inline-note">{status || `Showing ${deckCards.length} cards.`}</p>
    </section>
  )
}
