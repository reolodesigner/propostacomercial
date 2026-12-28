import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import "./integrations.css";
import "./theme.css";

export const metadata: Metadata = {
  title: "Mente do Reolo",
  description: "Central pessoal do Reolo com captura rápida, tarefas, agenda, finanças e ideias.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <Script id="theme-bootstrap" strategy="beforeInteractive">{`(function () { try { var saved = window.localStorage.getItem("mente-do-reolo-theme"); document.documentElement.dataset.theme = saved === "light" ? "light" : "dark"; } catch (error) { document.documentElement.dataset.theme = "dark"; } })();`}</Script>
        {children}
      </body>
    </html>
  );
}
