import { Snow, StarIcon, Tree } from "@/components/Ornaments";

/**
 * Dev-only artboards for the link-preview image (/og-image, 1200x630) and the
 * home-screen icon (/og-icon, 180x180). Screenshot them into /public; not routed in production.
 */
export function OgPage({ variant }: { variant: "image" | "icon" }) {
  if (variant === "icon") {
    return (
      <div className="grid size-[180px] place-items-center bg-red text-white">
        <StarIcon className="size-[104px]" />
      </div>
    );
  }

  return (
    <div className="relative isolate flex h-[630px] w-[1200px] overflow-hidden bg-paper text-ink">
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(42% 62% at 77% 46%, color-mix(in srgb, var(--gold) 20%, transparent), transparent 70%)",
        }}
      />
      <Snow count={44} contained />

      <div className="relative flex flex-1 flex-col justify-between py-[72px] pl-[80px]">
        <div className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
          <span className="grid size-11 place-items-center rounded-xl bg-red text-white">
            <StarIcon className="size-6" />
          </span>
          Secret Santa
        </div>

        <div>
          <h1 className="text-[124px] leading-[0.95] font-semibold tracking-[-0.045em]">
            Secret
            <br />
            Santa<span className="text-red">.</span>
          </h1>
        </div>

      </div>

      <div className="relative grid w-[440px] place-items-center pr-[40px]">
        <Tree className="w-[300px]" />
      </div>
    </div>
  );
}
