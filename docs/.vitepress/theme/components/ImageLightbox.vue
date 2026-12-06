<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vitepress'
import { closeLightbox, lightboxPayload, openLightbox } from '../composables/useLightbox'

const route = useRoute()

const isOpen = computed(() => lightboxPayload.value !== null)
const src = computed(() => lightboxPayload.value?.src ?? '')
const alt = computed(() => lightboxPayload.value?.alt ?? '')
const isDiagram = computed(() => Boolean(lightboxPayload.value?.isDiagram))

const scale = ref(1)
const translateX = ref(0)
const translateY = ref(0)
const isDragging = ref(false)
const isSmoothTransition = ref(false)

let startX = 0
let startY = 0
let backdropPointerDown = false
let previousHtmlOverflow = ''

const MIN_SCALE = 0.5
const MAX_SCALE = 8

const zoomPercent = computed(() => Math.round(scale.value * 100))

const imageStyle = computed(() => ({
  transform: `translate3d(${translateX.value}px, ${translateY.value}px, 0) scale(${scale.value})`,
  transition: isDragging.value
    ? 'none'
    : isSmoothTransition.value
      ? 'transform 0.2s cubic-bezier(0.2, 0, 0.2, 1)'
      : 'none'
}))

function clampScale(value: number) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value))
}

function resetTransform(smooth = true) {
  isSmoothTransition.value = smooth
  scale.value = 1
  translateX.value = 0
  translateY.value = 0
}

function close() {
  isDragging.value = false
  closeLightbox()
}

function zoomAt(targetScale: number, clientX: number, clientY: number, smooth = false) {
  const oldScale = scale.value
  const newScale = clampScale(targetScale)
  if (newScale === oldScale) return

  isSmoothTransition.value = smooth

  if (newScale <= 1) {
    scale.value = newScale
    translateX.value = 0
    translateY.value = 0
    return
  }

  const dx = clientX - window.innerWidth / 2
  const dy = clientY - window.innerHeight / 2
  const px = (dx - translateX.value) / oldScale
  const py = (dy - translateY.value) / oldScale

  scale.value = newScale
  translateX.value = dx - px * newScale
  translateY.value = dy - py * newScale
}

function zoomByStep(factor: number) {
  zoomAt(scale.value * factor, window.innerWidth / 2, window.innerHeight / 2, true)
}

function onWheel(event: WheelEvent) {
  event.preventDefault()
  const factor = Math.min(1.35, Math.max(0.75, Math.exp(-event.deltaY * 0.0022)))
  zoomAt(scale.value * factor, event.clientX, event.clientY, false)
}

function onImagePointerDown(event: PointerEvent) {
  if (event.button !== 0) return
  event.preventDefault()
  isDragging.value = true
  isSmoothTransition.value = false
  startX = event.clientX - translateX.value
  startY = event.clientY - translateY.value
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}

function onImagePointerMove(event: PointerEvent) {
  if (!isDragging.value) return
  translateX.value = event.clientX - startX
  translateY.value = event.clientY - startY
}

function onImagePointerUp(event: PointerEvent) {
  if (!isDragging.value) return
  isDragging.value = false
  const target = event.currentTarget as HTMLElement
  if (target.hasPointerCapture(event.pointerId)) {
    target.releasePointerCapture(event.pointerId)
  }
}

function onImageDoubleClick(event: MouseEvent) {
  if (Math.abs(scale.value - 1) > 0.05) {
    resetTransform(true)
  } else {
    zoomAt(2, event.clientX, event.clientY, true)
  }
}

function onBackdropPointerDown(event: PointerEvent) {
  backdropPointerDown = event.target === event.currentTarget
}

function onBackdropClick(event: MouseEvent) {
  if (backdropPointerDown && event.target === event.currentTarget) {
    close()
  }
  backdropPointerDown = false
}

function onDocumentClick(event: MouseEvent) {
  if (isOpen.value) return
  const target = event.target
  if (!(target instanceof HTMLImageElement)) return
  if (!target.matches('.vp-doc img:not(.no-zoom)')) return
  if (target.closest('a')) return
  const imageSrc = target.currentSrc || target.src
  if (!imageSrc) return
  openLightbox({ src: imageSrc, alt: target.alt || '' })
}

function onKeyDown(event: KeyboardEvent) {
  if (!isOpen.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
  } else if (event.key === '+' || event.key === '=') {
    event.preventDefault()
    zoomByStep(1.25)
  } else if (event.key === '-' || event.key === '_') {
    event.preventDefault()
    zoomByStep(0.8)
  } else if (event.key === '0') {
    event.preventDefault()
    resetTransform(true)
  }
}

watch(lightboxPayload, (payload) => {
  if (payload) {
    resetTransform(false)
    isDragging.value = false
  }
})

