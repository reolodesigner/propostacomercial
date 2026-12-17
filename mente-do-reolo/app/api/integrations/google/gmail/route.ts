import { NextRequest, NextResponse } from "next/server";
import { authenticatedUser, bearerToken, decryptGoogleTokens, freshGoogleAccessToken, StoredGoogleTokens } from "@/lib/google-integration";

type GmailList = { messages?: Array<{ id: string; threadId: string }>; resultSizeEstimate?: number };
type GmailMessage = {
  id: string;
  threadId: string;
  snippet?: string;
  internalDate?: string;
  labelIds?: string[];
  payload?: { headers?: Array<{ name: string; value: string }> };
};

export async function GET(request: NextRequest) {
  const { user, client } = await authenticatedUser(bearerToken(request));
  if (!user || !client) return NextResponse.json({ error: "Entre novamente na sua central." }, { status: 401 });
  const { data: row, error } = await client.from("google_connections")
    .select("encrypted_tokens").eq("user_id", user.id).maybeSingle();
  if (error || !row) return NextResponse.json({ error: "Conecte primeiro sua conta Google." }, { status: 409 });

  const query = (request.nextUrl.searchParams.get("query") ||
    "in:inbox newer_than:1d {is:unread is:important} -category:promotions -category:social -category:forums -in:spam -in:trash").slice(0, 300);
  try {
    const stored = decryptGoogleTokens<StoredGoogleTokens>(row.encrypted_tokens);
    const tokens = await freshGoogleAccessToken(client, user.id, stored);
    const listUrl = new URL("https://gmail.googleapis.com/gmail/v1/users/me/messages");
    listUrl.searchParams.set("maxResults", "10");
    listUrl.searchParams.set("q", query);
    const listResponse = await fetch(listUrl, {
      headers: { Authorization: "Bearer " + tokens.access_token },
      cache: "no-store",
    });
    const listData = await listResponse.json() as GmailList & { error?: { message?: string } };
    if (!listResponse.ok) {
      return NextResponse.json({ error: "O Google não deixou consultar o Gmail. Confira a autorização da conta." }, { status: 400 });
    }
    const items = await Promise.all((listData.messages || []).slice(0, 10).map(async (item) => {
      const url = "https://gmail.googleapis.com/gmail/v1/users/me/messages/" + encodeURIComponent(item.id) +
        "?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date";
      const response = await fetch(url, {
        headers: { Authorization: "Bearer " + tokens.access_token },
        cache: "no-store",
      });
      const message = await response.json() as GmailMessage;
      if (!response.ok) return null;
      const headers = message.payload?.headers || [];
      const getHeader = (name: string) => headers.find((header) => header.name.toLowerCase() === name.toLowerCase())?.value || "";
      return {
        id: message.id,
        threadId: message.threadId,
        from: getHeader("From"),
        subject: getHeader("Subject") || "(sem assunto)",
        date: getHeader("Date") || (message.internalDate ? new Date(Number(message.internalDate)).toISOString() : ""),
        snippet: message.snippet || "",
        unread: (message.labelIds || []).includes("UNREAD"),
        important: (message.labelIds || []).includes("IMPORTANT"),
        url: "https://mail.google.com/mail/u/0/#all/" + encodeURIComponent(message.threadId),
      };
    }));
    return NextResponse.json({ query, count: items.filter(Boolean).length, totalEstimate: listData.resultSizeEstimate ?? items.filter(Boolean).length, messages: items.filter(Boolean) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não consegui consultar o Gmail.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
