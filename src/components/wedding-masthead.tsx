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
    <section
      className={tall ? "wedding-hero wedding-hero--tall after:hidden" : "wedding-hero"}
      style={tall ? {
        borderRadius: "1.25rem",
        width: "70%",
        height: "50dvh",
        flex: "none",
        padding: "clamp(0.25rem, 1.5dvh, 1rem) 0.75rem",
      } : undefined}
    >
      <div className="wedding-hero__content">
        <h1
          className="wedding-hero__title"
          style={tall ? { fontSize: "min(12vw, 5.5dvh, 4rem)" } : undefined}
        >
          {title}
        </h1>
        {children}
      </div>
    </section>
  );
}
