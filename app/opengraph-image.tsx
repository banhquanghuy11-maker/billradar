import { createTingViOgImage } from "@/lib/og/tingvi-og-image";

export const runtime = "nodejs";
export const alt = "TingVí — Nhắc kịp hạn, ví luôn an toàn";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function OpenGraphImage() {
  return await createTingViOgImage();
}
