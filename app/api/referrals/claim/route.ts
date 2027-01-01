import { POST as claimReferralPost } from "@/app/api/referral/claim/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return claimReferralPost(request);
}
