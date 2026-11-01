export function Home({ mainFolder }: { mainFolder: string }) {
  return (
    <section className="card">
      <h2>Categories</h2>
      <p className="helper">
        Using <code className="path">{mainFolder}</code>
      </p>
      {/* Category tiles come in PLAN 1.3. */}
      <p className="helper">Your category tiles will appear here in the next build step.</p>
    </section>
  )
}
