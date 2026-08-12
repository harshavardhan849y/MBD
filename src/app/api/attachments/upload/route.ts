import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { uploadAttachmentToStorage } from "@/lib/storage-bucket";

export const maxDuration = 30;

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB limit

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    const userId = user?.id || "guest";

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File size exceeds max limit of 10MB (${(file.size / 1024 / 1024).toFixed(1)}MB provided).` },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const attachment = await uploadAttachmentToStorage(
      userId,
      buffer,
      file.name,
      file.type || "application/octet-stream"
    );

    return NextResponse.json({ attachment, success: true });
  } catch (err: any) {
    console.error("[Upload API Error]", err);
    return NextResponse.json({ error: err.message || "Failed to upload file attachment." }, { status: 500 });
  }
}
