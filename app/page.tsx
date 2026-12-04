export default function Home() {
  return (
    <main className="mx-auto max-w-2xl p-10">
      <h1 className="font-display text-4xl font-bold text-ink">DoseDrill</h1>
      <p className="mt-2 text-muted">Design tokens are working.</p>

      <div className="card mt-8 p-6">
        <h2 className="font-display text-xl text-mint">Frosted card</h2>
        <p className="mt-1 text-muted">Hover the button below.</p>
        <button className="btn-primary mt-4">Start practice</button>
      </div>

      <div className="mt-6 rounded-2xl bg-gold p-5 font-medium text-base">
        Amber card for streak and tips
      </div>
    </main>
  );
}