import type { ReactNode } from "react";

export function PictureFrame({
  orientation,
  plaque,
  children,
}: {
  orientation: "portrait" | "landscape";
  plaque?: string;
  children: ReactNode;
}) {
  return (
    <figure className={`picture picture--${orientation}`}>
      <div className="picture__frame">
        <div className="picture__mat">
          <div className="picture__opening">{children}</div>
        </div>
      </div>
      {plaque ? <figcaption className="picture__plaque">{plaque}</figcaption> : null}
    </figure>
  );
}
