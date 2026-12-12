import type { Metadata } from "next";
import "./globals.css";
import SiteFooter from "./site-footer";
import SiteHeader from "./site-header";

export const metadata: Metadata = {
  title: "공정한 퀴즈 대회",
  description: "출제자가 대회를 열고 응시자가 제한 시간 안에 푸는 퀴즈 대회",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <SiteHeader />
        <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
