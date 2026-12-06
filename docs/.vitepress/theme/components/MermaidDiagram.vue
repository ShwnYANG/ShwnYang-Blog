<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, useId, watch } from 'vue'
import { useData } from 'vitepress'
import { openLightbox } from '../composables/useLightbox'

const props = defineProps<{ source: string }>()
const { isDark } = useData()
const id = `mermaid-${useId().replace(/[^a-zA-Z0-9-]/g, '-')}`
const svg = ref('')
const error = ref('')
const imageSource = computed(() => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.value)}`)

function openViewer() {
  if (!svg.value) return
  openLightbox({ src: imageSource.value, alt: 'Mermaid 图表预览', isDiagram: true })
}
let revision = 0

onMounted(() => {
  watch([() => props.source, isDark], async () => {
    const current = ++revision
    error.value = ''
    try {
      const { default: mermaid } = await import('mermaid')
      if (current !== revision) return
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: isDark.value ? 'dark' : 'default',
        suppressErrorRendering: true,
        sequence: { useMaxWidth: false }
      })
      const result = await mermaid.render(`${id}-${current}`, decodeURIComponent(props.source))
      if (current === revision) svg.value = result.svg
    } catch (cause) {
      if (current !== revision) return
      svg.value = ''
      error.value = cause instanceof Error ? cause.message : String(cause)
    }
  }, { immediate: true })
})

onBeforeUnmount(() => { revision++ })
</script>

<template>
  <div class="mermaid-diagram">
    <p v-if="error" role="alert">Mermaid 图表渲染失败：{{ error }}</p>
    <div
      v-if="svg"
      class="mermaid-svg"
      role="button"
      tabindex="0"
      aria-label="放大查看图表"
      @click="openViewer"
      @keydown.enter.prevent="openViewer"
      @keydown.space.prevent="openViewer"
      v-html="svg"
    />
    <pre v-else><code>{{ decodeURIComponent(source) }}</code></pre>
  </div>
</template>

<style scoped>
.mermaid-diagram {
  margin: 24px 0;
  min-width: 0;
}

.mermaid-svg:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}

.mermaid-svg {
  cursor: zoom-in;
  border-radius: 8px;
}

.mermaid-svg :deep(svg) {
  display: block;
  width: 100%;
  max-width: 100%;
  height: auto;
}

[role='alert'] {
  color: var(--vp-c-danger-1);
}
</style>
