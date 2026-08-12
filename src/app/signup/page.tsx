import { redirect } from "next/navigation";

import { AuthCard } from "@/components/auth-card";
import { LandingPage } from "@/components/landing-page";
import { getCurrentUser } from "@/lib/session";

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
    <div className="relative min-h-screen w-full overflow-hidden">
      {/* Full Visible Landing Page Background */}
      <div className="absolute inset-0 pointer-events-none select-none">
        <LandingPage />
      </div>

      {/* Glassmorphism Transparent Overlay & Spacious Modal Card */}
      <main className="relative z-10 flex h-[100dvh] items-center justify-center px-4 bg-black/25 backdrop-blur-[6px]">
        <AuthCard mode="signup" initialPrompt={prompt} />
      </main>
    </div>
  );
}
