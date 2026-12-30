/** A short tick you can feel, so you know a tap registered. */
export const tick = () => void navigator.vibrate?.(10)
