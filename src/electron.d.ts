import type { PhotoAPI } from './types'

export {}

declare global {
  interface Window {
    photoAPI?: PhotoAPI
  }
}
