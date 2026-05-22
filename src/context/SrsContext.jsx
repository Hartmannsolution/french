import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import cleanStableData from '../../french_spaced_repetition_clean_stable.json'

const CARDS_KEY = 'french_srs_cards_v1'
const PROGRESS_KEY = 'french_srs_progress_v1'
const LOG_KEY = 'french_srs_review_log_v1'
const LEGACY_USER_CARDS_KEY = 'french_srs_user_cards_v1'
const BACKUPS_KEY = 'french_srs_backups_v1'
const PRACTICE_DECKS_KEY = 'french_srs_practice_decks_v1'
const MANUAL_DECKS_KEY = 'french_srs_manual_decks_v1'
const BACKUP_INTERVAL_MS = 15 * 60 * 1000
const BACKUP_RETENTION = 20

const SrsContext = createContext(null)

function slug(value) {
  return String(value)
    .toLowerCase()
    .replace(/\.md$/i, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function cleanText(text) {
  if (!text) return ''
  let value = String(text)
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()

  value = value.replace(/^[-*]\s+/, '').trim()

  for (;;) {
    const unwrapped = value
      .replace(/^"(.*)"$/, '$1')
      .replace(/^“(.*)”$/, '$1')
      .replace(/^'(.*)'$/, '$1')
      .trim()
    if (unwrapped === value) break
    value = unwrapped
  }

  return value
}

function normalizeDeckName(value, fallback = 'custom') {
  const cleaned = cleanText(value)
  return cleaned || fallback
}

function splitBilingual(text) {
  const cleaned = cleanText(text)
  const match = cleaned.match(/^(.*?)\s[-–—]\s(.*)$/)
  if (!match) return null
  return {
    front: cleanText(match[1]),
    back: cleanText(match[2]),
  }
}

function splitBackAndExamples(backText) {
  const cleanedBack = cleanText(backText)
  const exMatch = cleanedBack.match(/^(.*?)(?:\s*\(?\s*(?:ex\.?|example\(?s?\)?)\s*:\s*)(.*)$/i)
  if (!exMatch) {
    return {
      back: cleanedBack,
      examples: '',
    }
  }

  return {
    back: cleanText(exMatch[1]),
    examples: cleanExamples(exMatch[2].replace(/\)?\s*$/, '')),
  }
}

function cleanExamples(text) {
  return cleanText(text)
    .replace(/^-\s*/, '')
    .trim()
}

function isHeaderRow(cells) {
  const joined = cells.join(' | ').toLowerCase()
  return (
    joined.includes('french word/phrase') ||
    joined.includes('english translation') ||
    joined.includes('expression française') ||
    joined.includes('traduction anglaise') ||
    joined.includes('usage examples') ||
    joined.includes('danish | french')
  )
}

function isSingleWordFront(front) {
  const value = cleanText(front)
  if (!value) return false
  return value.split(/\s+/).length === 1
}

function resolveDeck(sourceName, front) {
  const baseDeck = slug(sourceName)
  if (baseDeck === 'lexpressions' && isSingleWordFront(front)) {
    return 'mots'
  }
  return baseDeck
}

function toCard(sourceName, sectionPath, item, index) {
  const sourceDeck = slug(sourceName)
  const section = slug(sectionPath.join('_') || 'root')

  const base = {
    id: item.id || `${sourceDeck}_${item.line || 0}_${index}`,
    deck: sourceDeck,
    section,
    sourceName,
    line: item.line,
    type: item.type,
  }

  if (item.prompt && item.answer) {
    const parsed = splitBackAndExamples(item.answer)
    return {
      ...base,
      front: cleanText(item.prompt),
      back: parsed.back,
      examples: cleanExamples(item.examples || parsed.examples),
      deck: resolveDeck(sourceName, cleanText(item.prompt)),
    }
  }

  if (item.type === 'table_row' && Array.isArray(item.cells)) {
    const cells = item.cells.map(cleanText).filter(Boolean)
    if (cells.length < 2 || isHeaderRow(cells)) return null

    if (cells.length >= 7) {
      const back = [
        `je: ${cells[1] || '-'}`,
        `tu: ${cells[2] || '-'}`,
        `il/elle/on: ${cells[3] || '-'}`,
        `nous: ${cells[4] || '-'}`,
        `vous: ${cells[5] || '-'}`,
        `ils/elles: ${cells[6] || '-'}`,
      ].join(' | ')
      return {
        ...base,
        front: cells[0],
        back,
        examples: cleanExamples(cells[7] || ''),
        deck: resolveDeck(sourceName, cells[0]),
      }
    }

    if (cells.length >= 3) {
      return {
        ...base,
        front: cells[0],
        back: cells[1],
        examples: cleanExamples(cells.slice(2).join(' | ')),
        deck: resolveDeck(sourceName, cells[0]),
      }
    }

    return {
      ...base,
      front: cells[0],
      back: cells[1],
      examples: '',
      deck: resolveDeck(sourceName, cells[0]),
    }
  }

  if (item.text) {
    const parsed = splitBilingual(item.text)
    if (!parsed) return null
    return {
      ...base,
      front: parsed.front,
      back: parsed.back,
      examples: '',
      deck: resolveDeck(sourceName, parsed.front),
    }
  }

  return null
}

function buildCards(data) {
  if (Array.isArray(data?.cards)) {
    return data.cards
      .map((card) => normalizeStoredCard(card, 'clean_stable'))
      .filter(Boolean)
      .filter((card) => !card.front.includes('\\1') && !card.back.includes('\\1') && !card.examples.includes('\\1'))
  }

  const cards = []
  for (const source of data.sources || []) {
    for (const section of source.sections || []) {
      section.items.forEach((item, index) => {
        const card = toCard(source.filename, section.heading_path || [], item, index)
        if (!card) return
        if (!card.front || !card.back) return
        if (card.front.includes('\\1') || card.back.includes('\\1')) return
        cards.push(card)
      })
    }
  }
  return cards
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // no-op
  }
}

function normalizeInputCard(card) {
  const front = cleanText(card?.front)
  const back = cleanText(card?.back)
  const examples = cleanExamples(card?.examples || '')
  if (!front || !back) return null

  return {
    id: card?.id || `user_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    front,
    back,
    examples,
    deck: normalizeDeckName(card?.deck || 'custom'),
    section: slug(card?.section || 'user_added'),
    sourceName: card?.sourceName || 'local_collection',
    line: 0,
    type: card?.type || 'user_basic',
    createdAt: card?.createdAt || Date.now(),
  }
}

function normalizeStoredCard(card, fallbackType = 'stored') {
  const front = cleanText(card?.front)
  const back = cleanText(card?.back)
  const examples = cleanExamples(card?.examples || '')
  if (!front || !back) return null

  const id = card?.id || `card_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  return {
    id,
    front,
    back,
    examples,
    deck: normalizeDeckName(card?.deck || 'custom'),
    section: slug(card?.section || 'root'),
    sourceName: card?.sourceName || 'local_collection',
    line: Number(card?.line || 0),
    type: card?.type || fallbackType,
    createdAt: card?.createdAt || Date.now(),
  }
}

function mergeById(cards) {
  const map = new Map()
  for (const card of cards) {
    if (!card?.id) continue
    map.set(card.id, card)
  }
  return Array.from(map.values())
}

function buildInitialCards() {
  const persisted = loadJson(CARDS_KEY, null)
  if (Array.isArray(persisted) && persisted.length > 0) {
    const normalized = persisted
      .map((card) => normalizeStoredCard(card))
      .filter(Boolean)
      .filter((card) => !card.front.includes('\\1') && !card.back.includes('\\1'))

    const sourceCards = buildCards(cleanStableData)
    const sourceById = new Map(sourceCards.map((card) => [card.id, card]))
    const existingIds = new Set(normalized.map((card) => card.id))

    const migrated = normalized.map((card) => {
      const sourceCard = sourceById.get(card.id)
      if (!sourceCard) return card
      return {
        ...card,
        front: sourceCard.front,
        back: sourceCard.back,
        examples: sourceCard.examples || '',
        // Preserve user deck moves/renames across reloads.
        deck: normalizeDeckName(card.deck, sourceCard.deck),
        section: sourceCard.section,
        type: sourceCard.type,
        line: sourceCard.line,
        sourceName: sourceCard.sourceName,
      }
    })

    const missingSourceCards = sourceCards.filter((card) => !existingIds.has(card.id))
    const next = [...migrated, ...missingSourceCards]
    saveJson(CARDS_KEY, next)
    return next
  }

  const baseCards = buildCards(cleanStableData)
  const legacyUserCards = loadJson(LEGACY_USER_CARDS_KEY, [])
    .map((card) => normalizeInputCard(card))
    .filter(Boolean)

  const seeded = mergeById([...baseCards, ...legacyUserCards])
  saveJson(CARDS_KEY, seeded)
  return seeded
}

function buildSnapshot({ cards, progress, reviewLog }) {
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    data: {
      [CARDS_KEY]: cards,
      [PROGRESS_KEY]: progress,
      [LOG_KEY]: reviewLog,
    },
  }
}

function computeNextState(prevState, grade) {
  const now = Date.now()
  const ease = prevState?.ease || 2.5
  const intervalDays = prevState?.intervalDays || 0
  const reps = prevState?.reps || 0
  const lapses = prevState?.lapses || 0

  let nextEase = ease
  let nextInterval = intervalDays
  let nextLapses = lapses

  if (grade === 'again') {
    nextEase = Math.max(1.3, ease - 0.2)
    nextInterval = 1
    nextLapses += 1
  } else if (grade === 'hard') {
    nextEase = Math.max(1.3, ease - 0.15)
    nextInterval = reps === 0 ? 1 : Math.max(1, Math.round(intervalDays * 1.2))
  } else if (grade === 'good') {
    nextInterval = reps === 0 ? 2 : Math.max(1, Math.round(intervalDays * ease))
  } else {
    nextEase = ease + 0.05
    nextInterval = reps === 0 ? 4 : Math.max(2, Math.round(intervalDays * (ease + 0.25)))
  }

  return {
    ease: Number(nextEase.toFixed(2)),
    intervalDays: nextInterval,
    reps: reps + 1,
    lapses: nextLapses,
    dueAt: now + nextInterval * 24 * 60 * 60 * 1000,
    lastGrade: grade,
    lastReviewedAt: now,
  }
}

function toDayKey(ts) {
  return new Date(ts).toISOString().slice(0, 10)
}

function computeStreak(log) {
  const byDay = new Set(log.map((entry) => entry.day))
  let streak = 0
  const date = new Date()

  for (;;) {
    const key = date.toISOString().slice(0, 10)
    if (!byDay.has(key)) break
    streak += 1
    date.setDate(date.getDate() - 1)
  }

  return streak
}

export function SrsProvider({ children }) {
  const [cards, setCards] = useState(() => buildInitialCards())
  const [progress, setProgress] = useState(() => loadJson(PROGRESS_KEY, {}))
  const [reviewLog, setReviewLog] = useState(() => loadJson(LOG_KEY, []))
  const [backups, setBackups] = useState(() => loadJson(BACKUPS_KEY, []))
  const [manualDecks, setManualDecks] = useState(() => {
    const stored = loadJson(MANUAL_DECKS_KEY, null)
    return Array.isArray(stored)
      ? Array.from(new Set(stored.map((deck) => normalizeDeckName(deck, '')).filter(Boolean)))
      : []
  })
  const [practiceDecks, setPracticeDecks] = useState(() => {
    const stored = loadJson(PRACTICE_DECKS_KEY, null)
    return Array.isArray(stored) ? stored.filter((deck) => typeof deck === 'string') : []
  })

  useEffect(() => {
    saveJson(CARDS_KEY, cards)
  }, [cards])

  const dueCards = useMemo(() => {
    const now = Date.now()
    return cards
      .filter((card) => {
        const state = progress[card.id]
        return !state || (state.dueAt || 0) <= now
      })
      .sort((a, b) => {
        const aDue = progress[a.id]?.dueAt || 0
        const bDue = progress[b.id]?.dueAt || 0
        return aDue - bDue
      })
  }, [cards, progress])

  const practiceDueCards = useMemo(() => {
    if (practiceDecks.length === 0) return dueCards
    const selected = new Set(practiceDecks)
    return dueCards.filter((card) => selected.has(card.deck))
  }, [dueCards, practiceDecks])

  const deckStats = useMemo(() => {
    const byDeck = new Map()
    const now = Date.now()

    for (const card of cards) {
      const state = progress[card.id]
      const due = !state || (state.dueAt || 0) <= now
      const isNew = !state || state.reps === 0
      const mastered = !!state && state.reps >= 3 && state.intervalDays >= 21

      if (!byDeck.has(card.deck)) {
        byDeck.set(card.deck, {
          deck: card.deck,
          total: 0,
          due: 0,
          newCards: 0,
          mastered: 0,
        })
      }

      const row = byDeck.get(card.deck)
      row.total += 1
      row.due += due ? 1 : 0
      row.newCards += isNew ? 1 : 0
      row.mastered += mastered ? 1 : 0
    }

    for (const deck of manualDecks) {
      if (!byDeck.has(deck)) {
        byDeck.set(deck, {
          deck,
          total: 0,
          due: 0,
          newCards: 0,
          mastered: 0,
        })
      }
    }

    return Array.from(byDeck.values()).sort((a, b) => b.total - a.total)
  }, [cards, progress, manualDecks])

  const reviewStats = useMemo(() => {
    const today = toDayKey(Date.now())
    const reviewedToday = reviewLog.filter((entry) => entry.day === today).length
    const successful = reviewLog.filter((entry) => entry.grade !== 'again').length
    const retentionRate = reviewLog.length ? Math.round((successful / reviewLog.length) * 100) : 0
    return {
      reviewedToday,
      retentionRate,
      streak: computeStreak(reviewLog),
      totalReviews: reviewLog.length,
    }
  }, [reviewLog])

  const gradeCard = (cardId, grade) => {
    setProgress((prev) => {
      const next = {
        ...prev,
        [cardId]: computeNextState(prev[cardId], grade),
      }
      saveJson(PROGRESS_KEY, next)
      return next
    })

    setReviewLog((prev) => {
      const entry = { cardId, grade, at: Date.now(), day: toDayKey(Date.now()) }
      const next = [entry, ...prev].slice(0, 5000)
      saveJson(LOG_KEY, next)
      return next
    })
  }

  const resetProgress = () => {
    setProgress({})
    setReviewLog([])
    saveJson(PROGRESS_KEY, {})
    saveJson(LOG_KEY, [])
  }

  const addCard = ({ front, back, examples, deck }) => {
    const normalized = normalizeInputCard({ front, back, examples, deck })
    if (!normalized) return false

    setCards((prev) => {
      const next = [normalized, ...prev]
      saveJson(CARDS_KEY, next)
      return next
    })
    return true
  }

  const importCards = (rawCards) => {
    const prepared = Array.isArray(rawCards)
      ? rawCards.map(normalizeInputCard).filter(Boolean)
      : []

    if (prepared.length === 0) return 0

    setCards((prev) => {
      const byId = new Map(prev.map((card) => [card.id, card]))
      for (const card of prepared) {
        byId.set(card.id, card)
      }
      const next = Array.from(byId.values())
      saveJson(CARDS_KEY, next)
      return next
    })

    return prepared.length
  }

  const clearAllCards = () => {
    setCards([])
    setManualDecks([])
    setProgress({})
    setReviewLog([])
    saveJson(CARDS_KEY, [])
    saveJson(MANUAL_DECKS_KEY, [])
    saveJson(PROGRESS_KEY, {})
    saveJson(LOG_KEY, [])
  }

  const updateCard = (cardId, updates) => {
    let changed = false

    setCards((prev) => {
      const next = prev.map((card) => {
        if (card.id !== cardId) return card

        const front = cleanText(updates?.front ?? card.front)
        const back = cleanText(updates?.back ?? card.back)
        const examples = cleanExamples(updates?.examples ?? card.examples)
        const deck = normalizeDeckName(updates?.deck ?? card.deck, card.deck)

        if (!front || !back || !deck) {
          return card
        }

        changed = true
        return {
          ...card,
          front,
          back,
          examples,
          deck,
          updatedAt: Date.now(),
        }
      })

      if (changed) {
        saveJson(CARDS_KEY, next)
      }

      return next
    })

    return changed
  }

  const renameDeck = (fromDeck, toDeck) => {
    const source = normalizeDeckName(fromDeck, '')
    const target = normalizeDeckName(toDeck, '')
    if (!source || !target) return false
    if (source === target) return true

    const exists = cards.some((card) => card.deck === source) || manualDecks.includes(source)
    if (!exists) return false

    const nextCards = cards.map((card) =>
      card.deck === source
        ? {
            ...card,
            deck: target,
            updatedAt: Date.now(),
          }
        : card,
    )

    const nextPracticeDecks = Array.from(
      new Set(practiceDecks.map((deck) => (deck === source ? target : deck))),
    )
    const nextManualDecks = Array.from(
      new Set(manualDecks.map((deck) => (deck === source ? target : deck))),
    )

    setCards(nextCards)
    setPracticeDecks(nextPracticeDecks)
    setManualDecks(nextManualDecks)
    saveJson(CARDS_KEY, nextCards)
    saveJson(PRACTICE_DECKS_KEY, nextPracticeDecks)
    saveJson(MANUAL_DECKS_KEY, nextManualDecks)
    return true
  }

  const createDeck = (deckName) => {
    const deck = normalizeDeckName(deckName, '')
    if (!deck) return false

    const existsInCards = cards.some((card) => card.deck === deck)
    const existsInManual = manualDecks.includes(deck)
    if (existsInCards || existsInManual) return false

    const nextManualDecks = [deck, ...manualDecks]
    setManualDecks(nextManualDecks)
    saveJson(MANUAL_DECKS_KEY, nextManualDecks)
    return true
  }

  const deleteCard = (cardId) => {
    const exists = cards.some((card) => card.id === cardId)
    if (!exists) return false

    const nextCards = cards.filter((card) => card.id !== cardId)
    const nextProgress = Object.fromEntries(
      Object.entries(progress).filter(([key]) => key !== cardId),
    )
    const nextReviewLog = reviewLog.filter((entry) => entry.cardId !== cardId)

    setCards(nextCards)
    setProgress(nextProgress)
    setReviewLog(nextReviewLog)
    saveJson(CARDS_KEY, nextCards)
    saveJson(PROGRESS_KEY, nextProgress)
    saveJson(LOG_KEY, nextReviewLog)

    return true
  }

  const setPracticeDeckSelection = (nextDecks) => {
    const next = Array.isArray(nextDecks)
      ? nextDecks
          .map((deck) => (typeof deck === 'string' ? normalizeDeckName(deck, '') : ''))
          .filter(Boolean)
      : []
    setPracticeDecks(next)
    saveJson(PRACTICE_DECKS_KEY, next)
  }

  const createBackupSnapshot = () => {
    const snapshot = buildSnapshot({ cards, progress, reviewLog })
    setBackups((prev) => {
      const next = [snapshot, ...prev].slice(0, BACKUP_RETENTION)
      saveJson(BACKUPS_KEY, next)
      return next
    })
    return snapshot
  }

  const restoreLatestBackup = () => {
    const latest = backups[0]
    if (!latest?.data) return false

    const nextCards = Array.isArray(latest.data[CARDS_KEY])
      ? latest.data[CARDS_KEY].map((card) => normalizeStoredCard(card)).filter(Boolean)
      : mergeById([
          ...buildCards(cleanStableData),
          ...(latest.data[LEGACY_USER_CARDS_KEY] || []).map((card) => normalizeInputCard(card)).filter(Boolean),
        ])

    const nextProgress = latest.data[PROGRESS_KEY] || {}
    const nextReviewLog = latest.data[LOG_KEY] || []

    setCards(nextCards)
    setProgress(nextProgress)
    setReviewLog(nextReviewLog)
    saveJson(CARDS_KEY, nextCards)
    saveJson(PROGRESS_KEY, nextProgress)
    saveJson(LOG_KEY, nextReviewLog)
    return true
  }

  const restoreFromSnapshot = (snapshot) => {
    if (!snapshot?.data) return false

    const nextCards = Array.isArray(snapshot.data[CARDS_KEY])
      ? snapshot.data[CARDS_KEY].map((card) => normalizeStoredCard(card)).filter(Boolean)
      : mergeById([
          ...buildCards(cleanStableData),
          ...(snapshot.data[LEGACY_USER_CARDS_KEY] || []).map((card) => normalizeInputCard(card)).filter(Boolean),
        ])

    const nextProgress = snapshot.data[PROGRESS_KEY] || {}
    const nextReviewLog = snapshot.data[LOG_KEY] || []

    setCards(nextCards)
    setProgress(nextProgress)
    setReviewLog(nextReviewLog)
    saveJson(CARDS_KEY, nextCards)
    saveJson(PROGRESS_KEY, nextProgress)
    saveJson(LOG_KEY, nextReviewLog)
    return true
  }

  useEffect(() => {
    const intervalId = setInterval(() => {
      const snapshot = buildSnapshot({ cards, progress, reviewLog })
      setBackups((prev) => {
        const next = [snapshot, ...prev].slice(0, BACKUP_RETENTION)
        saveJson(BACKUPS_KEY, next)
        return next
      })
    }, BACKUP_INTERVAL_MS)

    return () => clearInterval(intervalId)
  }, [cards, progress, reviewLog])

  const value = {
    cards,
    dueCards,
    practiceDueCards,
    practiceDecks,
    setPracticeDeckSelection,
    deckStats,
    reviewStats,
    progress,
    gradeCard,
    resetProgress,
    addCard,
    importCards,
    clearAllCards,
    updateCard,
    renameDeck,
    createDeck,
    deleteCard,
    backups,
    createBackupSnapshot,
    restoreLatestBackup,
    restoreFromSnapshot,
  }

  return <SrsContext.Provider value={value}>{children}</SrsContext.Provider>
}

export function useSrs() {
  const context = useContext(SrsContext)
  if (!context) {
    throw new Error('useSrs must be used inside SrsProvider')
  }
  return context
}
