import { LandingPage } from "@/components/landing-page";
import { Workspace } from "@/components/workspace";
import { getCurrentUser } from "@/lib/session";
import { isAiConfigured } from "@/lib/ai";
import { getChatsForUser } from "@/lib/storage";

interface HomePageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const user = await getCurrentUser();
  const query = searchParams ? await searchParams : {};
  const requestedPrompt = typeof query.prompt === "string" ? query.prompt : undefined;

  if (!user) {
    return <LandingPage />;
  }

  const requestedChatId = typeof query.chat === "string" ? query.chat : undefined;
  const chats = await getChatsForUser(user.id);

  return (
    <Workspace
      user={user}
      initialChats={chats}
      initialSelectedChatId={requestedChatId}
      initialPrompt={requestedPrompt}
      aiConfigured={isAiConfigured()}
    />
  );
}