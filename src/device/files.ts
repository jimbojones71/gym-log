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
 * Opens Android's share sheet with the file attached. Chrome doesn't allow
 * sharing .json files, and canShare() doesn't say so, so backups always go out
 * as .json.txt. Import accepts them just the same.
 * Returns false if you closed the sheet without sharing.
 */
export async function shareFile({ name, type, text }: ExportFile): Promise<boolean> {
  const file = name.endsWith('.json')
    ? new File([text], `${name}.txt`, { type: 'text/plain' })
    : new File([text], name, { type })
  if (!navigator.canShare?.({ files: [file] })) {
    throw new Error("This browser can't share files. Use Download instead.")
  }
  try {
    await navigator.share({ files: [file] })
    return true
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return false
    throw error
  }
}
