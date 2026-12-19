import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { useSettings } from '../../contexts/SettingsContext';
import { BrandLogo } from '../brand/BrandLogo';

function SocialSvg({ platform }: { platform: 'instagram' | 'linkedin' | 'gmail' }) {
  if (platform === 'instagram') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <defs>
          <linearGradient id="gz-lms-ig" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F58529" />
            <stop offset="35%" stopColor="#DD2A7B" />
            <stop offset="70%" stopColor="#8134AF" />
            <stop offset="100%" stopColor="#515BD4" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="20" height="20" rx="5.5" fill="url(#gz-lms-ig)" />
        <rect x="5.5" y="5.5" width="13" height="13" rx="3.8" fill="none" stroke="#ffffff" strokeWidth="1.7" />
        <circle cx="12" cy="12" r="3.2" fill="none" stroke="#ffffff" strokeWidth="1.7" />
        <circle cx="16.1" cy="7.9" r="1.1" fill="#ffffff" />
      </svg>
    );
  }
  if (platform === 'linkedin') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="4" fill="#0A66C2" />
        <circle cx="7.4" cy="7.6" r="1.45" fill="#ffffff" />
        <rect x="6.15" y="10.2" width="2.5" height="7.6" rx="0.4" fill="#ffffff" />
        <path
          d="M10.8 10.2h2.35v1.08c.46-.73 1.32-1.28 2.48-1.28 1.95 0 2.97 1.24 2.97 3.38v4.42h-2.5v-3.95c0-1.08-.42-1.76-1.35-1.76-.94 0-1.45.67-1.45 1.76v3.95h-2.5v-7.6z"
          fill="#ffffff"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <path fill="#4285F4" d="M3.2 7.2v9.6c0 .9.7 1.6 1.6 1.6h2.7v-6.9L3.2 8.2V7.2z" />
      <path fill="#34A853" d="M20.8 7.2v9.6c0 .9-.7 1.6-1.6 1.6h-2.7v-6.9l4.3-3.3v-1z" />
      <path fill="#FBBC04" d="M16.5 11.5V6.6l4.3-3.2v3.8l-4.3 4.3z" />
      <path fill="#EA4335" d="M7.5 11.5L12 14.9l4.5-3.4V6.6L12 10 7.5 6.6v4.9z" />
      <path fill="#C5221F" d="M3.2 7.2c0-.9 1.1-1.5 1.9-.9l2.4 1.8v3.4L3.2 8.2v-1z" />
      <path fill="#EA4335" d="M20.8 7.2c0-.9-1.1-1.5-1.9-.9l-2.4 1.8v3.4l4.3-3.3v-1z" />
    </svg>
  );
}

