interface AvatarProps {
  name: string;
  src?: string | null;
  size?: number;
  colorSeed?: string;
}

const PALETTE = ["#F87171", "#FB923C", "#FBBF24", "#34D399", "#22D3EE", "#818CF8", "#F472B6"];

function colorFor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

export function Avatar({ name, src, size = 32, colorSeed }: AvatarProps) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={src}
        alt={name}
        style={{ width: size, height: size }}
        className="rounded-full object-cover"
      />
    );
  }

  const initial = name.trim().charAt(0).toUpperCase() || "?";
  const bg = colorFor(colorSeed || name);

  return (
    <div
      style={{ width: size, height: size, backgroundColor: bg, fontSize: size * 0.4 }}
      className="flex items-center justify-center rounded-full font-semibold text-white"
    >
      {initial}
    </div>
  );
}
