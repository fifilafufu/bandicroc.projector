function GearIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}

export function App() {
  return (
    <div className="shell">
      <header className="topbar">
        <div />
        <h1 className="app-title">Class Materials</h1>
        <div className="topbar-right">
          <span className="pill">
            <span className="pill-number">0</span>
            <span className="pill-label">Lessons done</span>
          </span>
          {/* Opens the Settings dialog once PLAN 4.1 is built. */}
          <button className="icon-btn" aria-label="Settings" title="Settings (not built yet)" disabled>
            <GearIcon />
          </button>
        </div>
      </header>

      {/* Placeholder until the first-run screen (PLAN 1.2) replaces it. */}
      <section className="card">
        <h2>Getting started</h2>
        <p className="helper">Picking your class materials folder is the next build step (PLAN 1.2). Until then this button does nothing.</p>
        <div>
          <button className="btn btn-primary" disabled>
            Choose folder
          </button>
        </div>
      </section>
    </div>
  )
}
