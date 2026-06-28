import * as local from "@/lib/storage-local";
import * as supabase from "@/lib/storage-supabase";
import { isServerSupabaseStorageEnabled } from "@/lib/supabase-admin";

import type {
  AuthMode,
  AuthProvider,
  Chat,
  ChatCategory,
  ChatMode,
  MessageFeedback,
  OtpRecord,
} from "@/lib/types";

const activeStorage = () => (isServerSupabaseStorageEnabled() ? supabase : local);

export async function findUserByEmail(email: string) {
  return activeStorage().findUserByEmail(email);
}

export async function findUserByAuthUserId(authUserId: string) {
  return activeStorage().findUserByAuthUserId(authUserId);
}

export async function findUserById(userId: string) {
  return activeStorage().findUserById(userId);
}

export async function createUser(input: {
  email: string;
  name: string;
  provider?: AuthProvider;
  aiName?: string;
  authUserId?: string | null;
}) {
  return activeStorage().createUser(input);
}

export async function createGuestUser() {
  return activeStorage().createGuestUser();
}

export async function updateUserProfile(
  userId: string,
  input: {
    name?: string;
    aiName?: string;
    memory?: string[];
    email?: string;
    provider?: AuthProvider;
    authUserId?: string | null;
  },
) {
  return activeStorage().updateUserProfile(userId, input);
}

export async function updateUserMemoryFromMessage(userId: string, message: string) {
  return activeStorage().updateUserMemoryFromMessage(userId, message);
}

export async function storeOtpRequest(input: { email: string; purpose: AuthMode; name?: string }) {
  return activeStorage().storeOtpRequest(input as { email: string; purpose: OtpRecord["purpose"]; name?: string });
}

export async function getOtpRequestThrottle(emailInput: string) {
  return activeStorage().getOtpRequestThrottle(emailInput);
}

export async function registerOtpRequestAttempt(emailInput: string) {
  return activeStorage().registerOtpRequestAttempt(emailInput);
}

export async function consumeOtp(input: { email: string; code: string; purpose: AuthMode }) {
  return activeStorage().consumeOtp(input as { email: string; code: string; purpose: OtpRecord["purpose"] });
}

export async function getOtpVerificationThrottle(emailInput: string) {
  return activeStorage().getOtpVerificationThrottle(emailInput);
}

export async function registerOtpVerificationFailure(emailInput: string) {
  return activeStorage().registerOtpVerificationFailure(emailInput);
}

export async function clearOtpVerificationFailures(emailInput: string) {
  return activeStorage().clearOtpVerificationFailures(emailInput);
}

export async function createSession(userId: string) {
  return activeStorage().createSession(userId);
}

export async function deleteSession(sessionId: string) {
  return activeStorage().deleteSession(sessionId);
}

export async function getUserBySessionId(sessionId: string) {
  return activeStorage().getUserBySessionId(sessionId);
}

export async function getChatsForUser(userId: string) {
  return activeStorage().getChatsForUser(userId);
}

export async function getChatForUser(chatId: string, userId: string) {
  return activeStorage().getChatForUser(chatId, userId);
}

export async function upsertChat(input: {
  chatId?: string | null;
  userId: string;
  title?: string;
  category?: ChatCategory;
  mode: ChatMode;
  detectedMood?: Chat["detectedMood"];
  messages: Chat["messages"];
}) {
  return activeStorage().upsertChat(input);
}

export async function deleteChatForUser(chatId: string, userId: string) {
  return activeStorage().deleteChatForUser(chatId, userId);
}

export async function updateChatPreferences(input: {
  chatId: string;
  userId: string;
  mode?: ChatMode;
  category?: ChatCategory;
  title?: string;
}) {
  return activeStorage().updateChatPreferences(input);
}

export async function shareChatForUser(chatId: string, userId: string, ownerName: string) {
  return activeStorage().shareChatForUser(chatId, userId, ownerName);
}

export async function getSharedChat(shareId: string) {
  return activeStorage().getSharedChat(shareId);
}

export async function setMessageFeedback(input: {
  chatId: string;
  userId: string;
  messageId: string;
  feedback: MessageFeedback | null;
}) {
  return activeStorage().setMessageFeedback(input);
}
