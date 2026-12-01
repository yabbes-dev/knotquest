export function WeddingMonogram() {
  return (
    <span className="wedding-monogram" aria-label="Dheeraj and Sandra">
      <span className="wedding-monogram__ribbon" aria-hidden="true">❦</span>
      <span aria-hidden="true">D &amp; S</span>
    </span>
  );
}

export function WeddingHero({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <section className="wedding-hero">
      <div className="wedding-hero__content">
        <h1 className="wedding-hero__title">{title}</h1>
        {children}
      </div>
    </section>
  );
}
