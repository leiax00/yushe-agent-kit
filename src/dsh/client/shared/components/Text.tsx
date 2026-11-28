import { React } from '@shared/lib/runtime'
import { cn } from '@shared/lib/cn'

type Tone = 'status' | 'hint' | 'error'

const toneClass: Record<Tone, string> = {
  status: 'text-13 text-ink-3',
  hint: 'text-12 leading-relaxed text-ink-faint',
  error: 'text-12 text-danger',
}

/** 一句说明文字（状态 / 提示 / 错误）。`alert` 时用 role=alert 让读屏立即播报。 */
export function Note({ tone = 'status', alert = false, id, title, className, children }: {
  tone?: Tone
  alert?: boolean
  id?: string
  title?: string
  className?: string
  children?: React.ReactNode
}) {
  return (
    <p id={id} title={title} role={alert ? 'alert' : 'status'} className={cn('yak-ui m-0', toneClass[tone], className)}>
      {children}
    </p>
  )
}

/** 文字按钮（「重试」「清除筛选」「放弃这次修改」）：下划线、无边框。 */
export function LinkButton({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cn('yak-ui appearance-none bg-transparent border-0 p-0 ml-2 text-13 text-ink underline cursor-pointer', className)} {...props} />
}
