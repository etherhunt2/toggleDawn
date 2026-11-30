import { NextResponse } from 'next/server'
import { getB2Config, isB2Configured } from '@/lib/b2'

/**
 * GET /api/media/status
 * Reports Backblaze B2 configuration status without leaking secrets.
 */
export async function GET() {
  const cfg = getB2Config()
  return NextResponse.json({
    configured: isB2Configured(),
    bucket: cfg.bucket,
    region: cfg.region,
    endpoint: cfg.endpoint,
  })
}
