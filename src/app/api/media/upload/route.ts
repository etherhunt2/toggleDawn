/**
 * POST /api/media/upload
 *
 * Server-side B2 upload fallback/handler mirroring HiveHynes `b2Controller.mjs`:
 *   - Images go under `uploads/`
 *   - PDFs, docs, videos, audio, and other files go under `extra/`
 *   - Saves canonical B2 `src` path in PostgreSQL `media` table without writing to local disk
 *   - Returns DB doc + `src` + `b2Key` + fresh pre-signed GET URL via `s3Utils`
 */
import { NextResponse, type NextRequest } from 'next/server'
import { generateSignedUrl, getBucketName, uploadToB2 } from '@/lib/b2'
import { getRequestUser, requireB2ConfiguredResponse } from '@/lib/b2/routeHelpers'

export async function POST(req: NextRequest) {
  const notConfigured = requireB2ConfiguredResponse()
  if (notConfigured) return notConfigured

  try {
    const { payload, user } = await getRequestUser(req)
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const formData = await req.formData()
    const file = formData.get('file') as File | null
    if (!file) {
      return NextResponse.json(
        { error: 'No file provided. Send a "file" field in multipart form data.' },
        { status: 400 },
      )
    }

    const alt = (formData.get('alt') as string) || file.name
    const explicitFolder = (formData.get('folder') as string) || null

    const buffer = Buffer.from(await file.arrayBuffer())
    const result = await uploadToB2(buffer, file.name, file.type, explicitFolder)
    const storedBasename = result.key.split('/').filter(Boolean).pop() || file.name

    // Persist DB record cleanly without re-uploading or writing to public/media disk
    const doc = await payload.create({
      collection: 'media',
      user,
      overrideAccess: false,
      context: { skipB2Upload: true },
      data: {
        alt,
        src: result.src,
        storageProvider: 'backblaze',
        b2Folder: result.folder,
        b2Key: result.key,
        b2Filename: result.filename,
        b2MimeType: result.mimeType,
        b2Size: result.size,
        filename: storedBasename,
        mimeType: result.mimeType,
        filesize: result.size,
      },
    })

    const signedUrl = await generateSignedUrl(getBucketName(), result.key)

    return NextResponse.json({
      doc,
      b2Key: result.key,
      src: result.src,
      folder: result.folder,
      signedUrl,
      message: 'File uploaded successfully to Backblaze',
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Upload failed'
    console.error('[media/upload POST]', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
