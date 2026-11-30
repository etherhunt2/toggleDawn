import { type NextRequest } from 'next/server'
import { handleSignedDownloadRoute } from '@/lib/b2/routeHelpers'

/** GET /api/media/s3-file-url?fileName=... — HiveHynes s3downloader equivalent (`extra/`). */
export async function GET(req: NextRequest) {
  return handleSignedDownloadRoute(req, { defaultFolder: 'extra' })
}
