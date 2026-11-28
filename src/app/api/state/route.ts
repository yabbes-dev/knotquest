import { atRequest, eveningState, json } from "@/lib/server/http";

export async function GET() {
  await atRequest();
  return json(await eveningState());
}
