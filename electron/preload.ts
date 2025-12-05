import { contextBridge } from 'electron'

contextBridge.exposeInMainWorld('miniCat', {
  platform: process.platform,
})
