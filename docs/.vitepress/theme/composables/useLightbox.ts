import { ref } from 'vue'

export interface LightboxPayload {
  src: string
  alt?: string
  isDiagram?: boolean
}

export const lightboxPayload = ref<LightboxPayload | null>(null)

export function openLightbox(payload: LightboxPayload) {
  lightboxPayload.value = payload
}

export function closeLightbox() {
  lightboxPayload.value = null
}
