import { prisma } from "./db";

// Fire-and-forget append-only analytics event. Never let analytics break the app.
export function track(type: string, payload: object, userId?: string | null) {
  prisma.event
    .create({ data: { type, payload: JSON.stringify(payload), userId: userId ?? null } })
    .catch(() => {});
}
