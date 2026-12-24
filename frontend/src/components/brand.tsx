/** The only place the logo is referenced. To change it, replace public/brand/logo.png and run `npm run icons`. */
export function Brand({ size = 32 }: { size?: number }) {
  return (
    <span className="brand">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${import.meta.env.BASE_URL}brand/logo-mark.png`} alt="" width={size} height={size} className="rounded-md" />
      LaunchpadX
    </span>
  );
}
/** Large logo for sign-in and loading screens. */
export function LogoBadge({ size = 96 }: { size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`${import.meta.env.BASE_URL}brand/logo-mark.png`} alt="LaunchpadX logo" width={size} height={size} className="rounded-2xl mx-auto" />;
}
