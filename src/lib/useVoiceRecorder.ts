import { useRef, useState } from 'react'

/** Records from the microphone and hands back the audio blob when stopped. */
export function useVoiceRecorder(onDone: (audio: Blob) => void, onError: (message: string) => void) {
  const [recording, setRecording] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null)

  async function toggle() {
    if (recording && recorder.current) {
      recorder.current.stop()
      return
    }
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
    }
  }

  return { recording, toggle }
}
