import { BackIcon, GearIcon } from './icons'

export function TopBar({
  title = 'Bandicroc Projector',
  kind = 'brand',
  back,
  stat,
  onOpenSettings
}: {
  title?: string
  /** brand: the app name on Home, big; screen: a screen's name (Calendar); file: an open file's name, plain and smaller. */
  kind?: 'brand' | 'screen' | 'file'
  /** Shows a back button on the left, e.g. { label: 'Home', onClick }. */
  back?: { label: string; onClick: () => void }
  /** Shown next to the settings gear. */
  stat?: React.ReactNode
  /** Without it (a pulled-out file window) there is no settings gear. */
  onOpenSettings?: () => void
}) {
  return (
    <header className={`topbar topbar-${kind}`}>
      <div className="topbar-left">
        {back && (
          <button className="btn btn-ghost back-btn" onClick={back.onClick} title={`${back.label} (Esc)`} aria-label={back.label} data-tour="back">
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
        {onOpenSettings && (
          <button className="icon-btn" aria-label="Settings" title="Settings" onClick={onOpenSettings} data-tour="settings">
            <GearIcon />
          </button>
        )}
      </div>
    </header>
  )
}
