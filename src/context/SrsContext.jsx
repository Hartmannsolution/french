import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useJwtAuth } from './JwtAuthContext.jsx'
import { apiDelete, apiGet, apiPatch, apiPost } from '../lib/apiClient.js'

const BACKUP_RETENTION = 20
const CARD_PAGE_LIMIT = 200

const SrsContext = createContext(null)

function getSubjectFromPathname(pathname) {
  const segment = String(pathname || '/')
    .split('/')
    .filter(Boolean)[0]
  const normalized = String(segment || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
  if (!normalized || normalized === 'login') return 'francais'
  return normalized || 'francais'
}

function normalizeDeckStats(rows) {
  return (rows || []).map((deck) => ({
    id: String(deck._id),
    deck: deck.name,
    description: String(deck.description || ''),
    ownerUsername: String(deck.ownerUsername || ''),
    visibility: String(deck.visibility || 'private'),
    canEdit: deck.canEdit !== false,
    ownedByActor: deck.ownedByActor !== false,
    total: Number(deck.total || 0),
    due: Number(deck.due || 0),
    newCards: Number(deck.newCards || 0),
    mastered: Number(deck.mastered || 0),
  }))
}

function mapCards(rows, deckNameById) {
  return (rows || []).map((card) => ({
    id: String(card._id),
    front: card.front || '',
    back: card.back || '',
    context: card.context || card.examples || '',
    deck: deckNameById.get(String(card.deckId)) || 'unknown',
    section: card.section || 'root',
    sourceName: card.sourceName || 'local_collection',
    line: Number(card.sourceLine || 0),
    type: card.type || 'stored',
    createdAt: card.createdAt ? new Date(card.createdAt).getTime() : Date.now(),
    updatedAt: card.updatedAt ? new Date(card.updatedAt).getTime() : undefined,
  }))
}

function toDeckMaps(deckStats) {
  const byName = new Map()
  const byId = new Map()
  for (const deck of deckStats) {
    byName.set(deck.deck, deck.id)
    byId.set(deck.id, deck.deck)
  }
  return { byName, byId }
}

function isNonEmptyText(value) {
  return String(value || '').trim().length > 0
}

export function SrsProvider({ children }) {
  const location = useLocation()
  const { loading: authLoading, enabled: authEnabled, isAuthenticated } = useJwtAuth()
  const subject = useMemo(() => getSubjectFromPathname(location.pathname), [location.pathname])
  const [cards, setCards] = useState([])
  const [dueCards, setDueCards] = useState([])
  const [practiceDueCards, setPracticeDueCards] = useState([])
  const [deckStats, setDeckStats] = useState([])
  const [practiceDecks, setPracticeDecks] = useState([])
  const [reviewStats, setReviewStats] = useState({
    reviewedToday: 0,
    retentionRate: 0,
    streak: 0,
    totalReviews: 0,
  })
  const [backups, setBackups] = useState([])
  const [progress] = useState({})

  const deckMaps = useMemo(() => toDeckMaps(deckStats), [deckStats])

  const fetchAllCards = useCallback(async () => {
    const cardsById = new Map()
    let offset = 0

    // The API caps page size at 200, so we page until no more rows are returned.
    while (true) {
      const page = await apiGet('/cards', {
        limit: CARD_PAGE_LIMIT,
        offset,
        sort: 'updatedAt',
        order: 'desc',
      })
      for (const card of page || []) {
        if (!card?._id) continue
        cardsById.set(String(card._id), card)
      }
      if (!Array.isArray(page) || page.length < CARD_PAGE_LIMIT) break
      offset += CARD_PAGE_LIMIT
    }

    return Array.from(cardsById.values())
  }, [])

  const refreshQueues = useCallback(
    async (selectedDeckNames = practiceDecks, currentDeckStats = deckStats) => {
      const localMaps = toDeckMaps(currentDeckStats)
      const selectedDeckIds = selectedDeckNames
        .map((name) => localMaps.byName.get(name))
        .filter(Boolean)

      const allQueue = await apiGet('/review-queue')
      const filteredQueue = selectedDeckIds.length
        ? await apiGet('/review-queue', { deckId: selectedDeckIds })
        : allQueue

      setDueCards(mapCards(allQueue.items || [], localMaps.byId))
      setPracticeDueCards(mapCards(filteredQueue.items || [], localMaps.byId))
    },
    [practiceDecks, deckStats],
  )

  const refreshAll = useCallback(async () => {
    const [decksRes, cardsRes, statsRes, settingsRes] = await Promise.all([
      apiGet('/decks', { includeStats: 'true' }),
      fetchAllCards(),
      apiGet('/stats/overview'),
      apiGet('/settings'),
    ])

    const nextDeckStats = normalizeDeckStats(decksRes)
    const maps = toDeckMaps(nextDeckStats)

    setDeckStats(nextDeckStats)
    setCards(mapCards(cardsRes, maps.byId))

    const selectedDeckIds = Array.isArray(settingsRes.practiceDeckIds)
      ? settingsRes.practiceDeckIds.map((id) => String(id))
      : []
    const scopedSelectedDeckIds = selectedDeckIds.filter((id) => maps.byId.has(id))
    const selectedDeckNames = scopedSelectedDeckIds
      .map((id) => maps.byId.get(id))
      .filter(Boolean)

    setPracticeDecks(selectedDeckNames)
    setReviewStats({
      reviewedToday: Number(statsRes.reviewedToday || 0),
      retentionRate: Number(statsRes.retentionRate || 0),
      streak: Number(statsRes.currentStreak || 0),
      totalReviews: Number(statsRes.totalReviews || 0),
    })

    const allQueue = await apiGet('/review-queue')
    const filteredQueue = scopedSelectedDeckIds.length
      ? await apiGet('/review-queue', { deckId: scopedSelectedDeckIds })
      : allQueue

    setDueCards(mapCards(allQueue.items || [], maps.byId))
    setPracticeDueCards(mapCards(filteredQueue.items || [], maps.byId))
  }, [fetchAllCards])

  useEffect(() => {
    // Prevent showing previous subject data while the new subject is loading.
    setCards([])
    setDueCards([])
    setPracticeDueCards([])
    setDeckStats([])
    setPracticeDecks([])

    if (authLoading) {
      return
    }

    if (authEnabled && !isAuthenticated) {
      return
    }

    refreshAll().catch((error) => {
      console.error('Failed to load SRS data:', error)
    })
  }, [refreshAll, subject, authLoading, authEnabled, isAuthenticated])

  const ensureDeckId = useCallback(
    async (deckName) => {
      const trimmed = String(deckName || '').trim()
      if (!trimmed) return null
      const existing = deckMaps.byName.get(trimmed)
      if (existing) return existing
      const created = await apiPost('/decks', { name: trimmed })
      await refreshAll()
      return String(created._id)
    },
    [deckMaps.byName, refreshAll],
  )

  const setPracticeDeckSelection = useCallback(
    async (nextDeckNames) => {
      const names = Array.isArray(nextDeckNames)
        ? nextDeckNames.map((name) => String(name || '').trim()).filter(Boolean)
        : []
      const ids = names.map((name) => deckMaps.byName.get(name)).filter(Boolean)

      await apiPatch('/settings', { practiceDeckIds: ids })
      setPracticeDecks(names)
      await refreshQueues(names)
    },
    [deckMaps.byName, refreshQueues],
  )

  const gradeCard = useCallback(
    async (cardId, grade) => {
      try {
        await apiPost('/reviews', { cardId, grade })
        await refreshAll()
        return true
      } catch (error) {
        console.warn('gradeCard failed:', error)
        return false
      }
    },
    [refreshAll, refreshQueues],
  )

  const resetProgress = useCallback(async () => {
    await apiDelete('/review-progress')
    await refreshAll()
  }, [refreshAll])

  const addCard = useCallback(
    async ({ front, back, context, deck }) => {
      if (!isNonEmptyText(front) || !isNonEmptyText(back)) {
        return { ok: false, error: 'Please fill both front and back before saving.' }
      }

      try {
        const deckId = await ensureDeckId(deck || 'custom')
        if (!deckId) {
          return { ok: false, error: 'Please choose a valid deck before saving.' }
        }
        await apiPost('/cards', {
          deckId,
          front,
          back,
          context: context || '',
        })
        await refreshAll()
        return { ok: true, error: '' }
      } catch (error) {
        console.warn('addCard failed:', error)
        return {
          ok: false,
          error: error?.message || 'Could not save card due to a server error.',
        }
      }
    },
    [ensureDeckId, refreshAll],
  )

  const importCards = useCallback(
    async (rawCards) => {
      const list = Array.isArray(rawCards) ? rawCards : []
      let imported = 0
      for (const card of list) {
        const result = await addCard(card)
        if (result.ok) imported += 1
      }
      return imported
    },
    [addCard],
  )

  const clearAllCards = useCallback(async () => {
    await apiDelete('/cards', { all: 'true' })
    await refreshAll()
  }, [refreshAll])

  const updateCard = useCallback(
    async (cardId, updates) => {
      try {
        const payload = {}
        if (updates.front !== undefined) {
          if (!isNonEmptyText(updates.front)) return false
          payload.front = updates.front
        }
        if (updates.back !== undefined) {
          if (!isNonEmptyText(updates.back)) return false
          payload.back = updates.back
        }
        if (updates.context !== undefined) {
          payload.context = updates.context || ''
        }
        if (updates.deck !== undefined) {
          const deckId = await ensureDeckId(updates.deck)
          if (!deckId) return false
          payload.deckId = deckId
        }
        await apiPatch(`/cards/${cardId}`, payload)
        await refreshAll()
        return true
      } catch (error) {
        console.warn('updateCard failed:', error)
        return false
      }
    },
    [ensureDeckId, refreshAll],
  )

  const renameDeck = useCallback(
    async (fromDeck, toDeck, description = undefined) => {
      try {
        const deckId = deckMaps.byName.get(fromDeck)
        if (!deckId || !isNonEmptyText(toDeck)) return false
        const payload = { name: toDeck }
        if (description !== undefined) {
          payload.description = description
        }
        await apiPatch(`/decks/${deckId}`, payload)
        await refreshAll()
        return true
      } catch (error) {
        console.warn('renameDeck failed:', error)
        return false
      }
    },
    [deckMaps.byName, refreshAll],
  )

  const createDeck = useCallback(
    async (deckName, description = '', visibility = 'private') => {
      try {
        if (!isNonEmptyText(deckName)) return false
        await apiPost('/decks', { name: deckName, description, visibility })
        await refreshAll()
        return true
      } catch (error) {
        console.warn('createDeck failed:', error)
        return false
      }
    },
    [refreshAll],
  )

  const setDeckVisibility = useCallback(
    async (deckName, visibility) => {
      try {
        const deckId = deckMaps.byName.get(deckName)
        if (!deckId) {
          return { ok: false, error: 'Deck not found.' }
        }
        await apiPatch(`/decks/${deckId}`, { visibility })
        await refreshAll()
        return { ok: true, error: '' }
      } catch (error) {
        console.warn('setDeckVisibility failed:', error)
        return {
          ok: false,
          error: error?.message || 'Could not update deck visibility.',
        }
      }
    },
    [deckMaps.byName, refreshAll],
  )

  const listSharedDecks = useCallback(async () => {
    try {
      const rows = await apiGet('/decks', { includeStats: 'true', includeShared: 'true' })
      return normalizeDeckStats(rows).filter((deck) => !deck.ownedByActor && deck.visibility === 'public')
    } catch (error) {
      console.warn('listSharedDecks failed:', error)
      return []
    }
  }, [])

  const incorporatePublicDeck = useCallback(
    async (deckId) => {
      try {
        if (!deckId) {
          return { ok: false, error: 'Deck not found.' }
        }
        const result = await apiPost(`/decks/${deckId}/incorporate`, {})
        await refreshAll()
        return {
          ok: true,
          deckName: result?.deck?.name || '',
          copiedCards: Number(result?.copiedCards || 0),
          error: '',
        }
      } catch (error) {
        console.warn('incorporatePublicDeck failed:', error)
        return {
          ok: false,
          deckName: '',
          copiedCards: 0,
          error: error?.message || 'Could not incorporate deck.',
        }
      }
    },
    [refreshAll],
  )

  const deleteDeck = useCallback(
    async (deckName) => {
      try {
        const deckId = deckMaps.byName.get(deckName)
        if (!deckId) {
          return { ok: false, error: 'Deck not found.' }
        }
        await apiDelete(`/decks/${deckId}`)
        await refreshAll()
        return { ok: true, error: '' }
      } catch (error) {
        console.warn('deleteDeck failed:', error)
        return {
          ok: false,
          error: error?.message || 'Could not delete deck.',
        }
      }
    },
    [deckMaps.byName, refreshAll],
  )

  const deleteCard = useCallback(
    async (cardId) => {
      try {
        await apiDelete(`/cards/${cardId}`)
        await refreshAll()
        return true
      } catch (error) {
        console.warn('deleteCard failed:', error)
        return false
      }
    },
    [refreshAll],
  )

  const createBackupSnapshot = useCallback(async () => {
    const snapshot = await apiGet('/export')
    setBackups((prev) => [snapshot, ...prev].slice(0, BACKUP_RETENTION))
    return snapshot
  }, [])

  const restoreLatestBackup = useCallback(async () => {
    const latest = backups[0]
    if (!latest) return false
    await apiPost('/import', latest)
    await refreshAll()
    return true
  }, [backups, refreshAll])

  const restoreFromSnapshot = useCallback(
    async (snapshot) => {
      if (!snapshot) return false
      await apiPost('/import', snapshot)
      await refreshAll()
      return true
    },
    [refreshAll],
  )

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
    setDeckVisibility,
    listSharedDecks,
    incorporatePublicDeck,
    deleteDeck,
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
