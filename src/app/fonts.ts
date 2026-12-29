import { IBM_Plex_Sans_Arabic, Readex_Pro } from "next/font/google";

// Both families were drawn for Latin and Arabic together, so the two languages share one voice.
export const readex = Readex_Pro({ subsets: ["latin", "arabic"], variable: "--font-readex", display: "swap" });
export const plex = IBM_Plex_Sans_Arabic({
  subsets: ["latin", "arabic"],
  weight: ["400", "500", "600"],
  variable: "--font-plex",
  display: "swap",
});
