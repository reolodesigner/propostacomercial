import type { Metadata } from "next";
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
      <body>{children}</body>
    </html>
  );
}
