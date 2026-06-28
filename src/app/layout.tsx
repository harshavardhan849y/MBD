import type { Metadata } from "next";

import "@/app/globals.css";
import { ThemeRoot } from "@/components/theme-root";

export const metadata: Metadata = {
  title: {
    default: "MDB",
    template: "%s | MDB",
  },
  description:
    "MDB is a supportive multilingual AI workspace with OTP sign-in, voice, saved history, and shareable conversations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var theme=localStorage.getItem('mdb-theme');if(theme){document.documentElement.dataset.theme=theme;}}catch(e){}",
          }}
        />
        <ThemeRoot>{children}</ThemeRoot>
      </body>
    </html>
  );
}
