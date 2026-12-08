/**
 * Monaco setup for Vite.
 *
 * The worker is bundled locally (no CDN), so the editor works offline. This
 * module is imported once by the practice page; @monaco-editor/react is told to
 * use this instance through its documented `loader.config`.
 */
import * as monaco from 'monaco-editor'
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import { loader } from '@monaco-editor/react'

;(globalThis as unknown as { MonacoEnvironment?: unknown }).MonacoEnvironment = {
  getWorker: () => new editorWorker(),
}

loader.config({ monaco })

export { monaco }
