import type { ReactNode } from 'react'

const icon = (children: ReactNode) => (
  <svg
    viewBox="0 0 24 24"
    className="size-6"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.25"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
)

export const BarbellIcon = () => icon(<path d="M2 12h20M4.5 9v6M8 6v12M16 6v12M19.5 9v6" />)
export const ListIcon = () => icon(<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />)
export const HistoryIcon = () => icon(<path d="M12 7v5l3 2M3.5 12a8.5 8.5 0 1 0 2.7-6.2L3.5 8M3.5 4v4h4" />)
export const SettingsIcon = () =>
  icon(<path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5" />)
export const UpIcon = () => icon(<path d="m6 15 6-6 6 6" />)
export const DownIcon = () => icon(<path d="m6 9 6 6 6-6" />)
export const RemoveIcon = () => icon(<path d="M6 6l12 12M18 6 6 18" />)
export const MinusIcon = () => icon(<path d="M5 12h14" />)
export const PlusIcon = () => icon(<path d="M5 12h14M12 5v14" />)
