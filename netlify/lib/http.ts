// Small response helpers shared by every function.

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

export const fail = (status: number, error: string, extra: Record<string, unknown> = {}) => json({ error, ...extra }, status)

export const MAX_UPLOAD_BYTES = 4_500_000

/** Reads the "file" field and checks size and type. Returns the file or a ready error response. */
export async function readUpload(req: Request): Promise<{ file: File } | { error: Response }> {
  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return { error: fail(400, 'Send the photo or voice note as a form upload.') }
  }
  const file = form.get('file')
  if (!(file instanceof File)) return { error: fail(400, 'Add a photo or a voice note.') }
  if (file.size === 0) return { error: fail(400, 'The file is empty.') }
  if (file.size > MAX_UPLOAD_BYTES) return { error: fail(413, 'The file is too large. Keep it under 4.5 MB.') }
  if (!file.type.startsWith('image/') && !file.type.startsWith('audio/')) {
    return { error: fail(415, 'Send a photo or a voice note.') }
  }
  return { file }
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json()
  } catch {
    return undefined
  }
}
