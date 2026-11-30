'use client'

import { useFlashCardStore } from '@/stores/useFlashCardStore'
import { uploadDataUrlAsMedia } from '@/utilities/b2Media'

/**
 * Shared helper used by CameraCaptureModal and DraftsManager to upload a captured image
 * to Backblaze B2 Media and upsert the linked FlashCard without creating duplicate records.
 */
export async function syncCapturedImageFlashCard(params: {
  promptText: string
  imageDataUrl: string
  altTitle: string
  existingSyncedFlashCardId?: number
}): Promise<number | undefined> {
  const { promptText, imageDataUrl, altTitle } = params
  let syncedId = params.existingSyncedFlashCardId

  const uploadedMedia = await uploadDataUrlAsMedia(imageDataUrl, promptText)
  const imagePayload = uploadedMedia?.mediaId
    ? uploadedMedia.mediaId
    : { url: imageDataUrl, alt: altTitle, filename: 'captured-card.jpg' }

  const store = useFlashCardStore.getState()
  if (syncedId) {
    await store.updateCard(syncedId, {
      title: promptText,
      contentType: 'image',
      image: imagePayload,
    })
    return syncedId
  }

  const existingCard = store.cards.find(
    (c) =>
      c.title.toLowerCase() === promptText.toLowerCase() ||
      (typeof c.image === 'object' && c.image?.url === imageDataUrl),
  )

  if (existingCard) {
    syncedId = existingCard.id
    await store.updateCard(existingCard.id, {
      title: promptText,
      contentType: 'image',
      image: imagePayload,
    })
    return syncedId
  }

  const created = await store.createCard({
    title: promptText,
    contentType: 'image',
    image: imagePayload,
  })
  return created?.id
}
