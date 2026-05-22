import fs from 'node:fs'

const SOURCE_FILE = 'french_spaced_repetition_source.json'
const OUTPUT_FILE = 'french_spaced_repetition_clean_stable.json'

const source = JSON.parse(fs.readFileSync(SOURCE_FILE, 'utf8'))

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

function cleanExamples(text) {
  return cleanText(text).replace(/^-\s*/, '')
}

function isHeaderText(text) {
  const t = cleanText(text).toLowerCase()
  if (!t) return true
  return (
    t.startsWith('#') ||
    t === 'french word/phrase' ||
    t === 'english translation' ||
    t === 'usage examples' ||
    t === 'verb' ||
    t === 'danish' ||
    t === 'french' ||
    t.includes('conjugaison des verbes')
  )
}

function splitBilingual(text) {
  const cleaned = cleanText(text)
  const match = cleaned.match(/^(.*?)\s[-–—]\s(.*)$/)
  if (!match) return null

  let back = cleanText(match[2])
  let examples = ''
  const exMatch = back.match(/^(.*?)(?:\s+(?:ex\.?|example\(?s?\)?):\s*)(.*)$/i)
  if (exMatch) {
    back = cleanText(exMatch[1])
    examples = cleanExamples(exMatch[2])
  }

  return {
    front: cleanText(match[1]),
    back,
    examples,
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

function isConjugationRow(cells) {
  return cells.length >= 7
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

function extractFromItem(sourceName, sectionPath, item, index) {
  const sourceDeck = slug(sourceName)
  const section = slug((sectionPath || []).join('_') || 'root')

  const base = {
    id: item.id || `${sourceDeck}_${item.line || 0}_${index}`,
    deck: sourceDeck,
    section,
    sourceName,
    line: Number(item.line || 0),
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
    if (cells.length < 2) return null

    const joinedLower = cells.join(' | ').toLowerCase()
    if (
      joinedLower.includes('french word/phrase') ||
      joinedLower.includes('english translation') ||
      joinedLower.includes('expression française') ||
      joinedLower.includes('traduction anglaise') ||
      joinedLower.includes('usage examples') ||
      joinedLower.includes('danish | french')
    ) {
      return null
    }

    if (isConjugationRow(cells)) {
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
      examples: parsed.examples,
      deck: resolveDeck(sourceName, parsed.front),
    }
  }

  return null
}

const rawCards = []
for (const src of source.sources || []) {
  for (const section of src.sections || []) {
    ;(section.items || []).forEach((item, index) => {
      const card = extractFromItem(src.filename, section.heading_path || [], item, index)
      if (!card) return
      if (!card.front || !card.back) return
      if (isHeaderText(card.front) || isHeaderText(card.back)) return
      if (card.front.includes('\\1') || card.back.includes('\\1') || card.examples.includes('\\1')) return
      rawCards.push(card)
    })
  }
}

const byId = new Map()
for (const card of rawCards) {
  byId.set(card.id, card)
}
const cards = Array.from(byId.values())

const output = {
  meta: {
    generated_at: new Date().toISOString(),
    source_file: SOURCE_FILE,
    schema: ['id', 'front', 'back', 'examples', 'deck', 'section', 'sourceName', 'line', 'type'],
    notes: [
      'front = word/phrase',
      'back = translation or answer',
      'examples = optional usage examples',
    ],
  },
  cards,
}

fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2) + '\n')

const withExamples = cards.filter((c) => c.examples).length
console.log(`Wrote ${cards.length} cards to ${OUTPUT_FILE}`)
console.log(`Cards with examples: ${withExamples}`)
