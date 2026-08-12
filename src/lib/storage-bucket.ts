import { createServerSupabaseClient } from "@/lib/supabase-admin";
import type { Attachment } from "@/lib/types";
import { nanoid } from "nanoid";

const BUCKET_NAME = "mdb_attachments";

/**
 * Uploads a file attachment binary to Supabase Storage bucket `mdb_attachments`
 * and returns the public URL or fallback dataUrl.
 */
export async function uploadAttachmentToStorage(
  userId: string,
  fileBuffer: Buffer,
  fileName: string,
  contentType: string
): Promise<Attachment> {
  const fileId = nanoid(12);
  const fileExtension = fileName.split(".").pop() || "bin";
  const storagePath = `${userId}/${fileId}.${fileExtension}`;
  const client = createServerSupabaseClient();

  try {
    const { error: uploadError } = await client.storage
      .from(BUCKET_NAME)
      .upload(storagePath, fileBuffer, {
        contentType,
        upsert: true,
      });

    if (uploadError) {
      console.warn("[Supabase Storage upload fallback]", uploadError.message);
      // Fallback: Return base64 dataUrl if bucket does not exist
      const base64 = fileBuffer.toString("base64");
      return {
        id: fileId,
        name: fileName,
        type: contentType.startsWith("image/") ? "image" : contentType.includes("pdf") ? "pdf" : "file",
        size: fileBuffer.length,
        dataUrl: `data:${contentType};base64,${base64}`,
      };
    }

    const { data: publicUrlData } = client.storage.from(BUCKET_NAME).getPublicUrl(storagePath);

    return {
      id: fileId,
      name: fileName,
      type: contentType.startsWith("image/") ? "image" : contentType.includes("pdf") ? "pdf" : "file",
      size: fileBuffer.length,
      url: publicUrlData.publicUrl,
    };
  } catch (err) {
    console.error("[Attachment Storage Error]", err);
    const base64 = fileBuffer.toString("base64");
    return {
      id: fileId,
      name: fileName,
      type: contentType.startsWith("image/") ? "image" : contentType.includes("pdf") ? "pdf" : "file",
      size: fileBuffer.length,
      dataUrl: `data:${contentType};base64,${base64}`,
    };
  }
}
