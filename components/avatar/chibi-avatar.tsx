import { cn } from "cn";
import {
  CHIBI_HAIR_COLORS,
  CHIBI_SKIN_TONES,
  DEFAULT_CHIBI_AVATAR_CONFIG,
  normalizeChibiAvatarConfig,
  type ChibiAvatarConfig,
  type ChibiMood,
} from "@/src/lib/chibi-avatar-config";

interface ChibiAvatarProps {
  config?: ChibiAvatarConfig | null;
  mood?: ChibiMood;
  isPro?: boolean;
  animated?: boolean;
  className?: string;
}

export function ChibiAvatar({
  config: configValue = DEFAULT_CHIBI_AVATAR_CONFIG,
  mood,
  isPro = false,
  animated = true,
  className,
}: ChibiAvatarProps) {
  const config = normalizeChibiAvatarConfig(configValue);
  const skin =
    CHIBI_SKIN_TONES.find((tone) => tone.id === config.skinTone) ??
    CHIBI_SKIN_TONES[1];
  const hair =
    CHIBI_HAIR_COLORS.find((color) => color.id === config.hairColor) ??
    CHIBI_HAIR_COLORS[0];
  const faceMood = mood && mood !== "auto" ? mood : config.mood === "auto" ? "happy" : config.mood;
  const hasLongBackHair = ["long", "ponytail", "wavy", "bob"].includes(
    config.hairStyle
  );
  const premiumLook =
    isPro ||
    ["business", "streetwear", "astronaut", "pajamas", "ao-dai"].includes(
      config.outfit
    ) ||
    config.hat === "crown";

  return (
    <svg
      viewBox="0 0 120 140"
      role="img"
      aria-label={`Nhân vật TingVí ${config.gender === "boy" ? "nam" : "nữ"}`}
      className={cn(
        "size-full select-none",
        animated && "animate-[tingvi-float_3s_ease-in-out_infinite] motion-reduce:animate-none",
        className
      )}
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="60" cy="70" r="57" fill="#E8F8F1" />
      <circle cx="60" cy="70" r="48" fill="#FFF8E8" fillOpacity=".76" />
      {premiumLook && (
        <>
          <path
            d="M22 30l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5ZM96 49l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5 1.5-4Z"
            fill="#F5C84C"
          />
          <circle cx="95" cy="88" r="2" fill="#F5C84C" />
        </>
      )}

      {hasLongBackHair && (
        <g fill={hair.color}>
          {config.hairStyle === "bob" ? (
            <path d="M24 61c0-25 13-38 36-38s36 13 36 38v25c-8 9-17 13-27 13H49c-10 0-19-4-25-13V61Z" />
          ) : config.hairStyle === "ponytail" ? (
            <>
              <path d="M86 45c18-3 23 10 18 23-3 8-11 12-18 10V45Z" />
              <path d="M27 58c0-24 13-36 33-36 22 0 35 14 35 39v30c-7 12-17 18-31 18H48c-12 0-20-6-25-17l4-34Z" />
            </>
          ) : config.hairStyle === "wavy" ? (
            <>
              <path d="M28 52c-9 12-5 21 1 27-9 11-2 22 5 24-2 10 7 15 15 10l2-48-23-13ZM91 48c11 9 10 20 3 28 8 11 4 21-4 25 1 9-7 14-15 10l-2-47 18-16Z" />
              <path d="M27 57c0-24 13-36 33-36 22 0 35 14 35 39v29H27V57Z" />
            </>
          ) : (
            <path d="M27 57c0-24 13-36 33-36 22 0 35 14 35 39v37H27V57Z" />
          )}
          {config.hairStyle === "ponytail" && (
            <circle cx="91" cy="43" r="7" fill="#E88EA8" />
          )}
        </g>
      )}

      <path
        d="M34 94c5-5 13-8 26-8s21 3 26 8l13 35c-11 7-24 10-39 10s-28-3-39-10l13-35Z"
        fill={
          config.outfit === "astronaut"
            ? "#F7FAFC"
            : config.outfit === "ao-dai"
              ? "#D64B52"
              : config.outfit === "business"
                ? "#334155"
                : config.outfit === "pajamas"
                  ? "#A78BFA"
                  : config.outfit === "student"
                    ? "#F8FAFC"
                    : config.outfit === "pinafore"
                      ? "#F59E0B"
                      : config.outfit === "streetwear"
                        ? "#374151"
                        : config.outfit === "hoodie"
                          ? "#14B8A6"
                          : "#38BDF8"
        }
        stroke="#344054"
        strokeOpacity=".13"
        strokeWidth="2"
      />
      {config.outfit === "hoodie" && (
        <>
          <path d="M42 92c3-8 9-11 18-11s15 3 18 11l-8 9H50l-8-9Z" fill="#0F766E" />
          <path d="M53 99v27m14-27v27" stroke="#D8FFF6" strokeWidth="2" strokeLinecap="round" />
          <circle cx="53" cy="116" r="1.5" fill="#D8FFF6" />
          <circle cx="67" cy="116" r="1.5" fill="#D8FFF6" />
        </>
      )}
      {config.outfit === "student" && (
        <>
          <path d="m43 91 17 11 17-11-7 39H50l-7-39Z" fill="#FFFFFF" />
          <path d="m55 101 5 5 5-5-3 27h-4l-3-27Z" fill="#2563EB" />
          <circle cx="60" cy="112" r="1.3" fill="#64748B" />
          <circle cx="60" cy="120" r="1.3" fill="#64748B" />
        </>
      )}
      {config.outfit === "pinafore" && (
        <>
          <path d="m41 91 7 5h24l7-5 7 38H34l7-38Z" fill="#FB7185" />
          <path d="m45 91 5 4 10-4 10 4 5-4" fill="none" stroke="#9D174D" strokeWidth="3" />
          <path d="M60 106v2m-7 8h14" stroke="#FFF7ED" strokeWidth="2" strokeLinecap="round" />
          <circle cx="60" cy="100" r="3" fill="#FDE68A" />
        </>
      )}
      {config.outfit === "business" && (
        <>
          <path d="m43 91 17 12 17-12 8 38H35l8-38Z" fill="#F8FAFC" />
          <path d="m43 91 17 12-8 10-8-9m33-13-17 12 8 10 8-9" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1.5" />
          <path d="m58 104 2-2 2 2-2 17-2-17Z" fill="#DC4755" />
          <circle cx="60" cy="126" r="1.6" fill="#F8FAFC" />
        </>
      )}
      {config.outfit === "streetwear" && (
        <>
          <path d="m39 96 10-7h22l10 7-6 8H45l-6-8Z" fill="#111827" />
          <path d="m45 94 15 6 15-6" fill="none" stroke="#F472B6" strokeWidth="3" />
          <path d="M47 114h26" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
          <circle cx="60" cy="121" r="3" fill="#F472B6" />
        </>
      )}
      {config.outfit === "astronaut" && (
        <>
          <path d="m43 91 17 12 17-12 8 38H35l8-38Z" fill="#E2E8F0" />
          <rect x="49" y="106" width="22" height="16" rx="5" fill="#7DD3FC" stroke="#64748B" strokeWidth="2" />
          <circle cx="55" cy="114" r="2" fill="#FDE68A" />
          <circle cx="65" cy="114" r="2" fill="#FB7185" />
          <path d="M50 128v4m20-4v4" stroke="#64748B" strokeWidth="2" />
        </>
      )}
      {config.outfit === "pajamas" && (
        <>
          <path d="m41 94 10-7h18l10 7-5 8H46l-5-8Z" fill="#C4B5FD" />
          <circle cx="52" cy="111" r="4" fill="#FDE68A" />
          <circle cx="68" cy="111" r="4" fill="#FDE68A" />
          <path d="M54 122q6 5 12 0" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
      {config.outfit === "ao-dai" && (
        <>
          <path d="m43 91 17 10 17-10 8 38H35l8-38Z" fill="#EF767A" />
          <path d="M60 102v27m-9-24 9 6 9-6" fill="none" stroke="#FDE68A" strokeWidth="2" />
          <path d="m39 129 8-11m34 11-8-11" stroke="#FDE68A" strokeWidth="2" />
          <circle cx="60" cy="109" r="2" fill="#FDE68A" />
        </>
      )}

      <path
        d="M38 52c0-18 9-29 22-29s22 11 22 29v15c0 20-10 31-22 31S38 87 38 67V52Z"
        fill={skin.color}
      />
      <path d="M38 61c-8-7-13 3-6 12 2 3 5 4 8 3m42-15c8-7 13 3 6 12-2 3-5 4-8 3" fill={skin.color} />
      <ellipse cx="46" cy="77" rx="7" ry="3.7" fill="#F47C8B" fillOpacity=".42" />
      <ellipse cx="74" cy="77" rx="7" ry="3.7" fill="#F47C8B" fillOpacity=".42" />

      {config.gender === "boy" ? (
        <>
          <path d="m43 53 11-2-2 3-9 1m24-4 11 2v2l-10-1-2-2Z" fill="#4B312A" />
          {faceMood === "sleepy" ? (
            <>
              <path d="M43 64q5 5 10 0m14 0q5 5 10 0" fill="none" stroke="#30252A" strokeWidth="3" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="48" cy="64" rx="4" ry="5" fill="#30252A" />
              <ellipse cx="72" cy="64" rx="4" ry="5" fill="#30252A" />
              <circle cx="49.5" cy="62.5" r="1.5" fill="white" />
              <circle cx="73.5" cy="62.5" r="1.5" fill="white" />
            </>
          )}
        </>
      ) : (
        <>
          {faceMood === "sleepy" ? (
            <>
              <path d="M42 63q5 6 11 0m14 0q5 6 11 0" fill="none" stroke="#30252A" strokeWidth="2.5" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="48" cy="64" rx="4" ry="5" fill="#30252A" />
              <ellipse cx="72" cy="64" rx="4" ry="5" fill="#30252A" />
              <circle cx="49.5" cy="62.5" r="1.5" fill="white" />
              <circle cx="73.5" cy="62.5" r="1.5" fill="white" />
              <path d="m42 58-3-3m6 2-2-4m34 5 3-3m-6 2 2-4" stroke="#30252A" strokeWidth="1.5" strokeLinecap="round" />
            </>
          )}
        </>
      )}

      {faceMood === "worried" && (
        <path d="m43 56 9 2m25-2-9 2" stroke="#5B3D38" strokeWidth="2" strokeLinecap="round" />
      )}
      {faceMood === "radiant" && (
        <>
          <path d="m43 63 2 3 3-2-1 4 3 2-4 1-1 4-2-4-4-1 3-2-1-4Zm24 0 2 3 3-2-1 4 3 2-4 1-1 4-2-4-4-1 3-2-1-4Z" fill="#FFFFFF" />
        </>
      )}
      {faceMood === "worried" ? (
        <ellipse cx="60" cy="83" rx="4" ry="5" fill="#8D4A4A" />
      ) : faceMood === "sleepy" ? (
        <path d="M56 82q4 3 8 0" fill="none" stroke="#8D4A4A" strokeWidth="2.5" strokeLinecap="round" />
      ) : (
        <path d="M52 80q8 11 16 0" fill="none" stroke="#8D4A4A" strokeWidth="2.7" strokeLinecap="round" />
      )}

      <g fill={hair.color}>
        {config.hairStyle === "short" && (
          <path d="M36 53c-3-20 8-32 24-32 17 0 27 12 24 30l-9-10-7 4-8-8-7 8-8-3-9 11Z" />
        )}
        {config.hairStyle === "korean" && (
          <>
            <path d="M36 54c-3-21 8-33 24-33 17 0 27 13 24 31l-8-8-7 9-8-8-7 12-7-10-11 7Z" />
            <path d="M59 34c-3 9-1 17 2 23m2-21c5 7 6 14 5 20" fill="none" stroke="#FFFFFF" strokeOpacity=".18" strokeWidth="2" />
          </>
        )}
        {config.hairStyle === "ramen" && (
          <>
            <path d="M35 55c-2-21 9-34 25-34 18 0 28 14 24 34l-8-6-5 7-8-7-7 8-7-7-8 7-6-2Z" />
            {[39, 48, 57, 66, 75, 82].map((x, index) => (
              <circle key={x} cx={x} cy={index % 2 ? 35 : 31} r="6" fill={hair.color} />
            ))}
          </>
        )}
        {config.hairStyle === "spiky" && (
          <path d="m36 53 2-15 10 6 1-15 11 11 8-15 5 17 12-5-2 18-9-8-7 7-8-9-8 10-9-6-6 7Z" />
        )}
        {config.hairStyle === "bob" && (
          <path d="M36 53c-2-20 8-32 24-32 18 0 27 13 24 31l-9-9-8 6-7-8-8 8-8-4-8 8Z" />
        )}
        {config.hairStyle === "long" && (
          <>
            <path d="M36 53c-3-21 8-32 24-32 18 0 27 13 24 33l-9-10-8 6-8-9-8 10-8-4-8 6Z" />
            <path d="M43 43c-4 8-5 14-5 22m39-23c4 8 5 15 5 24" fill="none" stroke="#FFFFFF" strokeOpacity=".22" strokeWidth="2" />
          </>
        )}
        {config.hairStyle === "ponytail" && (
          <path d="M36 53c-2-21 8-32 24-32 17 0 27 13 24 31l-8-9-8 7-8-9-8 10-8-4-8 6Z" />
        )}
        {config.hairStyle === "buns" && (
          <>
            <path d="M36 53c-2-21 8-32 24-32 18 0 27 13 24 31l-9-9-8 7-8-9-8 10-8-4-8 6Z" />
            <circle cx="34" cy="34" r="10" />
            <circle cx="86" cy="34" r="10" />
          </>
        )}
        {config.hairStyle === "wavy" && (
          <path d="M36 53c-3-21 8-32 24-32 18 0 27 13 24 33l-8-10-5 7-7-9-5 10-7-6-5 8-6-5-7 6Z" />
        )}
      </g>

      {config.accessory === "round-glasses" && (
        <g fill="none" stroke="#334155" strokeWidth="2.5">
          <circle cx="48" cy="65" r="8" />
          <circle cx="72" cy="65" r="8" />
          <path d="M56 64h8m-24-1-5-2m42 2 5-2" />
        </g>
      )}
      {config.accessory === "sunglasses" && (
        <g>
          <path d="M38 59h20v10c-5 5-16 5-19-1l-1-9Zm24 0h20l-1 9c-3 6-14 6-19 1V59Z" fill="#172033" />
          <path d="M42 61h8" stroke="#FFFFFF" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" />
          <path d="M66 61h8" stroke="#FFFFFF" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" />
          <path d="M58 62h4" stroke="#172033" strokeWidth="2.5" />
        </g>
      )}
      {config.accessory === "headphones" && (
        <g fill="none" stroke="#F472B6" strokeWidth="4">
          <path d="M34 63V54c0-17 11-26 26-26s26 9 26 26v9" />
          <rect x="31" y="58" width="8" height="16" rx="4" fill="#F472B6" />
          <rect x="81" y="58" width="8" height="16" rx="4" fill="#F472B6" />
        </g>
      )}
      {config.accessory === "bandage" && (
        <g transform="rotate(-25 76 72)">
          <rect x="68" y="68" width="17" height="8" rx="4" fill="#F7D8B5" stroke="#C88962" strokeWidth="1" />
          <path d="M74 70v4m4-4v4" stroke="#C88962" strokeWidth="1" />
        </g>
      )}
      {config.accessory === "hair-bow" && (
        <g fill="#F472B6" stroke="#BE185D" strokeWidth="1">
          <path d="m78 35-12-7 2 13 10-3Zm2 0 12-7-2 13-10-3Z" />
          <circle cx="80" cy="35" r="3" fill="#FDE68A" />
        </g>
      )}

      {config.hat === "cap" && (
        <g>
          <path d="M35 43c1-16 10-24 25-24 15 0 23 9 24 24H35Z" fill="#3B82F6" stroke="#1D4ED8" strokeWidth="2" />
          <path d="M65 42c17-2 25 3 25 7-10 4-21 3-30-1" fill="#2563EB" stroke="#1D4ED8" strokeWidth="2" />
          <path d="M47 31h9" stroke="#DBEAFE" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {config.hat === "beanie" && (
        <g>
          <path d="M35 47c1-19 10-28 25-28s24 9 25 28H35Z" fill="#A855F7" stroke="#7E22CE" strokeWidth="2" />
          <path d="M35 43h50v8H35z" fill="#C084FC" />
          <circle cx="60" cy="18" r="5" fill="#FDE68A" />
        </g>
      )}
      {config.hat === "cat-ears" && (
        <path d="m36 45 4-23 18 16 18-16 8 23-15-8-10 8-10-8-13 8Z" fill={hair.color} stroke="#5B3D38" strokeWidth="2" strokeLinejoin="round" />
      )}
      {config.hat === "bunny-ears" && (
        <g>
          <path d="M44 40c-8-24-5-34 1-34 9 0 12 15 12 31m7 3c1-25 6-36 12-33 8 4 4 22-2 35" fill="#FFF7ED" stroke="#D1A7A7" strokeWidth="2" />
          <path d="M47 34c-3-14-2-20 0-20 4 0 6 10 7 20m13 2c2-13 5-20 7-18 4 2 0 12-3 20" fill="#F9A8D4" />
        </g>
      )}
      {config.hat === "space-helmet" && (
        <g>
          <path d="M31 58c0-24 11-38 29-38s29 14 29 38" fill="#E0F2FE" fillOpacity=".6" stroke="#64748B" strokeWidth="4" />
          <path d="M34 51h52" stroke="#38BDF8" strokeWidth="3" />
          <circle cx="77" cy="38" r="3" fill="#FDE68A" />
        </g>
      )}
      {config.hat === "crown" && (
        <g>
          <path d="m38 42-4-20 13 9 13-18 13 18 13-9-4 20H38Z" fill="#FACC15" stroke="#A16207" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M38 42h44v7H38z" fill="#FDE68A" stroke="#A16207" strokeWidth="2" />
          <circle cx="47" cy="35" r="2.2" fill="#FB7185" />
          <circle cx="60" cy="28" r="2.2" fill="#60A5FA" />
          <circle cx="73" cy="35" r="2.2" fill="#34D399" />
        </g>
      )}
    </svg>
  );
}
