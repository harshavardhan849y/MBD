import { createClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const accessToken = body?.accessToken || body?.access_token
    const refreshToken = body?.refreshToken || body?.refresh_token

    if (!accessToken) {
      return new Response(JSON.stringify({ error: 'Missing accessToken' }), { status: 400 })
    }

    const supabase = await createClient()

    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    })

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 500 })
    }

    return new Response(JSON.stringify({ ok: true }), { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return new Response(JSON.stringify({ error: message }), { status: 500 })
  }
}
