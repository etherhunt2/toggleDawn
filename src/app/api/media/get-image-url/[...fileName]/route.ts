import { type NextRequest } from 'next/server'
import { handleSignedDownloadRoute } from '@/lib/b2/routeHelpers'

/** GET /api/media/get-image-url/[...fileName] — exact HiveHynes `/get-image-url/:fileName` route. */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ fileName: string[] }> },
) {
  const { fileName } = await context.params
  const joined = Array.isArray(fileName) ? fileName.join('/') : ''
  return handleSignedDownloadRoute(req, { rawFileName: joined, defaultFolder: 'uploads' })
}
