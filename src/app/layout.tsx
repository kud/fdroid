import type { Metadata } from "next";
import Link from "next/link";
import { loadRepoData } from "@/lib/repo";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Beans on Toast — F-Droid repository",
    template: "%s — Beans on Toast F-Droid",
  },
  description:
    "Direct F-Droid updates for Beans on Toast Android apps, signed by the author and built reproducibly from open-source releases.",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const repo = loadRepoData();

  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <div className="bar">
            <a className="brand" href="https://beansontoast.app/">
              <img
                className="brand-mark"
                src="/favicon.svg"
                alt=""
                width={30}
                height={30}
              />
              <span className="brand-name">{repo.name}</span>
            </a>
            <Link className="sticker" href="/">
              F-Droid repo
            </Link>
          </div>
        </header>

        <main>{children}</main>

        <footer className="site-footer">
          <div className="bar">
            <span>Updated {repo.updatedIso}</span>
            <nav className="footer-links" aria-label="Repository links">
              <Link href="/beta">Beta channel</Link>
              <a href="https://beansontoast.app/">beansontoast.app</a>
              <a href="https://github.com/kud/fdroid">Repository source</a>
              <a href="/repo/index-v2.json">index-v2.json</a>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
