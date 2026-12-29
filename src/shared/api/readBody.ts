/**
 * Reads a download as it arrives, reporting the bytes so far. The request's own cancel stops at the headers, so
 * `signal` also has to end the reading of a long body here.
 */
export async function readBody(response: Response, signal: AbortSignal, onBytes: (received: number) => void): Promise<Blob> {
  const type = response.headers.get('Content-Type') ?? ''
  const reader = response.body?.getReader()
  if (!reader) return response.blob()
  const stop = () => void reader.cancel().catch(() => {})
  signal.addEventListener('abort', stop, { once: true })
  const chunks: BlobPart[] = []
  let received = 0
  try {
    for (;;) {
      signal.throwIfAborted()
      const { done, value } = await reader.read()
      // A cancelled reader reports `done`, which must not pass for a whole file.
      signal.throwIfAborted()
      if (done) return new Blob(chunks, { type })
      chunks.push(value)
      received += value.byteLength
      onBytes(received)
    }
  } finally {
    signal.removeEventListener('abort', stop)
  }
}
