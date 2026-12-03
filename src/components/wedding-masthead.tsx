export function WeddingMonogram() {
  return (
    <span className="wedding-monogram" aria-label="Anston and Gayathri">
      <span className="wedding-monogram__ribbon" aria-hidden="true">❦</span>
      <span aria-hidden="true">A &amp; G</span>
    </span>
  );
}

export function WeddingHero({
  title,
  children,
  tall = false,
}: {
  title: React.ReactNode;
  children?: React.ReactNode;
  tall?: boolean;
}) {
  return (
    <section className={tall ? "wedding-hero wedding-hero--tall" : "wedding-hero"}>
      <div className="wedding-hero__content">
        <h1 className="wedding-hero__title">{title}</h1>
        {children}
      </div>
    </section>
  );
}
