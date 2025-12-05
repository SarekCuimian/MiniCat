export {}

declare global {
  interface Window {
    miniCat?: {
      platform: NodeJS.Platform
    }
  }
}
