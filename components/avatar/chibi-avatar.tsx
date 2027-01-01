/* eslint-disable @next/next/no-img-element */
"use client";

import * as React from "react";
import { createAvatar } from "@dicebear/core";
import { adventurer } from "@dicebear/collection";
import { cn } from "cn";
import {
  buildAdventurerOptions,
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
  animated = false,
  className,
}: ChibiAvatarProps) {
  const config = normalizeChibiAvatarConfig(configValue);

  const dataUri = React.useMemo(() => {
    const options = buildAdventurerOptions(config, mood);
    return createAvatar(adventurer, options).toDataUri();
  }, [config, mood]);

  return (
    <div
      className={cn(
        "relative inline-flex size-full items-center justify-center overflow-hidden rounded-full select-none",
        isPro &&
          "ring-2 ring-amber-400/90 ring-offset-1 ring-offset-background dark:ring-amber-400/80",
        animated &&
          "animate-[tingvi-float_3s_ease-in-out_infinite] motion-reduce:animate-none",
        className
      )}
    >
      <img
        src={dataUri}
        alt={`Nhân vật TingVí ${config.gender === "boy" ? "nam" : "nữ"}`}
        draggable={false}
        className="size-full object-cover"
      />
    </div>
  );
}
