import { type NextRequest } from 'next/server'
import { handleSignedDownloadRoute } from '@/lib/b2/routeHelpers'

/**
 * GET /api/media/signed-url?key=... | ?src=... | ?mediaId=... | ?fileName=...&folder=uploads|extra
 * Unified signed download URL endpoint using `s3Utils.generateSignedUrl`.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const folder = url.searchParams.get('folder') === 'extra' ? 'extra' : 'uploads'
  return handleSignedDownloadRoute(req, { defaultFolder: folder })
}
