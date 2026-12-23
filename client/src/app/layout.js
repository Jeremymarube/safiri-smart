import Script from "next/script";
import { ThemeProvider } from "../context/ThemeContext";
import "leaflet/dist/leaflet.css";
import "./globals.css";

const themeBootstrap = `(() => {
  let savedTheme = null;
  try {
    savedTheme = window.localStorage.getItem("safiri-smart-theme");
  } catch (error) {
    console.error("Could not read the SafiriSmart theme preference.", error);
  }
  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
  const theme = savedTheme === "light" || savedTheme === "dark"
    ? savedTheme
    : systemTheme;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
})();`;

export const metadata = {
  title: {
    default: "SafiriSmart — Move through Nairobi with confidence",
    template: "%s | SafiriSmart",
  },
  description:
    "Plan Nairobi public transport journeys using reviewed routes and source-verified fare information with SafiriSmart.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>{children}</ThemeProvider>
        <Script
          id="safiri-smart-theme-bootstrap"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: themeBootstrap }}
        />
      </body>
    </html>
  );
}
