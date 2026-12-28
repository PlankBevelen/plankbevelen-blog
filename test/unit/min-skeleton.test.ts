import fs from 'node:fs'
import ts from 'typescript'
import * as vue from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useMinSkeleton } from '../../app/composables/useMinSkeleton'

const renderer = vue.createRenderer<any, any>({
  createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
  insert: () => {}, remove: () => {}, setText: () => {}, setElementText: () => {},
  parentNode: () => null, nextSibling: () => null, patchProp: () => {},
})
let unmount: (() => void) | undefined
beforeEach(() => vi.useFakeTimers())
afterEach(() => { unmount?.(); unmount = undefined; vi.useRealTimers() })

function mount(loading: vue.Ref<boolean>) {
  let state!: ReturnType<typeof useMinSkeleton>
  const app = renderer.createApp({ setup() {
    state = useMinSkeleton(loading)
    return () => vue.h('div')
  } })
  app.mount({})
  unmount = () => app.unmount()
  return state
}

describe('minimum skeleton lifetime', () => {
  it('does not flash a skeleton for already available data', () => {
    expect(mount(vue.ref(false)).showSkeleton.value).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })
  it('shows immediately and holds until the minimum duration after a fast response', async () => {
    const loading = vue.ref(true)
    const state = mount(loading)
    expect(state.showSkeleton.value).toBe(true)
    loading.value = false
    await vue.nextTick()
    vi.advanceTimersByTime(299)
    expect(state.showSkeleton.value).toBe(true)
    vi.advanceTimersByTime(1)
    expect(state.showSkeleton.value).toBe(false)
  })
  it('does not hide during a second request and cleans up on unmount', async () => {
    const loading = vue.ref(true)
    const state = mount(loading)
    loading.value = false
    await vue.nextTick()
    vi.advanceTimersByTime(100)
    loading.value = true
    await vue.nextTick()
    vi.advanceTimersByTime(500)
    expect(state.showSkeleton.value).toBe(true)
    loading.value = false
    await vue.nextTick()
    expect(state.showSkeleton.value).toBe(false)
    loading.value = true
    await vue.nextTick()
    loading.value = false
    await vue.nextTick()
    unmount!()
    unmount = undefined
    expect(vi.getTimerCount()).toBe(0)
  })
  it('uses the final loading state on the server with no hold timers', () => {
    const source = fs.readFileSync(new URL('../../app/composables/useMinSkeleton.ts', import.meta.url), 'utf8')
      .replace('import.meta.server', 'true')
    const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
    const output: any = {}
    new Function('require', 'exports', code)(() => vue, output)
    const loading = vue.ref(true)
    const state = output.useMinSkeleton(loading)
    expect(state.showSkeleton.value).toBe(true)
    loading.value = false
    expect(state.showSkeleton.value).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })
})