export function LmsFooter() {
  const { settings, siteContent } = useSettings();
  const [showTop, setShowTop] = useState(false);

  const { links, footer } = siteContent;

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 320);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <footer className="relative z-10 mt-14 border-t border-[#7B42F6]/25 bg-gradient-to-b from-[#2e1065]/35 via-[#080c1f]/90 to-[#03040a]/95 px-5 pt-10 pb-8 backdrop-blur-xl sm:px-8">
        <div
          aria-hidden="true"
          className="gz-aurora-divider absolute top-0 left-1/2 w-2/3 -translate-x-1/2"
        />

        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
          {/* Brand Column */}
          <div className="space-y-3.5">
            <Link to="/dashboard" className="inline-flex items-center">
              <BrandLogo
                variant="lockup"
                size="md"
                showTagline
                tagline={settings.branding.tagline}
                schoolName={settings.branding.schoolName}
                customLogoUrl={settings.branding.logoUrl}
              />
            </Link>
            <p className="max-w-md text-xs leading-relaxed text-[#F1EEF8]/70">
              {footer.description}
            </p>
            <div className="space-y-1.5 text-xs text-[#F1EEF8]/80">
              {links.location && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#A98BFF]" />
                  <span>{links.location}</span>
                </div>
              )}
              {links.email && (
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[#A98BFF]" />
                  <a href={`mailto:${links.email}`} className="hover:text-[#1CB5FF] transition-colors">
                    {links.email}
                  </a>
                </div>
              )}
              {links.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-[#A98BFF]" />
                  <a
                    href={`tel:${links.phone.replace(/\s+/g, '')}`}
                    className="hover:text-[#1CB5FF] transition-colors"
                  >
                    {links.phone}
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Learning Ecosystem Links */}
          <div>
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-[#A98BFF]">
              {footer.ecosystemHeading}
            </h3>
            <ul className="space-y-2 text-xs">
              {footer.ecosystemLinks.map((item, idx) => {
                const isExternal = /^https?:\/\//i.test(item.to);
                return (
                  <li key={`${item.to}-${idx}`}>
                    {isExternal ? (
                      <a
                        href={item.to}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#F1EEF8]/75 hover:text-[#1CB5FF] transition-colors"
                      >
                        {item.label}
                      </a>
                    ) : (
                      <Link
                        to={item.to}
                        className="text-[#F1EEF8]/75 hover:text-[#1CB5FF] transition-colors"
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Connect */}
          <div>
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-[#A98BFF]">
              {footer.connectHeading}
            </h3>
            <div className="flex flex-wrap items-center gap-2.5">
              {links.instagramUrl && (
                <a
                  href={links.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#7B42F6]/30 bg-white/[0.06] shadow-[0_0_20px_-6px_rgba(123,66,246,0.55)] transition-all hover:-translate-y-0.5 hover:border-[#1CB5FF]/60 hover:bg-white/[0.14]"
                >
                  <SocialSvg platform="instagram" />
                </a>
              )}
              {links.linkedinUrl && (
                <a
                  href={links.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn"
                  className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#7B42F6]/30 bg-white/[0.06] shadow-[0_0_20px_-6px_rgba(123,66,246,0.55)] transition-all hover:-translate-y-0.5 hover:border-[#1CB5FF]/60 hover:bg-white/[0.14]"
                >
                  <SocialSvg platform="linkedin" />
                </a>
              )}
              {links.email && (
                <a
                  href={`mailto:${links.email}`}
                  aria-label="Email"
                  className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#7B42F6]/30 bg-white/[0.06] shadow-[0_0_20px_-6px_rgba(123,66,246,0.55)] transition-all hover:-translate-y-0.5 hover:border-[#1CB5FF]/60 hover:bg-white/[0.14]"
                >
                  <SocialSvg platform="gmail" />
                </a>
              )}
            </div>
            {links.mainWebsiteUrl && (
              <a
                href={links.mainWebsiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#1CB5FF] hover:underline"
              >
                {links.mainWebsiteLabel || links.mainWebsiteUrl} <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {links.customLinks.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-xs">
                {links.customLinks
                  .filter((l) => l.label && l.url)
                  .map((l) => (
                    <li key={l.id}>
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#F1EEF8]/75 hover:text-[#1CB5FF] transition-colors"
                      >
                        {l.label} <ExternalLink className="h-3 w-3" />
                      </a>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>

        <div className="mx-auto mt-8 flex max-w-7xl flex-col items-center justify-between gap-2 border-t border-[#7B42F6]/20 pt-5 text-[11px] text-[#F1EEF8]/55 sm:flex-row">
          <span>{footer.copyrightText}</span>
          <span>{footer.bottomTagline}</span>
        </div>
      </footer>

      {showTop && (
        <button
          type="button"
          aria-label="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-5 right-5 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-[#A98BFF]/40 bg-[#080c1f]/90 text-[#A98BFF] backdrop-blur-lg shadow-[0_0_24px_-4px_rgba(123,66,246,0.65)] transition-all hover:-translate-y-0.5 hover:border-[#1CB5FF] hover:text-white cursor-pointer"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}
    </>
  );
}
