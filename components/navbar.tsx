"use client";

import Link from "next/link";
import Image from "next/image";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/ThemeProvider";
import logo from "@/public/symbol.png";

export default function Navbar() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <header className="sticky top-0 z-40 w-full bg-gradient-to-r from-blue-800 to-blue-600 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 shadow-md dark:border-b dark:border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Logo + Title */}
          <Link href="/" className="flex items-center gap-3 min-w-0 group">
            <div className="relative w-11 h-11 shrink-0 rounded-full bg-white/15 dark:bg-sky-950/60 p-1 ring-1 ring-white/25 dark:ring-sky-800/60 transition-transform group-hover:scale-105">
              <Image
                src={logo}
                alt="Logo"
                fill
                className="object-contain p-0.5"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <h1 className="text-white font-bold text-base sm:text-xl tracking-tight leading-snug truncate">
                ระบบเฝ้าระวังการเจ็บป่วย
              </h1>
              <p className="text-blue-100 dark:text-slate-400 text-xs sm:text-sm truncate">
                ที่อาจเกี่ยวข้องกับการสัมผัสสารหนู เขตสุขภาพที่ 1
              </p>
            </div>
          </Link>

          {/* Right Actions: Theme Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              aria-label={isDark ? "สลับเป็นโหมดสว่าง" : "สลับเป็นโหมดมืด"}
              className="rounded-full gap-2 px-3 bg-white/15 hover:bg-white/25 text-white border-white/25 hover:text-white dark:bg-slate-800/80 dark:hover:bg-slate-700 dark:border-slate-700 transition-colors"
            >
              {isDark ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  <span className="hidden sm:inline text-xs font-medium">
                    โหมดสว่าง
                  </span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-blue-100" />
                  <span className="hidden sm:inline text-xs font-medium">
                    โหมดมืด
                  </span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
