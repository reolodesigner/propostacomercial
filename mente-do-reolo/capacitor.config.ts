import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "br.com.reolo.mente",
  appName: "Mente do Reolo",
  webDir: "out",
  server: {
    // Keep the current Next.js app and Supabase backend; the Android shell opens production.
    url: "https://mente-do-reolo-app.vercel.app",
    cleartext: false,
    allowNavigation: ["mente-do-reolo-app.vercel.app", "*.vercel.app"],
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: "#111111",
      showSpinner: false,
    },
  },
};

export default config;