watch(isOpen, (openState) => {
  if (typeof document === 'undefined') return
  if (openState) {
    previousHtmlOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
  } else {
    document.documentElement.style.overflow = previousHtmlOverflow
  }
})

watch(() => route.path, () => {
  if (isOpen.value) close()
})

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  window.addEventListener('keydown', onKeyDown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  window.removeEventListener('keydown', onKeyDown)
  if (isOpen.value && typeof document !== 'undefined') {
    document.documentElement.style.overflow = previousHtmlOverflow
  }
})
</script>

<template>
  <Teleport to="body">
    <Transition name="lightbox-fade">
      <div
        v-if="isOpen"
        class="image-lightbox"
        role="dialog"
        aria-modal="true"
        :aria-label="alt || '图片预览'"
        @wheel="onWheel"
        @pointerdown="onBackdropPointerDown"
        @click="onBackdropClick"
      >
        <div class="image-lightbox-toolbar" @click.stop @pointerdown.stop>
          <button
            type="button"
            class="lightbox-btn"
            aria-label="缩小"
            :disabled="scale <= MIN_SCALE"
            @click="zoomByStep(0.8)"
          >
            −
          </button>
          <span class="lightbox-percent">{{ zoomPercent }}%</span>
          <button
            type="button"
            class="lightbox-btn"
            aria-label="放大"
            :disabled="scale >= MAX_SCALE"
            @click="zoomByStep(1.25)"
          >
            +
          </button>
          <button
            type="button"
            class="lightbox-btn lightbox-btn-text"
            aria-label="重置缩放和位置"
            @click="resetTransform(true)"
          >
            重置
          </button>
          <button
            type="button"
            class="lightbox-btn lightbox-btn-close"
            aria-label="关闭预览"
            @click="close"
          >
            ✕
          </button>
        </div>

        <img
          class="image-lightbox-img no-zoom"
          :class="{ 'is-dragging': isDragging, 'is-diagram': isDiagram }"
          :src="src"
          :alt="alt"
          :style="imageStyle"
          draggable="false"
          @pointerdown="onImagePointerDown"
          @pointermove="onImagePointerMove"
          @pointerup="onImagePointerUp"
          @pointercancel="onImagePointerUp"
          @dblclick="onImageDoubleClick"
          @click.stop
        />

        <div class="image-lightbox-footer" @click.stop @pointerdown.stop>
          <span v-if="alt" class="lightbox-caption">{{ alt }}</span>
          <span class="lightbox-hint">滚轮缩放 · 拖拽移动 · 双击放大/还原 · Esc 关闭</span>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.image-lightbox {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(9, 10, 15, 0.82);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  overflow: hidden;
  user-select: none;
  touch-action: none;
}

.image-lightbox-img {
  max-width: calc(100vw - 80px);
  max-height: calc(100vh - 130px);
  object-fit: contain;
  border-radius: 8px;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45);
  transform-origin: center center;
  cursor: grab;
  will-change: transform;
  touch-action: none;
}

.image-lightbox-img.is-diagram {
  padding: 20px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg);
  will-change: auto;
}

.image-lightbox-img.is-dragging {
  cursor: grabbing;
}

.image-lightbox-toolbar {
  position: fixed;
  top: 20px;
  right: 24px;
  z-index: 2002;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 10px;
  background: rgba(19, 23, 34, 0.78);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #f3f4f6;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
}

.lightbox-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 28px;
  padding: 0 6px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
  color: #f3f4f6;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.lightbox-btn:hover:not(:disabled) {
  background: rgba(59, 130, 246, 0.28);
  border-color: rgba(96, 165, 250, 0.65);
  color: #fff;
}

.lightbox-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.lightbox-btn-text {
  font-size: 12px;
  padding: 0 9px;
}

.lightbox-btn-close {
  font-size: 13px;
}

.lightbox-percent {
  min-width: 46px;
  text-align: center;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: #d1d5db;
}

.image-lightbox-footer {
  position: fixed;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2002;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  max-width: calc(100vw - 48px);
  padding: 7px 14px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 10px;
  background: rgba(19, 23, 34, 0.72);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  text-align: center;
}

.lightbox-caption {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 500;
  color: #f3f4f6;
}

.lightbox-hint {
  font-size: 11.5px;
  color: #9ca3af;
}

.lightbox-fade-enter-active,
.lightbox-fade-leave-active {
  transition: opacity 0.2s ease;
}

.lightbox-fade-enter-from,
.lightbox-fade-leave-to {
  opacity: 0;
}

@media (max-width: 640px) {
  .image-lightbox-img {
    max-width: calc(100vw - 24px);
    max-height: calc(100vh - 140px);
  }

  .image-lightbox-img.is-diagram {
    padding: 12px;
  }

  .image-lightbox-toolbar {
    top: 12px;
    right: 12px;
  }

  .lightbox-hint {
    display: none;
  }
}
</style>
