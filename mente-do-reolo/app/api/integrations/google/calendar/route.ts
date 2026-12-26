import { NextRequest, NextResponse } from "next/server";
import { authenticatedUser, bearerToken, decryptGoogleTokens, freshGoogleAccessToken, StoredGoogleTokens } from "@/lib/google-integration";

type GoogleCalendarEvent = {
  id?: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
};
type CalendarList = { items?: GoogleCalendarEvent[]; nextPageToken?: string; error?: { message?: string } };

function normalizeDate(value?: { dateTime?: string; date?: string }) {
  if (!value) return null;
  if (value.dateTime) {
    const date = new Date(value.dateTime);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  if (value.date) {
    const date = new Date(value.date + "T00:00:00-03:00");
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  return null;
}

export async function GET(request: NextRequest) {
  const { user, client } = await authenticatedUser(bearerToken(request));
  if (!user || !client) return NextResponse.json({ error: "Entre novamente na sua central." }, { status: 401 });
  const { data: row, error } = await client.from("google_connections")
    .select("encrypted_tokens").eq("user_id", user.id).maybeSingle();
  if (error || !row) return NextResponse.json({ error: "Conecte primeiro sua conta Google." }, { status: 409 });

  try {
    const stored = decryptGoogleTokens<StoredGoogleTokens>(row.encrypted_tokens);
    const tokens = await freshGoogleAccessToken(client, user.id, stored);
    const timeMin = new Date().toISOString();
    const timeMax = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const url = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
    url.searchParams.set("timeMin", timeMin);
    url.searchParams.set("timeMax", timeMax);
    url.searchParams.set("singleEvents", "true");
    url.searchParams.set("orderBy", "startTime");
    url.searchParams.set("maxResults", "50");
    url.searchParams.set("fields", "items(id,status,summary,location,htmlLink,start(date,dateTime),end(date,dateTime))");
    const response = await fetch(url, {
      headers: { Authorization: "Bearer " + tokens.access_token },
      cache: "no-store",
    });
    const result = await response.json() as CalendarList & { error?: { message?: string } };
    if (!response.ok) {
      return NextResponse.json({ error: result.error?.message || "O Google não deixou consultar a Agenda." }, { status: 400 });
    }
    const events = (result.items || [])
      .filter((event) => event.id && event.status !== "cancelled")
      .map((event) => {
        const startsAt = normalizeDate(event.start);
        if (!startsAt) return null;
        return {
          id: event.id as string,
          title: (event.summary || "(evento sem título)").slice(0, 240),
          starts_at: startsAt,
          ends_at: normalizeDate(event.end),
          location: event.location || "",
          url: event.htmlLink || "",
        };
      })
      .filter((event): event is NonNullable<typeof event> => Boolean(event));
    return NextResponse.json({ events, count: events.length, through: timeMax });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não consegui consultar a Agenda.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: NextRequest) {
  const { user, client } = await authenticatedUser(bearerToken(request));
  if (!user || !client) return NextResponse.json({ error: "Entre novamente na sua central." }, { status: 401 });
  const { data: row, error } = await client.from("google_connections")
    .select("encrypted_tokens").eq("user_id", user.id).maybeSingle();
  if (error || !row) return NextResponse.json({ error: "Conecte primeiro sua conta Google." }, { status: 409 });

  try {
    const stored = decryptGoogleTokens<StoredGoogleTokens>(row.encrypted_tokens);
    const tokens = await freshGoogleAccessToken(client, user.id, stored);
    const timeMin = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const timeMax = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
    const url = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
    url.searchParams.set("timeMin", timeMin);
    url.searchParams.set("timeMax", timeMax);
    url.searchParams.set("singleEvents", "true");
    url.searchParams.set("orderBy", "startTime");
    url.searchParams.set("maxResults", "250");
    url.searchParams.set("fields", "nextPageToken,items(id,status,summary,description,location,htmlLink,start(date,dateTime),end(date,dateTime))");
    const allItems: GoogleCalendarEvent[] = [];
    let pageToken: string | undefined;
    do {
      if (pageToken) url.searchParams.set("pageToken", pageToken);
      else url.searchParams.delete("pageToken");
      const response = await fetch(url, {
        headers: { Authorization: "Bearer " + tokens.access_token },
        cache: "no-store",
      });
      const result = await response.json() as CalendarList;
      if (!response.ok) {
        return NextResponse.json({ error: result.error?.message || "O Google não deixou consultar a Agenda. Confira a autorização da conta." }, { status: 400 });
      }
      allItems.push(...(result.items || []));
      pageToken = result.nextPageToken;
    } while (pageToken);

    const events = allItems
      .filter((event) => event.id && event.status !== "cancelled")
      .map((event) => {
        const startsAt = normalizeDate(event.start);
        if (!startsAt) return null;
        const noteParts = ["Sincronizado do Google Agenda."];
        if (event.location) noteParts.push("Local: " + event.location);
        if (event.description) noteParts.push(event.description.slice(0, 4500));
        if (event.htmlLink) noteParts.push("Link: " + event.htmlLink);
        return {
          user_id: user.id,
          google_event_id: event.id,
          title: (event.summary || "(evento sem título)").slice(0, 240),
          category: "Google Agenda",
          starts_at: startsAt,
          ends_at: normalizeDate(event.end),
          notes: noteParts.join("\n\n").slice(0, 5000),
        };
      })
      .filter((event): event is NonNullable<typeof event> => Boolean(event));

    if (events.length) {
      const { error: upsertError } = await client.from("events").upsert(events, { onConflict: "user_id,google_event_id" });
      if (upsertError) return NextResponse.json({ error: "Não consegui salvar os compromissos sincronizados." }, { status: 500 });
    }

    // Reconcile only future Google-synced rows. Local events and past history are preserved.
    const syncNow = new Date().toISOString();
    const { data: mirroredRows, error: mirroredReadError } = await client.from("events")
      .select("id,google_event_id")
      .eq("user_id", user.id)
      .not("google_event_id", "is", null)
      .gte("starts_at", syncNow)
      .lte("starts_at", timeMax);
    if (mirroredReadError) {
      return NextResponse.json({ error: "Não consegui conferir as cópias da agenda sincronizada." }, { status: 500 });
    }
    const liveGoogleIds = new Set(events.map((event) => event.google_event_id));
    const staleIds = (mirroredRows || [])
      .filter((row) => row.google_event_id && !liveGoogleIds.has(row.google_event_id))
      .map((row) => row.id);
    if (staleIds.length) {
      const { error: deleteError } = await client.from("events").delete()
        .eq("user_id", user.id)
        .in("id", staleIds);
      if (deleteError) {
        return NextResponse.json({ error: "Não consegui remover cópias antigas de eventos excluídos do Google." }, { status: 500 });
      }
    }

    await client.from("google_connections").update({
      last_calendar_sync_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("user_id", user.id);

    return NextResponse.json({
      success: true,
      synced: events.length,
      from: timeMin,
      through: timeMax,
      removedStale: staleIds.length,
      message: events.length + " compromissos sincronizados; " + staleIds.length + " cópias antigas de eventos removidas.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não consegui sincronizar a Agenda.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
