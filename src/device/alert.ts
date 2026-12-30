let audio: AudioContext | undefined

/**
 * Browsers only allow sound after a tap, so this runs on every tap and does its
 * work on the first. The context is parked until there is something to play.
 */
export function unlockAudio() {
  if (audio) return
  audio = new AudioContext()
  void audio.suspend()
}

/** Two quick blips, a quarter of a second in all, so music isn't interrupted. */
async function beep() {
  if (!audio) return
  await audio.resume()
  const start = audio.currentTime + 0.02
  const gain = audio.createGain()
  const tone = audio.createOscillator()
  tone.type = 'triangle'
  tone.frequency.value = 1046
  gain.gain.setValueAtTime(0, start)
  for (const at of [start, start + 0.15]) {
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(0.8, at + 0.01)
    gain.gain.setValueAtTime(0.8, at + 0.08)
    gain.gain.linearRampToValueAtTime(0, at + 0.1)
  }
  tone.connect(gain).connect(audio.destination)
  tone.onended = () => void audio?.suspend()
  tone.start(start)
  tone.stop(start + 0.25)
}

export function alertTimerOver(sound: boolean) {
  navigator.vibrate?.([200, 100, 200])
  if (sound) beep().catch(() => {})
}
