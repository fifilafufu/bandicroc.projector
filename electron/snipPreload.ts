import { contextBridge, ipcRenderer } from 'electron'
import type { SnipBox } from '../shared/snip'

// The snip overlay's only bridge: the box that was dragged, or cancel.
contextBridge.exposeInMainWorld('snip', {
  done: (box: SnipBox) => ipcRenderer.send('snip:done', box),
  cancel: () => ipcRenderer.send('snip:cancel')
})
