<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps<{ index: number; count: number; busy: boolean }>()
const emit = defineEmits<{ jump: [number] }>()
const track = ref<HTMLElement>()
const neighbor = ref<number | null>(null)
const visible = computed(() =>
  neighbor.value === null ? [props.index] : [props.index, neighbor.value],
)
let gesture: {
  x: number
  y: number
  width: number
  lastX: number
  time: number
  speed: number
  horizontal: boolean
} | null = null
let animation: Animation | null = null
let distance = 0
let suppressClick = false

function reset() {
  gesture = null
  animation?.cancel()
  animation = null
  neighbor.value = null
  distance = 0
  if (track.value) track.value.style.transform = ''
}
watch(() => [props.index, props.busy], reset)
onBeforeUnmount(reset)

function begin(target: EventTarget | null, x: number, y: number) {
  if (
    animation ||
    props.busy ||
    !track.value ||
    (target as Element)?.closest('dialog, input, textarea')
  )
    return
  suppressClick = false
  gesture = {
    x,
    y,
    width: track.value.clientWidth,
    lastX: x,
    time: performance.now(),
    speed: 0,
    horizontal: false,
  }
}
function translate(dx: number) {
  return 'translate3d(' + dx + 'px,0,0)'
}
function move(x: number, y: number) {
  const g = gesture
  if (!g || !track.value) return
  const dx = x - g.x,
    dy = y - g.y
  if (!g.horizontal) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return
    if (Math.abs(dx) < Math.abs(dy) * 1.25 || window.getSelection()?.toString()) {
      gesture = null
      return
    }
    g.horizontal = true
    suppressClick = true
  }
  const now = performance.now()
  if (x !== g.lastX) {
    g.speed = (x - g.lastX) / Math.max(8, now - g.time)
    g.lastX = x
    g.time = now
  }
  const next = props.index - Math.sign(dx)
  const available = next !== props.index && next >= 0 && next < props.count
  neighbor.value = available ? next : null
  distance = available ? Math.sign(dx) * Math.min(g.width, Math.abs(dx)) : 36 * Math.tanh(dx / 140)
  track.value.style.transform = translate(distance)
}
function finish(cancel = false) {
  const g = gesture
  gesture = null
  if (!g?.horizontal || !track.value) return
  const fast = performance.now() - g.time < 100 && g.speed * Math.sign(distance) > 0.55
  const commit =
    !cancel &&
    neighbor.value !== null &&
    (Math.abs(distance) >= g.width * 0.28 || (fast && Math.abs(distance) > 34))
  const target = commit ? neighbor.value : null
  const to = commit ? Math.sign(distance) * g.width : 0
  const complete = () => {
    reset()
    if (target !== null) emit('jump', target)
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || Math.abs(to - distance) < 1) {
    complete()
    return
  }
  const transition = track.value.animate(
    [{ transform: translate(distance) }, { transform: translate(to) }],
    {
      duration: 120 + (130 * Math.abs(to - distance)) / g.width,
      easing: 'cubic-bezier(.2,.7,.25,1)',
      fill: 'forwards',
    },
  )
  animation = transition
  transition.onfinish = () => {
    if (animation === transition) complete()
  }
}
function touchStart(e: TouchEvent) {
  if (e.touches.length !== 1) return finish(true)
  begin(e.target, e.touches[0].clientX, e.touches[0].clientY)
}
function touchMove(e: TouchEvent) {
  if (e.touches.length === 1) move(e.touches[0].clientX, e.touches[0].clientY)
  if (gesture?.horizontal && e.cancelable) e.preventDefault()
}
function touchEnd(e: TouchEvent) {
  if (!gesture || !e.changedTouches.length || e.touches.length) return finish(true)
  move(e.changedTouches[0].clientX, e.changedTouches[0].clientY)
  if (gesture?.horizontal && e.cancelable) e.preventDefault()
  finish()
}
function pointerMove(e: PointerEvent) {
  if (e.pointerType !== 'mouse' || !gesture) return
  move(e.clientX, e.clientY)
  if (gesture?.horizontal && e.buttons)
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function preventDragClick(e: MouseEvent) {
  if (!animation && (!suppressClick || !e.detail)) return
  e.preventDefault()
  e.stopPropagation()
}
</script>

<template>
  <div
    class="swipe-window"
    @touchstart.passive="touchStart"
    @touchmove="touchMove"
    @touchend="touchEnd"
    @touchcancel="finish(true)"
    @pointerdown="
      (e) => {
        if (e.pointerType === 'mouse' && e.button === 0) begin(e.target, e.clientX, e.clientY)
      }
    "
    @pointermove="pointerMove"
    @pointerup="
      (e) => {
        if (e.pointerType === 'mouse') finish()
      }
    "
    @pointercancel="
      (e) => {
        if (e.pointerType === 'mouse') finish(true)
      }
    "
    @pointerleave="
      (e) => {
        if (e.pointerType === 'mouse' && !gesture?.horizontal) gesture = null
      }
    "
    @click.capture="preventDragClick"
    @dragstart.prevent
  >
    <div ref="track" class="swipe-track">
      <article
        v-for="i in visible"
        :key="i"
        class="question-page"
        :style="{ left: (i - index) * 100 + '%' }"
        :inert="i !== index"
        :aria-hidden="i !== index"
      >
        <slot :index="i" />
      </article>
    </div>
  </div>
</template>

<style scoped>
.swipe-window {
  flex: 1;
  min-height: 0;
  margin-inline: calc(-1 * var(--paper-gutter));
  overflow: clip;
  overscroll-behavior-x: none;
  touch-action: pan-y pinch-zoom;
}
.swipe-track {
  position: relative;
  height: 100%;
}
.question-page {
  position: absolute;
  inset-block: 0;
  width: 100%;
  padding: 0 var(--paper-gutter) 12px;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  scrollbar-width: thin;
  overflow-wrap: anywhere;
}
@media (pointer: fine) {
  .swipe-window {
    user-select: none;
  }
}
</style>
