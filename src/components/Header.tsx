"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Compass, PlayCircle, Heart, Sparkles, User, ChevronDown, UserRound, Briefcase, Menu, X, Search } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { useSearchWizard } from "@/contexts/searchWizard";
import { BROKER_LOGIN_URL } from "@/lib/navigation";

const navLinks = [
  { href: "/properties", label: "Explore", icon: Compass },
  { href: "/reels", label: "Reels", icon: PlayCircle },
  { href: "/properties/favorites", label: "Saved", icon: Heart },
];

const ACCOUNT_LINKS = [
  { label: "Customer Login", href: "/customer", Icon: UserRound },
  { label: "Broker Login", href: BROKER_LOGIN_URL, Icon: Briefcase },
];

function isExternal(href: string) {
  return href.startsWith("http") || href.startsWith("//");
}

export default function Header() {
  const pathname = usePathname();
  const { openWizard } = useSearchWizard();
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAccountOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const isActive = (href: string) => {
    if (href === "/properties") return pathname === "/properties";
    if (href === "/properties/favorites") return pathname.startsWith("/properties/favorites");
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="site-header sticky top-0 z-40">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="ZCanopy home" className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zcanopy-primary)]">
          <Image src="/logo-96.png" alt="ZCanopy" width={36} height={36} className="site-logo h-9 w-9 object-contain" />
          <span className="font-display hidden text-xl tracking-tight text-[var(--zcanopy-card-brown)] sm:inline">
            ZCanopy
          </span>
        </Link>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--zcanopy-card-brown)] transition-colors hover:bg-[color-mix(in_srgb,var(--zcanopy-accent-gold)_10%,transparent)] lg:hidden"
          aria-label="Open menu"
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        {/* Desktop nav links */}
        <nav aria-label="Main" className="ml-auto hidden flex items-center gap-1 lg:flex">
          {navLinks.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                className={`relative flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zcanopy-primary)] ${
                  active
                    ? "bg-[color-mix(in_srgb,var(--zcanopy-accent-gold)_20%,transparent)] text-[var(--zcanopy-primary)]"
                    : "text-[var(--zcanopy-muted)] hover:text-[var(--zcanopy-card-brown)]"
                }`}>
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Search button - mobile only */}
        <button
          type="button"
          onClick={() => openWizard()}
          className="hidden flex items-center justify-center h-10 w-10 rounded-full text-[var(--zcanopy-card-brown)] transition-colors hover:bg-[color-mix(in_srgb,var(--zcanopy-accent-gold)_10%,transparent)] lg:hidden"
          aria-label="Search"
        >
          <Search size={20} />
        </button>

        {/* Guided search CTA - desktop only */}
        <button
          type="button"
          onClick={() => openWizard()}
          className="guided-search-cta hidden items-center gap-1.5 rounded-full bg-gradient-to-b from-[#bc8120] to-[var(--zcanopy-primary)] px-4 py-2 text-sm font-semibold text-white shadow-sm md:inline-flex">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span className="hidden lg:inline">Guided search</span>
          <span className="lg:hidden">Search</span>
        </button>

        {/* Account dropdown */}
        <div className="relative" ref={accountRef}>
          <button
            type="button"
            onClick={() => setAccountOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={accountOpen}
            aria-label="Sign in"
            title="Sign in"
            className="flex h-10 items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3 text-[var(--zcanopy-card-brown)] transition-colors duration-200 hover:border-[var(--zcanopy-primary)] hover:text-[var(--zcanopy-primary)]">
            <User size={18} />
            <ChevronDown
              size={14}
              className={`hidden transition-transform duration-200 sm:block ${accountOpen ? "rotate-180" : ""}`} />
          </button>

          {accountOpen && (
            <div
              role="menu"
              className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--zcanopy-surface)] py-1.5 shadow-[var(--shadow-lift)]">
              <p className="px-4 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-400">
                Sign in as
              </p>
              {ACCOUNT_LINKS.map(({ label, href, Icon }) => {
                const itemClass =
                  "flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium text-[var(--zcanopy-card-brown)] transition-colors hover:bg-[color-mix(in_srgb,var(--zcanopy-accent-gold)_12%,transparent)] hover:text-[var(--zcanopy-primary)]";
                const content = (
                  <>
                    <Icon size={16} style={{ color: "var(--zcanopy-primary)" }} />
                    {label}
                  </>
                );

                return isExternal(href) ? (
                  <a
                    key={label}
                    role="menuitem"
                    href={href}
                    className={itemClass}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setAccountOpen(false)}>
                    {content}
                  </a>
                ) : (
                  <Link
                    key={label}
                    role="menuitem"
                    href={href}
                    className={itemClass}
                    onClick={() => setAccountOpen(false)}>
                    {content}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <ThemeToggle />
      </div>

      {/* Mobile menu drawer */}
      {mobileMenuOpen && (
        <div
          ref={mobileMenuRef}
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Main menu">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true" />
          <div className="absolute right-0 top-0 bottom-0 w-72 bg-white shadow-[var(--shadow-lift)] animate-slide-in-right">
            <div className="flex h-full flex-col">
              {/* Header */}
              <div className="flex h-16 items-center justify-between px-4 border-b border-[var(--border)]">
                <span className="font-display text-xl text-[var(--zcanopy-card-brown)]">Menu</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--zcanopy-card-brown)] transition-colors hover:bg-[color-mix(in_srgb,var(--zcanopy-accent-gold)_10%,transparent)]"
                  aria-label="Close menu">
                  <X size={22} />
                </button>
              </div>

              {/* Nav links */}
              <nav className="flex-1 py-4 px-4 space-y-2 overflow-y-auto">
                {navLinks.map(({ href, label, icon: Icon }) => {
                  const active = isActive(href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 rounded-xl px-4 py-3 text-base font-medium transition-colors ${
                        active
                          ? "bg-[color-mix(in_srgb,var(--zcanopy-accent-gold)_20%,transparent)] text-[var(--zcanopy-primary)]"
                          : "text-[var(--zcanopy-muted)] hover:bg-[color-mix(in_srgb,var(--zcanopy-accent-gold)_10%,transparent)] hover:text-[var(--zcanopy-card-brown)]"
                      }`}>
                      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      {label}
                    </Link>
                  );
                })}
              </nav>

              {/* Account section in mobile menu */}
              <div className="p-4 border-t border-[var(--border)]">
                <p className="px-4 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-400">Account</p>
                {ACCOUNT_LINKS.map(({ label, href, Icon }) => {
                  const itemClass =
                    "flex w-full items-center gap-3 px-4 py-2.5 text-base font-medium text-[var(--zcanopy-card-brown)] transition-colors hover:bg-[color-mix(in_srgb,var(--zcanopy-accent-gold)_12%,transparent)] hover:text-[var(--zcanopy-primary)]";
                  const content = (
                    <>
                      <Icon size={18} style={{ color: "var(--zcanopy-primary)" }} />
                      {label}
                    </>
                  );

                  return isExternal(href) ? (
                    <a
                      key={label}
                      href={href}
                      className={itemClass}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setMobileMenuOpen(false)}>
                      {content}
                    </a>
                  ) : (
                    <Link
                      key={label}
                      href={href}
                      className={itemClass}
                      onClick={() => setMobileMenuOpen(false)}>
                      {content}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}