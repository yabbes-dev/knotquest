import type { ReactNode } from "react";

export function PictureFrame({
  orientation,
  name,
  quote,
  selfieUrl,
  children,
}: {
  orientation: "portrait" | "landscape";
  name: string;
  quote: string;
  selfieUrl?: string;
  children: ReactNode;
}) {
  return (
    <figure className={`picture picture--${orientation}`}>
      <figcaption className="picture__credit">
        {selfieUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="picture__selfie" src={selfieUrl} alt="" />
        ) : (
          <span className="picture__selfie picture__selfie--empty" />
        )}
        <span>
          <span className="picture__name">{name}</span>
          {quote ? <span className="picture__quote">{quote}</span> : null}
        </span>
      </figcaption>
      <div className="picture__frame">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="picture__garland" src="/illustrations/garland.svg" alt="" />
        <div className="picture__mat">
          <div className="picture__opening">{children}</div>
        </div>
      </div>
    </figure>
  );
}
