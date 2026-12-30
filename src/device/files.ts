import type { ExportFile } from '../db/backup'

/** Saves to the phone's Downloads folder. */
export function downloadFile({ name, type, text }: ExportFile) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/**
 * Opens Android's share sheet with the file attached. Chrome won't share .json
 * files, so those go out as .json.txt, which Import accepts just the same.
 * Returns false if you closed the sheet without sharing.
 */
export async function shareFile({ name, type, text }: ExportFile): Promise<boolean> {
  const candidates = [
    new File([text], name, { type }),
    new File([text], `${name}.txt`, { type: 'text/plain' }),
  ]
  const file = candidates.find((f) => navigator.canShare?.({ files: [f] }))
  if (!file) throw new Error("This browser can't share files. Use Download instead.")
  try {
    await navigator.share({ files: [file] })
    return true
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return false
    throw error
  }
}
