import { contextBridge } from 'electron'

// The only bridge between the UI and the system. Grows one function at a time as steps need them.
contextBridge.exposeInMainWorld('api', {
  platform: process.platform
})
