import { GearIcon } from './icons'

export function TopBar({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <header className="topbar">
      <div />
      <h1 className="app-title">Class Materials</h1>
      <div className="topbar-right">
        <button className="icon-btn" aria-label="Settings" title="Settings" onClick={onOpenSettings}>
          <GearIcon />
        </button>
      </div>
    </header>
  )
}
