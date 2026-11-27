import { React } from '@shared/lib/runtime'
import { createPortal } from '@shared/lib/runtime'
import { cn } from '@shared/lib/cn'
import { LAYER } from '@shared/lib/layers'

type TipSide = 'top' | 'bottom' | 'left' | 'right'
export type TipPlacement = 'auto' | TipSide

/** 气泡与视口边缘的最小间距（px）。 */
const VIEWPORT_GAP = 6
/** 悬停到弹出的延迟（ms）：避免扫过就闪。 */
const SHOW_DELAY = 200

export interface TipProps {
  /** 提示内容（通常一句话）。undefined / null / '' 时直接透传 children——供条件提示。 */
  content?: React.ReactNode
  /** 落位：auto 四向实测可用空间择优（上方优先，同原生 title 直觉）；显式方向空间不足时翻对侧。 */
  placement?: TipPlacement
  /** 气泡与触发器的主轴间距（px）。 */
  offset?: number
  /** 包裹元素：默认 span（inline-flex），块级内容传 'div'（避免 span 套 p 的非法嵌套）。 */
  as?: 'span' | 'div'
  /** 仅当包裹层内带 data-yak-overflow 的元素（兜底首个子元素）横向或纵向被截断时才弹。 */
  onlyWhenTruncated?: boolean
  /** 追加到包裹层的类名（flex 容器里按需传 flex-1 min-w-0 等）。 */
  wrapClassName?: string
  children?: React.ReactNode
}

const opposite = (side: TipSide): TipSide => (side === 'top' ? 'bottom' : side === 'bottom' ? 'top' : side === 'left' ? 'right' : 'left')

const ARROW: Record<TipSide, { clip: string; style: React.CSSProperties }> = {
  top: { clip: 'polygon(50% 100%, 0 0, 100% 0)', style: { bottom: -4, left: '50%', marginLeft: -8, width: 16, height: 4 } },
  bottom: { clip: 'polygon(50% 0, 0 100%, 100% 100%)', style: { top: -4, left: '50%', marginLeft: -8, width: 16, height: 4 } },
  left: { clip: 'polygon(100% 50%, 0 0, 0 100%)', style: { right: -4, top: '50%', marginTop: -8, width: 4, height: 16 } },
  right: { clip: 'polygon(0 50%, 100% 0, 100% 100%)', style: { left: -4, top: '50%', marginTop: -8, width: 4, height: 16 } },
}

/**
 * 轻提示（与 we-portal 的 WeTip 同语义）：鼠标悬停或键盘聚焦触发器弹出深色小气泡，
 * 移开 / 失焦 / Escape 即关。只读一句话、不抢焦点、不参与交互。
 *
 * 气泡 portal 到 body 且 position:fixed（不受面板 overflow 裁剪），按触发器 rect
 * 实测落位，滚动 / resize 时跟随重算；先挂载隐藏测量再落位，避免闪跳。
 * 无障碍：气泡 role=tooltip，打开时挂到触发器 aria-describedby。
 */
