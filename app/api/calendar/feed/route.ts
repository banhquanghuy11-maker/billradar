import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  enrichRecurringItems,
  fetchAccessibleRecurringItems,
} from "@/lib/groups/server";
import { DEFAULT_REMINDER_HOUR } from "@/src/lib/billing-date";
import { verifyCalendarFeedToken } from "@/src/lib/calendar-token";
import { buildCalendarFeedIcs } from "@/src/lib/ics";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token");

    const verified = verifyCalendarFeedToken(token);
    if (!verified.valid) {
      return new NextResponse("Invalid or expired calendar token.", {
        status: 401,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-cache, no-store, must-revalidate",
        },
      });
    }

    const parsedUid = uuidSchema.safeParse(verified.userId);
    if (!parsedUid.success) {
      return new NextResponse("Invalid calendar token subject.", {
        status: 400,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-cache, no-store, must-revalidate",
        },
      });
    }

    const userId = parsedUid.data;
    const admin = createAdminClient();

    const [profileRes, rows] = await Promise.all([
      admin
        .from("profiles")
        .select("reminder_hour")
        .eq("id", userId)
        .maybeSingle(),
      fetchAccessibleRecurringItems(admin, userId, { status: "active" }),
    ]);

    const rawHour = profileRes.data?.reminder_hour;
    const reminderHour =
      typeof rawHour === "number" &&
      Number.isInteger(rawHour) &&
      rawHour >= 0 &&
      rawHour <= 23
        ? rawHour
        : DEFAULT_REMINDER_HOUR;

    const enriched = await enrichRecurringItems(admin, rows, userId);

    const icsContent = buildCalendarFeedIcs(
      enriched.map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        item_type: item.item_type,
        amount: item.amount,
        split_count: item.split_count,
        billing_cycle: item.billing_cycle,
        custom_interval_days: item.custom_interval_days,
        next_due_date: item.next_due_date,
        remind_before_days: item.remind_before_days,
        payment_source: item.payment_source,
        notes: item.notes,
        status: item.status,
        group_name: item.group_name,
      })),
      { reminderHour }
    );

    return new NextResponse(icsContent, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="tingvi-lich.ics"',
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  } catch (err) {
    console.error("[GET /api/calendar/feed] Error:", err);
    return new NextResponse("Failed to generate calendar feed.", {
      status: 500,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  }
}
