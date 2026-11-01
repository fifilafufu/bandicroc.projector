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
        </div>
      </header>

      {/* Placeholder until the first-run screen (PLAN 1.2) replaces it. */}
      <section className="card">
        <h2>Getting started</h2>
        <p className="helper">Pick your class materials folder to begin. Coming in the next step.</p>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary">Choose folder</button>
          <button className="btn">Settings</button>
          <button className="btn" disabled>
            Disabled
          </button>
        </div>
      </section>
    </div>
  )
}
