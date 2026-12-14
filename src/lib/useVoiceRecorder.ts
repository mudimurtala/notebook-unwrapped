import { useRef, useState } from 'react'

/** Records from the microphone and hands back the audio blob when stopped. */
export function useVoiceRecorder(onDone: (audio: Blob) => void, onError: (message: string) => void) {
  const [recording, setRecording] = useState(false)
  // True while the phone opens the microphone (the first time it also asks for permission).
  const [starting, setStarting] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null)

  async function toggle() {
    if (starting) return
    if (recording && recorder.current) {
      recorder.current.stop()
      return
    }
    setStarting(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const rec = new MediaRecorder(stream)
      const chunks: Blob[] = []
      rec.ondataavailable = (e) => chunks.push(e.data)
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        setRecording(false)
        onDone(new Blob(chunks, { type: rec.mimeType }))
      }
      recorder.current = rec
      rec.start()
      setRecording(true)
    } catch {
      onError('Allow the microphone to record a voice note.')
    } finally {
      setStarting(false)
    }
  }

  return { recording, starting, toggle }
}
