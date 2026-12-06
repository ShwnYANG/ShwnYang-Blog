<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute } from 'vitepress'
import { gsap } from 'gsap'

import type MouseFollowerType from 'mouse-follower'

const route = useRoute()

let cursor: MouseFollowerType | null = null
let pointerQuery: MediaQueryList | null = null
let motionQuery: MediaQueryList | null = null
let disposed = false

function canEnableCursor() {
  if (!pointerQuery || !motionQuery) return false
  return pointerQuery.matches && !motionQuery.matches
}

function spawnClickRipple(x: number, y: number) {
  const ripple = document.createElement('span')
  ripple.className = 'mf-click-ripple'
  ripple.style.left = `${x}px`
  ripple.style.top = `${y}px`
  document.body.appendChild(ripple)

  gsap.fromTo(
    ripple,
    { scale: 0.25, opacity: 0.7 },
    {
      scale: 1.9,
      opacity: 0,
      duration: 0.48,
      ease: 'power2.out',
      onComplete: () => ripple.remove()
    }
  )
}

function onPointerDown(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || event.button !== 0) return
  if (!canEnableCursor()) return
  spawnClickRipple(event.clientX, event.clientY)
}

function destroyCursor() {
  document.removeEventListener('pointerdown', onPointerDown)
  cursor?.destroy()
  cursor = null
}

async function syncCursor() {
  if (disposed) return

  if (!canEnableCursor()) {
    destroyCursor()
    return
  }

  if (cursor) return

  const { default: MouseFollower } = await import('mouse-follower')
  if (disposed || !canEnableCursor() || cursor) return

  MouseFollower.registerGSAP(gsap)
  cursor = new MouseFollower({
    speed: 0.45,
    ease: 'expo.out',
    skewing: 1.5,
    skewingText: 0,
    skewingIcon: 0,
    skewingMedia: 0,
    skewingDelta: 0.001,
    skewingDeltaMax: 0.12,
    stateDetection: {
      '-pointer':
        'a, button, [role="button"], .post-card, .VPSwitchAppearance, .outline-link, .vp-doc img:not(.no-zoom), .mermaid-svg',
      '-hidden': 'iframe, input, textarea, [contenteditable="true"]'
    }
  })

  document.addEventListener('pointerdown', onPointerDown, { passive: true })
}

onMounted(() => {
  pointerQuery = window.matchMedia('(pointer: fine)')
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

  pointerQuery.addEventListener('change', syncCursor)
  motionQuery.addEventListener('change', syncCursor)
  void syncCursor()
})

watch(
  () => route.path,
  () => {
    if (!cursor) return
    cursor.removeState('-pointer')
    cursor.removeState('-active')
    cursor.removeState('-hidden')
  }
)

onBeforeUnmount(() => {
  disposed = true
  pointerQuery?.removeEventListener('change', syncCursor)
  motionQuery?.removeEventListener('change', syncCursor)
  destroyCursor()
})
</script>

<template></template>

<style>
body .mf-cursor {
  z-index: 9998;
  color: var(--vp-c-brand-1);
}

body .mf-cursor::before {
  top: -18px;
  left: -18px;
  width: 36px;
  height: 36px;
  transform: scale(0.32);
  background: color-mix(in srgb, var(--vp-c-brand-1) 36%, transparent);
  border: 1.5px solid color-mix(in srgb, var(--vp-c-brand-1) 75%, transparent);
  box-shadow: 0 0 14px color-mix(in srgb, var(--vp-c-brand-1) 24%, transparent);
  transition: transform 0.25s ease-out, opacity 0.15s ease, background-color 0.2s ease,
    border-color 0.2s ease;
}

body .mf-cursor.-pointer::before {
  transform: scale(1.05);
  background: var(--vp-c-brand-soft);
  border-color: var(--vp-c-brand-1);
}

body .mf-cursor.-active::before {
  transform: scale(0.22);
  background: color-mix(in srgb, var(--vp-c-brand-1) 65%, transparent);
}

body .mf-cursor.-pointer.-active::before {
  transform: scale(0.8);
}

body .mf-cursor.-text::before {
  opacity: 0.92;
  transform: scale(1.7);
  background: var(--vp-c-brand-1);
  border-color: transparent;
}

body .mf-cursor.-text.-active::before {
  transform: scale(1.55);
}

body .mf-cursor.-hidden::before {
  transform: scale(0);
  opacity: 0;
}

body .mf-cursor-text {
  color: #fff;
  font-size: 12px;
  font-weight: 600;
}

.mf-click-ripple {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 9998;
  width: 34px;
  height: 34px;
  margin-top: -17px;
  margin-left: -17px;
  border: 1.5px solid var(--vp-c-brand-1);
  border-radius: 50%;
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--vp-c-brand-1) 18%, transparent) 0%,
    transparent 70%
  );
  pointer-events: none;
  will-change: transform, opacity;
}
</style>
