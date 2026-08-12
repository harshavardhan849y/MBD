import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { findUserByAuthUserId, findUserByEmail, createUser, updateUserProfile } from "@/lib/storage";

export const getCurrentUser = cache(async () => {
  try {
    const supabase = await createClient();
    
    const { data: { user: authUser }, error } = await supabase.auth.getUser();

    // 1. Handle explicit Supabase API errors
    if (error) {
      // Silently return null for expected guest states (no session)
      if (
        error.status === 401 || 
        error.name === 'AuthSessionMissingError' || 
        error.message.includes('session_not_found')
      ) {
        return null;
      }
      
      console.error("[Supabase Auth Error]:", error.message);
      return null;
    }

    if (!authUser) {
      return null;
    }

    let dbUser = await findUserByAuthUserId(authUser.id);
    
    if (!dbUser) {
      dbUser = await findUserByEmail(authUser.email ?? "");
      
      if (dbUser) {
        // Defensively pass both camelCase and snake_case to satisfy the storage abstraction
        dbUser = await updateUserProfile(dbUser.id, { 
          authUserId: authUser.id,
          auth_user_id: authUser.id
        });
      } else {
        dbUser = await createUser({
          id: crypto.randomUUID(), // Explicitly provide ID since SQL schema lacks auto-generation
          email: authUser.email ?? "",
          name: authUser.user_metadata?.name || authUser.email?.split("@")[0] || "MDB User",
          authUserId: authUser.id,
          auth_user_id: authUser.id,
          provider: "email",
        });
      }
    }
    
    return dbUser || null;
  } catch (error: unknown) {
    // 2. CRITICAL: Allow Next.js internal errors (redirect, notFound) to bubble up
    if (error && typeof error === 'object' && 'digest' in error) {
      throw error;
    }

    // 3. Safely extract error messages instead of JSON.stringify() which yields "{}"
    const errorMessage = error instanceof Error 
      ? error.message 
      : typeof error === 'string' 
        ? error 
        : 'Unknown session error';

    console.error("[Session Check Exception]:", errorMessage);
    return null;
  }
});

export async function clearUserSession() {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();
    
    if (error) {
      console.error("[Supabase SignOut Error]:", error.message);
    }
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("[Session Clear Exception]:", errorMessage);
  }
}