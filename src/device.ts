import { useSyncExternalStore } from 'react'

/** Phones get fewer cells, plainer surfaces and no contact shading. A phone does not turn into a computer, so once is enough. */
export const PHONE = window.matchMedia('(pointer: coarse)').matches && Math.min(window.screen.width, window.screen.height) < 600

const still = window.matchMedia('(prefers-reduced-motion: reduce)')
export const prefersStill = () => still.matches
const listen = (tell: () => void) => {
  still.addEventListener('change', tell)
  return () => still.removeEventListener('change', tell)
}
/** Whether the visitor asked their system for less motion; follows the setting while the page is open. */
export const useStill = () => useSyncExternalStore(listen, prefersStill)
