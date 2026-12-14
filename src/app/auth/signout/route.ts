import { NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'

function getBaseUrl(req: Request) {
  const { origin } = new URL(req.url)
  const forwardedHost = req.headers.get('x-forwarded-host')
  const forwardedProto = req.headers.get('x-forwarded-proto') ?? 'https'

  if (forwardedHost && !forwardedHost.startsWith('localhost')) {
    return `${forwardedProto}://${forwardedHost}`
  }
  return origin
}

export async function POST(req: Request) {
  const supabase = await supabaseServer()
  await supabase.auth.signOut()
  return NextResponse.redirect(`${getBaseUrl(req)}/login`, { status: 303 })
}
