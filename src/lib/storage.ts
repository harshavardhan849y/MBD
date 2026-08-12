import * as supabase from "@/lib/storage-supabase";

import type {
  AuthProvider,
  Chat,
  ChatCategory,
  ChatMode,
  MessageFeedback,
  ModelOption,
} from "@/lib/types";

// Hardcoded to Supabase. Local JSON fallback is fully deprecated.
export const findUserByEmail = supabase.findUserByEmail;
export const findUserByAuthUserId = supabase.findUserByAuthUserId;
export const findUserById = supabase.findUserById;

export const createUser = (input: {
  id?: string; // Required for strict SQL schema compliance
  email: string;
  name: string;
  provider?: AuthProvider;
  aiName?: string;
  authUserId?: string | null;
  auth_user_id?: string | null; // Casing defense
}) => supabase.createUser(input);

export const createGuestUser = supabase.createGuestUser;

export const updateUserProfile = (
  userId: string,
  input: {
    name?: string;
    aiName?: string;
    dob?: string;
    location?: string;
    occupation?: string;
    bio?: string;
    memory?: string[];
    memoryEnabled?: boolean;
    customApiKey?: string;
    geminiApiKey?: string;
    openaiApiKey?: string;
    customModels?: ModelOption[];
    email?: string;
    provider?: AuthProvider;
    authUserId?: string | null;
    auth_user_id?: string | null;
  },
) => supabase.updateUserProfile(userId, input);

export const updateUserMemoryFromMessage = supabase.updateUserMemoryFromMessage;

export const createSession = supabase.createSession;
export const deleteSession = supabase.deleteSession;
export const getUserBySessionId = supabase.getUserBySessionId;

export const getChatsForUser = supabase.getChatsForUser;
export const getChatForUser = supabase.getChatForUser;

export const upsertChat = (input: {
  chatId?: string | null;
  userId: string;
  title?: string;
  category?: ChatCategory;
  mode: ChatMode;
  detectedMood?: Chat["detectedMood"];
  isPinned?: boolean;
  folderId?: string | null;
  messages: Chat["messages"];
}) => supabase.upsertChat(input);

export const deleteChatForUser = supabase.deleteChatForUser;

export const updateChatPreferences = (input: {
  chatId: string;
  userId: string;
  mode?: ChatMode;
  category?: ChatCategory;
  title?: string;
}) => supabase.updateChatPreferences(input);

export const shareChatForUser = supabase.shareChatForUser;
export const getSharedChat = supabase.getSharedChat;

export const setMessageFeedback = (input: {
  chatId: string;
  userId: string;
  messageId: string;
  feedback: MessageFeedback | null;
}) => supabase.setMessageFeedback(input);

export const getUserFolders = supabase.getUserFolders;
export const createFolder = supabase.createFolder;
export const deleteFolder = supabase.deleteFolder;
