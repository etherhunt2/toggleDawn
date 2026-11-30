import { type NextRequest } from 'next/server'
import { handleSignedDownloadRoute } from '@/lib/b2/routeHelpers'

/** GET /api/media/s3-file-url/[...fileName] — exact HiveHynes `/s3-file-url/:fileName` route. */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ fileName: string[] }> },
) {
  const { fileName } = await context.params
  const joined = Array.isArray(fileName) ? fileName.join('/') : ''
  return handleSignedDownloadRoute(req, { rawFileName: joined, defaultFolder: 'extra' })
}
