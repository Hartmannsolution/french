import { readFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { connectToDatabase } from '../config/db.js'
import { env } from '../config/env.js'
import { Card } from '../models/card.model.js'
import { Deck } from '../models/deck.model.js'
import { cleanText } from '../utils/clean-text.js'
import { slugify } from '../utils/slug.js'

const currentDir = dirname(fileURLToPath(import.meta.url))

function normalizeDeckName(value, fallback = 'custom') {
  const slug = slugify(cleanText(value))
  return slug || fallback
}

async function main() {
  await connectToDatabase(env.mongodbUri)
  const filePath = resolve(currentDir, '../../../french_spaced_repetition_clean_stable.json')
  const raw = await readFile(filePath, 'utf8')
  const parsed = JSON.parse(raw)
  const cards = Array.isArray(parsed.cards) ? parsed.cards : []

  const deckBySlug = new Map()
  for (const inputCard of cards) {
    const slug = normalizeDeckName(inputCard.deck)
    if (!deckBySlug.has(slug)) {
      let deck = await Deck.findOne({ slug })
      if (!deck) {
        deck = await Deck.create({
          name: slug,
          slug,
          description: `Seeded deck from ${inputCard.sourceName || 'seed data'}`,
          sourceType: 'seed',
        })
      }
      deckBySlug.set(slug, deck)
    }

    const deck = deckBySlug.get(slug)
    await Card.findOneAndUpdate(
      { seedId: inputCard.id },
      {
        $set: {
          deckId: deck._id,
          front: cleanText(inputCard.front),
          back: cleanText(inputCard.back),
           context: cleanText(inputCard.context || inputCard.examples || ''),
          section: inputCard.section || 'root',
          sourceName: inputCard.sourceName || 'seed',
          sourceLine: Number(inputCard.line || 0),
          type: inputCard.type || 'seed',
          deletedAt: null,
        },
        $setOnInsert: {
          seedId: inputCard.id,
        },
      },
      { upsert: true },
    )
  }

  console.log(`Seeded ${cards.length} cards across ${deckBySlug.size} decks.`)
  process.exit(0)
}

main().catch((error) => {
  console.error('Seed failed:', error)
  process.exit(1)
})