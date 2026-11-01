export interface Api {
  platform: string
}

declare global {
  interface Window {
    api: Api
  }
}