export function Tip({ content, placement = 'auto', offset = 6, as: Tag = 'span', onlyWhenTruncated = false, wrapClassName, children }: TipProps) {
  const hasContent = content !== undefined && content !== null && content !== ''
  const tipId = `yushe-agent-kit-tip-${React.useId().replaceAll(':', '')}`
  const [open, setOpen] = React.useState(false)
  const [pos, setPos] = React.useState<{ left: number; top: number; side: TipSide } | null>(null)
  const wrapRef = React.useRef<HTMLElement | null>(null)
  const layerRef = React.useRef<HTMLDivElement | null>(null)
  const timer = React.useRef<number | undefined>(undefined)

  React.useEffect(() => () => window.clearTimeout(timer.current), [])

  /** 各向主轴可用空间（px）。 */
  const spaceOf = (side: TipSide, rect: DOMRect, vw: number, vh: number) =>
    side === 'top' ? rect.top : side === 'bottom' ? vh - rect.bottom : side === 'left' ? rect.left : vw - rect.right

  /** 实测落位：先定 side，再按主轴 offset 展开、交叉轴居中后夹紧在视口内。 */
  const place = () => {
    const wrap = wrapRef.current
    const layer = layerRef.current
    if (wrap === null || layer === null) return
    const trigger = wrap.firstElementChild instanceof Element ? wrap.firstElementChild : wrap
    const rect = trigger.getBoundingClientRect()
    const w = layer.offsetWidth
    const height = layer.offsetHeight
    const vw = window.innerWidth
    const vh = window.innerHeight
    /** 沿 side 弹出所需的主轴空间。 */
    const need = (side: TipSide) => (side === 'top' || side === 'bottom' ? height : w) + offset
    let side: TipSide
    if (placement === 'auto') {
      // 上方优先；纵向都放不下才落到左右（取较宽者）
      side = spaceOf('top', rect, vw, vh) >= need('top') ? 'top'
        : spaceOf('bottom', rect, vw, vh) >= need('bottom') ? 'bottom'
          : spaceOf('right', rect, vw, vh) >= spaceOf('left', rect, vw, vh) ? 'right' : 'left'
    } else {
      side = placement
      if (spaceOf(side, rect, vw, vh) < need(side) && spaceOf(opposite(side), rect, vw, vh) > spaceOf(side, rect, vw, vh)) side = opposite(side)
    }
    const clamp = (value: number, max: number) => Math.min(Math.max(value, VIEWPORT_GAP), Math.max(VIEWPORT_GAP, max))
    const left = side === 'top' || side === 'bottom'
      ? clamp(rect.left + rect.width / 2 - w / 2, vw - w - VIEWPORT_GAP)
      : side === 'left' ? rect.left - w - offset : rect.right + offset
    const top = side === 'left' || side === 'right'
      ? clamp(rect.top + rect.height / 2 - height / 2, vh - height - VIEWPORT_GAP)
      : side === 'top' ? rect.top - height - offset : rect.bottom + offset
    setPos(prev => (prev !== null && prev.left === left && prev.top === top && prev.side === side ? prev : { left, top, side }))
  }

  React.useLayoutEffect(() => { if (open) place() })

  React.useEffect(() => {
    if (!open) return undefined
    const follow = () => place()
    window.addEventListener('scroll', follow, { capture: true, passive: true })
    window.addEventListener('resize', follow)
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', follow, { capture: true } as EventListenerOptions)
      window.removeEventListener('resize', follow)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const show = () => {
    if (onlyWhenTruncated) {
      const wrap = wrapRef.current
      const target = wrap === null ? null
        : wrap.querySelector('[data-yak-overflow]') ?? (wrap.firstElementChild instanceof Element ? wrap.firstElementChild : null)
      if (target === null || (target.scrollHeight <= target.clientHeight && target.scrollWidth <= target.clientWidth)) return
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(true), SHOW_DELAY)
  }
  const hide = () => { window.clearTimeout(timer.current); setOpen(false) }

  return (
    <>
      <Tag
        ref={wrapRef as unknown as React.Ref<HTMLDivElement>}
        className={cn('yak-ui inline-flex min-w-0', wrapClassName)}
        onMouseEnter={hasContent ? show : undefined}
        onMouseLeave={hasContent ? hide : undefined}
        onFocusCapture={hasContent ? show : undefined}
        onBlurCapture={hasContent ? hide : undefined}
      >
        {React.isValidElement<{ 'aria-describedby'?: string }>(children) && hasContent
          ? React.cloneElement(children, { 'aria-describedby': open ? tipId : undefined })
          : children}
      </Tag>
      {open && hasContent && createPortal(
        <div
          id={tipId} role="tooltip" ref={layerRef} onMouseEnter={hide}
          className={cn(`yak-tip yak-ui fixed ${LAYER.tip} max-w-80 px-2.5 py-1 rounded-md bg-tip text-11 leading-[1.45] text-tip-ink shadow-tip text-left [overflow-wrap:anywhere] forced-colors:outline-1 forced-colors:outline-solid forced-colors:outline-[CanvasText]`)}
          style={pos === null ? { visibility: 'hidden' } : { left: pos.left, top: pos.top }}
        >
          {pos === null ? null : <span aria-hidden className="yak-tipArrow absolute bg-inherit" style={{ clipPath: ARROW[pos.side].clip, ...ARROW[pos.side].style }} />}
          {content}
        </div>,
        document.body,
      )}
    </>
  )
}
