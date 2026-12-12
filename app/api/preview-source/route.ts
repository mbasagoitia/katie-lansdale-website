import {NextResponse} from "next/server"
import {supabaseAdmin} from "@/lib/supabase/server"
import {getBearerToken, getStudioUser, isSameOrigin} from "@/lib/sanity/studio-auth"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({error: "Invalid request origin."}, {status: 403})
  const token = getBearerToken(request)
  if (!token || !(await getStudioUser(token))) return NextResponse.json({error: "Sign in to Studio to generate a preview."}, {status: 401})
  const body = await request.json().catch(() => null) as {path?: unknown; mediaType?: unknown} | null
  if (!body || typeof body.path !== "string" || !body.path || (body.mediaType !== "audio" && body.mediaType !== "video")) {
    return NextResponse.json({error: "Choose a full recording first."}, {status: 400})
  }
  const bucket = body.mediaType === "audio" ? "audio-full" : "video-full"
  const {data, error} = await supabaseAdmin.storage.from(bucket).createSignedUrl(body.path, 120)
  if (error || !data?.signedUrl) return NextResponse.json({error: "The full recording could not be opened."}, {status: 404})
  return NextResponse.json({url: data.signedUrl}, {headers: {"Cache-Control": "no-store"}})
}
