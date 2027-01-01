import { describe, expect, it } from "vitest";
import {
  buildAdventurerOptions,
  DEFAULT_CHIBI_AVATAR_CONFIG,
  getLockedAvatarItem,
  normalizeChibiAvatarConfig,
  parseChibiAvatarConfig,
  randomFreeChibiConfig,
} from "@/src/lib/chibi-avatar-config";

describe("DiceBear adventurer avatar configuration", () => {
  it("chỉ chấp nhận giá trị hợp lệ và chuyển đổi an toàn cấu hình cũ", () => {
    expect(parseChibiAvatarConfig(DEFAULT_CHIBI_AVATAR_CONFIG)).toEqual(
      DEFAULT_CHIBI_AVATAR_CONFIG
    );
    expect(
      parseChibiAvatarConfig({
        ...DEFAULT_CHIBI_AVATAR_CONFIG,
        glasses: "admin-only-item",
      })
    ).toBeNull();
    expect(normalizeChibiAvatarConfig(null)).toEqual(
      DEFAULT_CHIBI_AVATAR_CONFIG
    );

    // Chuyển đổi mượt dữ liệu SVG cũ đã lưu trong profiles.avatar_config
    const migrated = normalizeChibiAvatarConfig({
      gender: "girl",
      skinTone: "medium",
      hairStyle: "bob",
      hairColor: "pink",
      outfit: "tee",
      hat: "crown",
      accessory: "sunglasses",
      mood: "auto",
    });
    expect(migrated).toMatchObject({
      gender: "girl",
      hair: "long04",
      hairColor: "dba3be",
      skinColor: "ecad80",
      glasses: "variant01",
      backgroundColor: "fde68a",
    });
  });

  it("khóa món hiếm với tài khoản Free và mở miễn phí cho Pro", () => {
    const config = {
      ...DEFAULT_CHIBI_AVATAR_CONFIG,
      hair: "short15" as const,
      glasses: "variant01" as const,
      backgroundColor: "fde68a",
    };

    expect(getLockedAvatarItem(config, [], false)?.id).toBe("hair:short15");
    expect(getLockedAvatarItem(config, ["hair:short15"], false)?.id).toBe(
      "glasses:variant01"
    );
    expect(
      getLockedAvatarItem(
        config,
        ["hair:short15", "glasses:variant01"],
        false
      )?.id
    ).toBe("bg:fde68a");
    expect(getLockedAvatarItem(config, [], true)).toBeNull();
  });

  it("tạo nhân vật ngẫu nhiên miễn phí hợp lệ và sinh options DiceBear chuẩn", () => {
    const look = randomFreeChibiConfig(() => 0);
    expect(parseChibiAvatarConfig(look)).toEqual(look);
    expect(getLockedAvatarItem(look, [], false)).toBeNull();

    const opts = buildAdventurerOptions(look);
    expect(opts.hair).toEqual([look.hair]);
    expect(opts.hairProbability).toBe(100);
    expect(opts.backgroundColor).toEqual([look.backgroundColor]);
  });
});
