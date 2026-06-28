import { redirect } from "next/navigation";

import { AuthCard } from "@/components/auth-card";
import { getCurrentUser } from "@/lib/auth";

interface SignupPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const user = await getCurrentUser();

  if (user) {
    redirect("/");
  }

  const query = searchParams ? await searchParams : {};
  const prompt = typeof query.prompt === "string" ? query.prompt : undefined;

  return (
    <main className="relative h-[100dvh] overflow-hidden flex items-center justify-center px-4">
      <div className="orb orb-a left-[-5rem] top-10 h-40 w-40 opacity-60" />
      <div className="orb orb-b bottom-0 right-[-2rem] h-44 w-44 opacity-55" />
      <AuthCard mode="signup" initialPrompt={prompt} />
    </main>
  );
}
