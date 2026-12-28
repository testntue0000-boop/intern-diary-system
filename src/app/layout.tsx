import type { Metadata } from "next";
import {
  Instrument_Serif,
  Noto_Sans_TC,
  Noto_Serif_TC,
} from "next/font/google";
import "./globals.css";

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

const notoSansTC = Noto_Sans_TC({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans-tc",
  display: "swap",
});

const notoSerifTC = Noto_Serif_TC({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-serif-tc",
  display: "swap",
});

export const metadata: Metadata = {
  title: "工作日誌產生系統｜國立臺北教育大學 資訊科學系",
  description:
    "協助工讀生與計畫兼任人員依台灣國定假日與每週課表，一鍵產出國立臺北教育大學標準工作日誌 Excel (.xlsx) 與可列印 A4 表單。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-Hant"
      className={`${instrumentSerif.variable} ${notoSansTC.variable} ${notoSerifTC.variable}`}
    >
      <body className="antialiased bg-black text-white selection:bg-white selection:text-black">
        {children}
      </body>
    </html>
  );
}
