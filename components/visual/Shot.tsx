/** A screenshot in a plain browser frame: three dots and the address, then the picture. */
export default function Shot({
  src,
  alt,
  address,
  width = 1600,
  height = 944,
}: {
  src: string;
  alt: string;
  address: string;
  width?: number;
  height?: number;
}) {
  return (
    <figure className="shot">
      <div className="shot-bar" aria-hidden="true">
        <i />
        <i />
        <i />
        <span>{address}</span>
      </div>
      <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" />
    </figure>
  );
}
