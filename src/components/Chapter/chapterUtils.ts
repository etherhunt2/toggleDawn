import type { User } from '@/payload-types'
import { checkRole } from '@/access/checkRole'

interface LexicalNodeLike {
  type?: string
  text?: string
  children?: LexicalNodeLike[]
}

const BLOCK_CONTAINER_TYPES = new Set(['root', 'list'])
const LEAF_BLOCK_TYPES = new Set(['paragraph', 'heading', 'quote', 'listitem', 'code'])

function collectLexicalNodeText(node: unknown): string {
  if (!node || typeof node !== 'object') return ''

  const typed = node as LexicalNodeLike

  if (typed.type === 'linebreak') {
    return '\n'
  }

  if (typeof typed.text === 'string') {
    return typed.text
  }

  if (!Array.isArray(typed.children) || typed.children.length === 0) {
    return ''
  }

  if (typed.type && BLOCK_CONTAINER_TYPES.has(typed.type)) {
    return typed.children
      .map(collectLexicalNodeText)
      .filter((segment) => segment.length > 0)
      .join('\n')
  }

  if (typed.type && LEAF_BLOCK_TYPES.has(typed.type)) {
    return typed.children.map(collectLexicalNodeText).join('')
  }

  return typed.children.map(collectLexicalNodeText).join(' ')
}

/**
 * Extracts readable plain text from Payload Lexical rich-text JSON across
 * paragraphs, headings, lists, quotes, and inline text nodes.
 */
export function extractLexicalPlainText(lexicalData: unknown): string {
  if (!lexicalData || typeof lexicalData !== 'object') return ''
  const root = (lexicalData as { root?: LexicalNodeLike }).root
  if (!root) return ''
  return collectLexicalNodeText(root).trim()
}

/**
 * Truncates text to at most `maxChars` characters and appends an ellipsis (`...`)
 * when truncated.
 */
export function buildExcerpt(rawText: string, maxChars = 100): string {
  const normalized = rawText.replace(/\s+/g, ' ').trim()
  if (!normalized) return ''
  if (normalized.length <= maxChars) return normalized
  const truncated = normalized.slice(0, maxChars).trimEnd()
  return `${truncated}...`
}

/**
 * Builds a 100-character excerpt for any flash card content type.
 */
export function getFlashCardExcerpt(card: {
  contentType: 'text' | 'image' | 'pdf'
  textContent?: unknown
  image?: { alt?: string | null } | null
  pdf?: { filename?: string | null } | null
}): string {
  if (card.contentType === 'text') {
    const plain = extractLexicalPlainText(card.textContent)
    return buildExcerpt(plain, 100) || 'Text flash card'
  }
  if (card.contentType === 'image') {
    return buildExcerpt(card.image?.alt || 'Image flash card', 100)
  }
  return buildExcerpt(card.pdf?.filename || 'PDF flash card', 100)
}

/**
 * Detects whether Lexical JSON contains specialized block/media/divider nodes
 * that plain-text editing would replace if edited inline.
 */
export function hasRichLexicalBlocks(lexicalData: unknown): boolean {
  if (!lexicalData || typeof lexicalData !== 'object') return false
  const children = (lexicalData as { root?: { children?: LexicalNodeLike[] } }).root?.children
  if (!Array.isArray(children)) return false
  return children.some(
    (node) => node?.type === 'block' || node?.type === 'upload' || node?.type === 'horizontalrule',
  )
}

/**
 * Checks whether the current user owns a Note/FlashCard document or is an admin.
 */
export function canManageChapterDoc(
  user: User | null | undefined,
  owner: unknown,
): boolean {
  if (!user) return false
  if (checkRole('admin', user)) return true
  const ownerId =
    typeof owner === 'object' && owner !== null
      ? (owner as { id?: string | number }).id
      : owner
  if (ownerId === undefined || ownerId === null) return false
  return String(ownerId) === String(user.id)
}
