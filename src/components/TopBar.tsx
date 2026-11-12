import { BackIcon, GearIcon } from './icons'

export function TopBar({
  title = 'Bandicroc Projector',
  back,
  stat,
  onOpenSettings
}: {
  title?: string
  /** Shows a back button on the left, e.g. { label: 'Home', onClick }. */
  back?: { label: string; onClick: () => void }
  /** Shown next to the settings gear. */
  stat?: React.ReactNode
  onOpenSettings: () => void
}) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        {back && (
          <button className="btn btn-ghost back-btn" onClick={back.onClick} title="Back (Esc)" data-tour="back">
            <BackIcon />
            <span className="back-label">{back.label}</span>
          </button>
        )}
      </div>
      <h1 className="app-title" title={title}>
        {title}
      </h1>
      <div className="topbar-right">
        {stat}
        <button className="icon-btn" aria-label="Settings" title="Settings" onClick={onOpenSettings} data-tour="settings">
          <GearIcon />
        </button>
      </div>
    </header>
  )
}
