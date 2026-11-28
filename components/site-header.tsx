import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DEFAULT_LANG } from "@/lib/constants";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <Image src="/logo.png" alt="" width={32} height={32} className="size-8 rounded-lg object-cover" />
          Digital Menu
        </Link>
        <nav className="hidden items-center gap-1 text-sm sm:flex">
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/${DEFAULT_LANG}/scan`}>Scan</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/${DEFAULT_LANG}/about`}>About</Link>
          </Button>
        </nav>
        <Button variant="outline" size="sm" className="ml-auto" asChild>
          <Link href={`/${DEFAULT_LANG}/signin`}>Staff sign in</Link>
        </Button>
      </div>
    </header>
  );
}
