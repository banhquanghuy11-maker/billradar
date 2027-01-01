import { describe, expect, it } from "vitest";
import {
  DEFAULT_CHIBI_AVATAR_CONFIG,
  getLockedAvatarItem,
  normalizeChibiAvatarConfig,
  parseChibiAvatarConfig,
  randomFreeChibiConfig,
} from "@/src/lib/chibi-avatar-config";

describe("Chibi avatar configuration", () => {
  it("accepts only known customization values and falls back safely", () => {
    expect(parseChibiAvatarConfig(DEFAULT_CHIBI_AVATAR_CONFIG)).toEqual(
      DEFAULT_CHIBI_AVATAR_CONFIG
    );
    expect(
      parseChibiAvatarConfig({
        ...DEFAULT_CHIBI_AVATAR_CONFIG,
        outfit: "admin-only-item",
      })
    ).toBeNull();
    expect(normalizeChibiAvatarConfig(null)).toEqual(
      DEFAULT_CHIBI_AVATAR_CONFIG
    );
  });

  it("requires ownership or Pro for premium outfit and crown selections", () => {
    const config = {
      ...DEFAULT_CHIBI_AVATAR_CONFIG,
      outfit: "business",
      hat: "crown",
    };

    expect(getLockedAvatarItem(config, [], false)?.id).toBe(
      "outfit:business"
    );
    expect(
      getLockedAvatarItem(config, ["outfit:business"], false)?.id
    ).toBe("hat:crown");
    expect(getLockedAvatarItem(config, [], true)).toBeNull();
  });

  it("creates a valid free random look", () => {
    const look = randomFreeChibiConfig(() => 0);

    expect(parseChibiAvatarConfig(look)).toEqual(look);
    expect(look).toMatchObject({
      gender: "boy",
      hairStyle: "short",
      outfit: "tee",
      hat: "none",
      accessory: "none",
    });
  });
});
