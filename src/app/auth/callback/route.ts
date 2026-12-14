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

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const baseUrl = getBaseUrl(req)
  const code = searchParams.get('code')
  const oauthError = searchParams.get('error')
  const nextParam = searchParams.get('next') ?? '/painel'
  const nextPath = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/painel'

  if (oauthError) {
    return NextResponse.redirect(`${baseUrl}/login?erro=oauth`)
  }

  if (code) {
    const supabase = await supabaseServer()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      return NextResponse.redirect(`${baseUrl}${nextPath}`)
    }
  }

  return NextResponse.redirect(`${baseUrl}/login?erro=callback`)
}
