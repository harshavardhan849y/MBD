import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/session";
import { updateUserProfile } from "@/lib/storage";

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }

    const body = (await request.json()) as {
      aiName?: string;
      name?: string;
      dob?: string;
      location?: string;
      occupation?: string;
      bio?: string;
      memory?: string[];
      memoryEnabled?: boolean;
      customApiKey?: string;
      geminiApiKey?: string;
      openaiApiKey?: string;
      customModels?: any[];
    };
    const updatedUser = await updateUserProfile(user.id, {
      aiName: body.aiName,
      name: body.name,
      dob: body.dob,
      location: body.location,
      occupation: body.occupation,
      bio: body.bio,
      memory: body.memory,
      memoryEnabled: body.memoryEnabled,
      customApiKey: body.customApiKey,
      geminiApiKey: body.geminiApiKey,
      openaiApiKey: body.openaiApiKey,
      customModels: body.customModels,
    });

    if (!updatedUser) {
      return NextResponse.json({ error: "MDB could not update your profile." }, { status: 404 });
    }

    return NextResponse.json({ user: updatedUser });
  } catch (error) {
    console.error("[MDB profile]", error);
    return NextResponse.json({ error: "MDB could not save your profile right now." }, { status: 500 });
  }
}
