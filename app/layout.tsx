import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/navbar";
import { ThemeProvider } from "@/components/ThemeProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title:
    "ระบบบันทึกข้อมูลเฝ้าระวังการเจ็บป่วยที่อาจเกี่ยวข้องกับการสัมผัสสารหนู เขตสุขภาพที่ 1",
  keywords: [
    "ระบบบันทึกข้อมูล",
    "เฝ้าระวังการเจ็บป่วย",
    "สารหนู",
    "เขตสุขภาพที่ 1",
    "สุขภาพ",
    "ข้อมูลสุขภาพ",
    "การบันทึกข้อมูล",
    "การเฝ้าระวัง",
    "การเจ็บป่วย",
    "ระบบสุขภาพ",
    "การจัดการสุขภาพ",
    "การดูแลสุขภาพ",
    "การวิเคราะห์ข้อมูลสุขภาพ",
    "การวิจัยสุขภาพ",
    "การป้องกันโรค",
    "การส่งเสริมสุขภาพ",
    "การดูแลผู้ป่วย",
    "การจัดการข้อมูลสุขภาพ",
    "การพัฒนาระบบสุขภาพ",
    "การสนับสนุนสุขภาพ",
  ],
  authors: [
    {
      name: "ทีมพัฒนาระบบ",
    },
  ],
  description:
    "ระบบบันทึกข้อมูลเฝ้าระวังการเจ็บป่วยที่อาจเกี่ยวข้องกับการสัมผัสสารหนู เขตสุขภาพที่ 1",
};

const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('maekok-theme');
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (stored === 'dark' || (!stored && prefersDark)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen flex flex-col bg-background text-foreground`}
      >
        <ThemeProvider>
          <Navbar />
          <div className="flex-1">{children}</div>
          <footer className="bg-card/60 border-t border-border/70 py-4 px-4 text-center text-xs text-muted-foreground">
            <span>@Editby copycoconut</span>
          </footer>
        </ThemeProvider>
      </body>
    </html>
  );
}
