/** 下一帧执行（没有 requestAnimationFrame 的环境退回定时器）。帧句柄可直接交给 cancelFrame。 */
export type Frame = number
export function nextFrame(callback: () => void): Frame {
  return typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame(callback)
    : window.setTimeout(callback, 16) as unknown as Frame
}
export function cancelFrame(frame: Frame): void {
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame as number)
  else window.clearTimeout(frame as unknown as number)
}
