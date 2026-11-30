import { type NextRequest } from 'next/server'
import { handleSignedDownloadRoute } from '@/lib/b2/routeHelpers'

/** GET /api/media/get-image-url?fileName=... — HiveHynes s3downloader equivalent (`uploads/`). */
export async function GET(req: NextRequest) {
  return handleSignedDownloadRoute(req, { defaultFolder: 'uploads' })
}
