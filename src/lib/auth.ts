import { cookies } from "next/headers";

import { createSession, deleteSession, getUserBySessionId } from "@/lib/storage";

const SESSION_COOKIE = "mdb_session";
const SESSION_AGE = 60 * 60 * 24 * 14;

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE)?.value;

  if (!sessionId) {
    return null;
  }

  return getUserBySessionId(sessionId);
}

export async function startUserSession(userId: string) {
  const cookieStore = await cookies();
  const session = await createSession(userId);

  cookieStore.set(SESSION_COOKIE, session.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_AGE,
  });

  return session;
}

export async function clearUserSession() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE)?.value;

  if (sessionId) {
    await deleteSession(sessionId);
  }

  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(0),
  });
}
