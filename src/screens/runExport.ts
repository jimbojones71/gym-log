import { updateSettings } from '../db/actions'
import { exportCsv, exportJson } from '../db/backup'
import { downloadFile, shareFile } from '../device/files'
import { showToast } from '../ui/toast'

/** Runs one of the four export buttons. A JSON export counts as a backup. */
export async function runExport(kind: 'csv' | 'json', how: 'download' | 'share') {
  try {
    const now = Date.now()
    const file = kind === 'csv' ? await exportCsv() : await exportJson()
    if (how === 'share') {
      if (!(await shareFile(file))) return
    } else {
      downloadFile(file)
      showToast(`Saved ${file.name} to Downloads`)
    }
    if (kind === 'json') await updateSettings({ lastBackupAt: now })
  } catch (error) {
    showToast(error instanceof Error ? error.message : 'Export failed.')
  }
}
