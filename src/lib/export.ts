import type { Chat } from "@/lib/types";

/**
 * Trigger client-side file download for a blob or string content.
 */
function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Export chat as formatted Markdown (.md)
 */
export function exportChatAsMarkdown(chat: Chat) {
  const dateStr = new Date(chat.createdAt).toLocaleDateString("en-US", {
    dateStyle: "full",
  });

  let md = `# ${chat.title}\n`;
  md += `**Date**: ${dateStr}  \n`;
  md += `**Mode**: ${chat.mode} | **Category**: ${chat.category}  \n\n`;
  md += `---\n\n`;

  for (const msg of chat.messages) {
    const roleLabel = msg.role === "user" ? "👤 **User**" : "🤖 **MBD AI**";
    md += `### ${roleLabel}\n`;
    if (msg.model) {
      md += `*Model: ${msg.model}*\n\n`;
    }

    if (msg.attachments && msg.attachments.length > 0) {
      md += `**Attachments**:\n`;
      for (const att of msg.attachments) {
        md += `- [${att.name}](${att.url || att.dataUrl || "#"})\n`;
      }
      md += `\n`;
    }

    md += `${msg.content}\n\n`;

    if (msg.sources && msg.sources.length > 0) {
      md += `**Sources**:\n`;
      for (const src of msg.sources) {
        md += `- [${src.title}](${src.url}) (${src.domain})\n`;
      }
      md += `\n`;
    }

    md += `---\n\n`;
  }

  const safeTitle = chat.title.replace(/[^a-z0-9]/gi, "_").toLowerCase();
  downloadFile(md, `${safeTitle}_export.md`, "text/markdown;charset=utf-8");
}

/**
 * Export chat as structured JSON (.json)
 */
export function exportChatAsJson(chat: Chat) {
  const jsonStr = JSON.stringify(chat, null, 2);
  const safeTitle = chat.title.replace(/[^a-z0-9]/gi, "_").toLowerCase();
  downloadFile(jsonStr, `${safeTitle}_export.json`, "application/json;charset=utf-8");
}
