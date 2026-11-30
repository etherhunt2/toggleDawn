import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  buildB2SrcUrl,
  createPresignedUpload,
  extractB2Key,
  generateSignedUploadUrl,
  generateSignedUrl,
  getB2Config,
  getExtraFileSignedUrl,
  getImageSignedUrl,
  isB2Configured,
  isBackblazeUrl,
  resolveB2Folder,
} from '@/lib/b2'

const ENV_KEYS = [
  'BACKBLAZE_ACCESS_KEY',
  'BACKBLAZE_SECRET_KEY',
  'BACKBLAZE_BUCKET',
  'BACKBLAZE_REGION',
  'BACKBLAZE_ENDPOINT',
  'B2_KEY_ID',
  'B2_APP_KEY',
  'B2_BUCKET_NAME',
  'B2_REGION',
  'B2_ENDPOINT',
] as const

describe('Backblaze B2 S3 Integration (HiveHynes signed-URL workflow)', () => {
  const originalEnv: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const k of ENV_KEYS) {
      originalEnv[k] = process.env[k]
    }
    process.env.BACKBLAZE_ACCESS_KEY = '004testkeyid0000000001'
    process.env.BACKBLAZE_SECRET_KEY = 'K004testsecretkeyexample00000000'
    process.env.BACKBLAZE_BUCKET = 'toggle-dawn'
    process.env.BACKBLAZE_REGION = 'us-west-004'
    process.env.BACKBLAZE_ENDPOINT = 'https://s3.us-west-004.backblazeb2.com'
  })

  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (originalEnv[k] === undefined) {
        delete process.env[k]
      } else {
        process.env[k] = originalEnv[k]
      }
    }
  })

  it('supports HiveHynes BACKBLAZE_* and fallback B2_* environment configuration', () => {
    expect(isB2Configured()).toBe(true)
    expect(getB2Config()).toEqual({
      accessKeyId: '004testkeyid0000000001',
      secretAccessKey: 'K004testsecretkeyexample00000000',
      bucket: 'toggle-dawn',
      region: 'us-west-004',
      endpoint: 'https://s3.us-west-004.backblazeb2.com',
    })

    delete process.env.BACKBLAZE_ACCESS_KEY
    delete process.env.BACKBLAZE_SECRET_KEY
    expect(isB2Configured()).toBe(false)

    process.env.B2_KEY_ID = '004fallbackkey'
    process.env.B2_APP_KEY = 'K004fallbacksecret'
    expect(isB2Configured()).toBe(true)
    expect(getB2Config().accessKeyId).toBe('004fallbackkey')
  })

  it('routes images to uploads/ and PDFs/docs/media to extra/ matching b2Controller.mjs', () => {
    expect(resolveB2Folder('image/png')).toBe('uploads')
    expect(resolveB2Folder('image/webp')).toBe('uploads')
    expect(resolveB2Folder('application/pdf')).toBe('extra')
    expect(resolveB2Folder('video/mp4')).toBe('extra')
    expect(resolveB2Folder('image/png', 'extra')).toBe('extra')
  })

  it('extracts POSIX B2 object keys from DB src URLs cleanly without backslash bugs', () => {
    const imageSrc = buildB2SrcUrl('uploads/1700000000-diagram.png')
    expect(imageSrc).toBe(
      'https://s3.us-west-004.backblazeb2.com/toggle-dawn/uploads/1700000000-diagram.png',
    )
    expect(isBackblazeUrl(imageSrc)).toBe(true)
    expect(extractB2Key(imageSrc, 'uploads')).toBe('uploads/1700000000-diagram.png')

    const extraSrc =
      'https://s3.us-west-004.backblazeb2.com/toggle-dawn/extra/1700000000-calculus.pdf'
    expect(extractB2Key(extraSrc, 'extra')).toBe('extra/1700000000-calculus.pdf')
    expect(extractB2Key(encodeURIComponent(extraSrc), 'extra')).toBe(
      'extra/1700000000-calculus.pdf',
    )
    expect(extractB2Key('raw-note.pdf', 'extra')).toBe('extra/raw-note.pdf')
  })

  it('generates SigV4 pre-signed PUT upload URL and canonical DB src via s3Utils + b2Controller', async () => {
    const presigned = await createPresignedUpload({
      filename: 'physics circuit (1).png',
      mimeType: 'image/png',
      expiresIn: 300,
    })

    expect(presigned.folder).toBe('uploads')
    expect(presigned.key).toMatch(/^uploads\/\d+-physics_circuit__1_\.png$/)
    expect(presigned.src).toBe(
      `https://s3.us-west-004.backblazeb2.com/toggle-dawn/${presigned.key}`,
    )

    const parsed = new URL(presigned.uploadUrl)
    expect(parsed.origin).toBe('https://s3.us-west-004.backblazeb2.com')
    expect(parsed.pathname).toBe(`/toggle-dawn/${presigned.key}`)
    expect(parsed.searchParams.get('X-Amz-Algorithm')).toBe('AWS4-HMAC-SHA256')
    expect(parsed.searchParams.get('X-Amz-Expires')).toBe('300')
    expect(parsed.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/)

    const directPut = await generateSignedUploadUrl('toggle-dawn', 'extra/test.pdf', 'application/pdf')
    expect(new URL(directPut).pathname).toBe('/toggle-dawn/extra/test.pdf')
  })

  it('generates SigV4 pre-signed GET URLs for DB src paths matching s3downloader.mjs', async () => {
    const imgSrc = 'https://s3.us-west-004.backblazeb2.com/toggle-dawn/uploads/sample.jpg'
    const imgSigned = await getImageSignedUrl(imgSrc)
    expect(imgSigned.key).toBe('uploads/sample.jpg')
    const parsedImg = new URL(imgSigned.url)
    expect(parsedImg.pathname).toBe('/toggle-dawn/uploads/sample.jpg')
    expect(parsedImg.searchParams.get('X-Amz-Signature')).toBeTruthy()

    const pdfSrc = 'https://s3.us-west-004.backblazeb2.com/toggle-dawn/extra/notes.pdf'
    const pdfSigned = await getExtraFileSignedUrl(pdfSrc)
    expect(pdfSigned.key).toBe('extra/notes.pdf')
    const parsedPdf = new URL(pdfSigned.url)
    expect(parsedPdf.pathname).toBe('/toggle-dawn/extra/notes.pdf')
    expect(parsedPdf.searchParams.get('X-Amz-Signature')).toBeTruthy()

    const rawUrl = await generateSignedUrl('toggle-dawn', 'uploads/direct.webp', 120)
    expect(new URL(rawUrl).searchParams.get('X-Amz-Expires')).toBe('120')
  })
})
