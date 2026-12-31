import { ImageResponse } from "next/og";

export const OG_IMAGE_SIZE = {
  width: 1200,
  height: 630,
};

export const OG_IMAGE_ALT = "TingVí — Nhắc kịp hạn, ví luôn an toàn";
export const OG_IMAGE_CONTENT_TYPE = "image/png";

async function loadGoogleFontTtf(
  family: string,
  weight: number
): Promise<ArrayBuffer | null> {
  try {
    const cssUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}&display=swap`;
    // User-Agent Safari 5 giúp Google Fonts trả về URL tệp .ttf tương thích trực tiếp với Satori/next/og
    const cssRes = await fetch(cssUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1",
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!cssRes.ok) return null;

    const css = await cssRes.text();
    const matches = Array.from(
      css.matchAll(/src:\s*url\((https:\/\/[^)]+\.ttf)\)\s*format\('truetype'\)/g)
    );
    const fontUrl = matches[0]?.[1];
    if (!fontUrl) return null;

    const fontRes = await fetch(fontUrl, {
      signal: AbortSignal.timeout(6000),
    });
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}

export async function createTingViOgImage(): Promise<ImageResponse> {
  const [fontBold, fontBlack] = await Promise.all([
    loadGoogleFontTtf("Nunito", 700),
    loadGoogleFontTtf("Nunito", 900),
  ]);

  const fonts: Array<{
    name: string;
    data: ArrayBuffer;
    weight: 700 | 900;
    style: "normal";
  }> = [];

  if (fontBold) {
    fonts.push({
      name: "Nunito",
      data: fontBold,
      weight: 700,
      style: "normal",
    });
  }
  if (fontBlack) {
    fonts.push({
      name: "Nunito",
      data: fontBlack,
      weight: 900,
      style: "normal",
    });
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background:
            "linear-gradient(135deg, #059669 0%, #10B981 48%, #EC4899 100%)",
          padding: "44px",
          fontFamily: fonts.length > 0 ? "Nunito, sans-serif" : "sans-serif",
          position: "relative",
        }}
      >
        {/* Vòng sáng trang trí */}
        <div
          style={{
            position: "absolute",
            top: "-80px",
            left: "-60px",
            width: "340px",
            height: "340px",
            borderRadius: "999px",
            background: "rgba(254, 240, 138, 0.28)",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-90px",
            right: "-50px",
            width: "360px",
            height: "360px",
            borderRadius: "999px",
            background: "rgba(244, 114, 182, 0.34)",
            display: "flex",
          }}
        />

        {/* Thẻ nổi chính kiểu MoMo / Duolingo */}
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: "#FFFDF9",
            borderRadius: "42px",
            border: "5px solid rgba(255, 255, 255, 0.9)",
            boxShadow: "0 24px 60px rgba(15, 23, 42, 0.22)",
            padding: "48px 56px",
          }}
        >
          {/* Phần trên: Linh vật SVG chiếc ví cười + Tên thương hiệu + Slogan */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "36px",
            }}
          >
            {/* Khung linh vật SVG TingVí */}
            <div
              style={{
                width: "184px",
                height: "184px",
                borderRadius: "42px",
                background:
                  "linear-gradient(145deg, #ECFDF5 0%, #FFFFFF 55%, #FDF2F8 100%)",
                border: "4px solid #A7F3D0",
                boxShadow: "0 10px 0 0 #A7F3D0",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <svg
                width="148"
                height="148"
                viewBox="0 0 120 120"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* Tia sáng "ting" */}
                <path
                  d="M60 8V16"
                  stroke="#F59E0B"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <path
                  d="M36 15L41 21"
                  stroke="#EC4899"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <path
                  d="M84 15L79 21"
                  stroke="#10B981"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                {/* Chuông vàng */}
                <circle cx="60" cy="21" r="4" fill="#F59E0B" />
                <path
                  d="M47 37C47 29.82 52.82 24 60 24C67.18 24 73 29.82 73 37V41H47V37Z"
                  fill="#FACC15"
                  stroke="#D97706"
                  strokeWidth="3.2"
                  strokeLinejoin="round"
                />
                <rect
                  x="43"
                  y="38.5"
                  width="34"
                  height="6"
                  rx="3"
                  fill="#F59E0B"
                  stroke="#B45309"
                  strokeWidth="2.4"
                />
                {/* Thân ví xanh ngọc */}
                <rect
                  x="20"
                  y="45"
                  width="76"
                  height="58"
                  rx="20"
                  fill="#047857"
                />
                <rect
                  x="18"
                  y="49"
                  width="78"
                  height="54"
                  rx="19"
                  fill="#10B981"
                  stroke="#047857"
                  strokeWidth="3.6"
                />
                {/* Quai cài hồng */}
                <rect
                  x="80"
                  y="67"
                  width="24"
                  height="20"
                  rx="10"
                  fill="#EC4899"
                  stroke="#9D174D"
                  strokeWidth="3.4"
                />
                <circle
                  cx="91"
                  cy="77"
                  r="4.5"
                  fill="#FEF08A"
                  stroke="#CA8A04"
                  strokeWidth="2"
                />
                {/* Mắt cười và má hồng */}
                <circle cx="42" cy="73" r="4.8" fill="#0F172A" />
                <circle cx="43.5" cy="71.5" r="1.6" fill="#FFFFFF" />
                <circle cx="66" cy="73" r="4.8" fill="#0F172A" />
                <circle cx="67.5" cy="71.5" r="1.6" fill="#FFFFFF" />
                <ellipse
                  cx="35"
                  cy="80"
                  rx="4.8"
                  ry="2.8"
                  fill="#FB7185"
                />
                <ellipse
                  cx="73"
                  cy="80"
                  rx="4.8"
                  ry="2.8"
                  fill="#FB7185"
                />
                <path
                  d="M47 81.5C49.5 86.2 58.5 86.2 61 81.5"
                  stroke="#0F172A"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            {/* Chữ lớn TingVí + Slogan */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "12px",
                flex: 1,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  fontSize: "92px",
                  fontWeight: 900,
                  lineHeight: 1,
                  letterSpacing: "-2px",
                }}
              >
                <span style={{ color: "#0F172A" }}>Ting</span>
                <span style={{ color: "#10B981" }}>Ví</span>
              </div>

              <div
                style={{
                  display: "flex",
                  fontSize: "36px",
                  fontWeight: 900,
                  color: "#DB2777",
                  lineHeight: 1.2,
                }}
              >
                Nhắc kịp hạn, ví luôn an toàn
              </div>

              <div
                style={{
                  display: "flex",
                  fontSize: "23px",
                  fontWeight: 700,
                  color: "#475569",
                  lineHeight: 1.35,
                }}
              >
                Quản lý hóa đơn định kỳ, chia tiền nhóm và bảo vệ ví mỗi tháng.
              </div>
            </div>
          </div>

          {/* Đường kẻ phân cách nhẹ */}
          <div
            style={{
              width: "100%",
              height: "2px",
              background: "#E2E8F0",
              display: "flex",
            }}
          />

          {/* 3 thẻ pill nổi bật kiểu Duolingo/MoMo */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "20px",
            }}
          >
            <div
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "12px",
                background: "#ECFDF5",
                border: "3px solid #10B981",
                borderBottom: "8px solid #059669",
                borderRadius: "24px",
                padding: "18px 24px",
                fontSize: "26px",
                fontWeight: 900,
                color: "#047857",
              }}
            >
              <div
                style={{
                  width: "16px",
                  height: "16px",
                  borderRadius: "999px",
                  background: "#10B981",
                  display: "flex",
                }}
              />
              <span>Radar đếm ngược</span>
            </div>

            <div
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "12px",
                background: "#FFFBEB",
                border: "3px solid #F59E0B",
                borderBottom: "8px solid #D97706",
                borderRadius: "24px",
                padding: "18px 24px",
                fontSize: "26px",
                fontWeight: 900,
                color: "#B45309",
              }}
            >
              <div
                style={{
                  width: "16px",
                  height: "16px",
                  borderRadius: "999px",
                  background: "#F59E0B",
                  display: "flex",
                }}
              />
              <span>Chặn gói Trial</span>
            </div>

            <div
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "12px",
                background: "#FDF2F8",
                border: "3px solid #EC4899",
                borderBottom: "8px solid #DB2777",
                borderRadius: "24px",
                padding: "18px 24px",
                fontSize: "26px",
                fontWeight: 900,
                color: "#BE185D",
              }}
            >
              <div
                style={{
                  width: "16px",
                  height: "16px",
                  borderRadius: "999px",
                  background: "#EC4899",
                  display: "flex",
                }}
              />
              <span>Chia bill VietQR</span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...OG_IMAGE_SIZE,
      ...(fonts.length > 0 ? { fonts } : {}),
    }
  );
}
