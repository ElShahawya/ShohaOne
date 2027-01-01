import React from 'react';
import { Globe, Mail, Phone, MapPin, MessageSquare } from 'lucide-react';
import type { Listing, ListingSocialLink } from '../../types';
import { detectPlatformFromUrl, type SocialPlatformKey } from '../../utils/socialPlatforms';

export type ContactIconType =
  | SocialPlatformKey
  | 'phone'
  | 'email'
  | 'maps'
  | 'chat';

interface SocialPlatformIconProps {
  platform: ContactIconType;
  className?: string;
}

/**
 * Clean, crisp vector brand SVG icons for all social and direct contact channels.
 * Replaces legacy single-letter text fallbacks with consistent, native-app iconography.
 */
export const SocialPlatformIcon: React.FC<SocialPlatformIconProps> = ({
  platform,
  className = 'w-4 h-4'
}) => {
  switch (platform) {
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12.03 2C6.51 2 2.04 6.47 2.04 11.98c0 1.76.46 3.48 1.33 4.99L2 22l5.17-1.35a9.94 9.94 0 0 0 4.86 1.24h.01c5.51 0 9.98-4.47 9.98-9.98A9.93 9.93 0 0 0 19.1 4.9 9.9 9.9 0 0 0 12.03 2Zm5.82 14.15c-.25.7-1.43 1.34-1.99 1.42-.51.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.29-5.06-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.84 2.06.92 2.21.07.15.12.33.02.53-.1.2-.15.32-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.14 1.01 2.09 1.33 2.39 1.48.3.15.47.12.64-.07.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.08.13.08.73-.17 1.43Z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M13.5 21.95V13h3.02l.45-3.5H13.5V7.26c0-1.01.28-1.7 1.74-1.7h1.86V2.43c-.32-.04-1.43-.14-2.72-.14-2.69 0-4.53 1.64-4.53 4.66v2.55H6.8V13h3.05v8.95h3.65Z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'telegram':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M21.42 4.35a1.2 1.2 0 0 0-1.24-.2L3.14 10.9c-.95.38-.92 1.73.04 2.06l4.29 1.46 1.65 5.18c.26.82 1.29 1.07 1.88.45l2.46-2.55 4.42 3.24c.72.53 1.75.14 1.94-.74l2.7-14.22a1.2 1.2 0 0 0-1.1-1.43Zm-3.7 3.74-7.65 6.84-.3 3.2-1.17-3.68 9.12-6.36Z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 1 1-2.89-2.89c.29 0 .57.04.84.12V9.39a6.33 6.33 0 0 0-.84-.06A6.34 6.34 0 1 0 15.82 15.67V8.78a8.2 8.2 0 0 0 4.78 1.53V6.86a4.85 4.85 0 0 1-1.01-.17Z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46A2.78 2.78 0 0 0 1.46 6.42 29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.96C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.96A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58ZM9.75 15.02V8.98L15.2 12l-5.45 3.02Z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3A1.97 1.97 0 1 0 5.29 6.94 1.97 1.97 0 0 0 5.25 3ZM20.44 13.02c0-3.17-1.69-4.65-3.95-4.65-1.82 0-2.64 1-3.1 1.7V8.5h-3.37c.04.95 0 11 0 11h3.37v-6.14c0-.33.02-.66.12-.89.26-.66.86-1.34 1.87-1.34 1.32 0 1.85 1 1.85 2.48V19.5h3.37v-6.48h-.16Z" />
        </svg>
      );
    case 'phone':
      return <Phone className={className} />;
    case 'email':
      return <Mail className={className} />;
    case 'maps':
      return <MapPin className={className} />;
    case 'chat':
      return <MessageSquare className={className} />;
    case 'website':
    case 'custom':
    default:
      return <Globe className={className} />;
  }
};

export interface ResolvedSocialChannel {
  platform: SocialPlatformKey;
  title: string;
  url: string;
  displayUrl: string;
}

/**
 * Single source of truth for collecting and deduplicating all social/web links on a Listing.
 */
export function collectListingSocialLinks(listing: Listing): ResolvedSocialChannel[] {
  const result: ResolvedSocialChannel[] = [];
  const seen = new Set<string>();

  const pushLink = (url: string | undefined, fallbackTitle: string, hint?: SocialPlatformKey) => {
    if (!url || !url.trim()) return;
    const trimmed = url.trim();
    if (!/^https?:\/\//i.test(trimmed)) return;
    const norm = trimmed.toLowerCase().replace(/\/+$/, '');
    if (seen.has(norm)) return;
    seen.add(norm);
    const platform = hint && hint !== 'custom' ? hint : detectPlatformFromUrl(trimmed);
    const displayUrl = trimmed.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '');
    result.push({
      platform,
      title: fallbackTitle,
      url: trimmed,
      displayUrl
    });
  };

  if (Array.isArray(listing.socialLinks)) {
    for (const item of listing.socialLinks) {
      if (!item?.url) continue;
      const detected = detectPlatformFromUrl(item.url);
      pushLink(item.url, item.title?.trim() || getSocialPlatformShortLabel(detected), detected);
    }
  }

  pushLink(listing.facebookUrl, 'فيسبوك', 'facebook');
  pushLink(listing.instagramUrl, 'انستجرام', 'instagram');
  pushLink(listing.telegramUrl, 'تيليجرام', 'telegram');
  pushLink(listing.tiktokUrl, 'تيك توك', 'tiktok');
  pushLink(listing.youtubeUrl, 'يوتيوب', 'youtube');
  pushLink(listing.linkedinUrl, 'لينكد إن', 'linkedin');
  pushLink(listing.websiteUrl, 'الموقع الإلكتروني', 'website');

  return result;
}

export function getSocialPlatformShortLabel(platform: SocialPlatformKey): string {
  switch (platform) {
    case 'facebook':
      return 'فيسبوك';
    case 'whatsapp':
      return 'واتساب';
    case 'instagram':
      return 'انستجرام';
    case 'telegram':
      return 'تيليجرام';
    case 'tiktok':
      return 'تيك توك';
    case 'youtube':
      return 'يوتيوب';
    case 'linkedin':
      return 'لينكد إن';
    case 'website':
      return 'الموقع';
    default:
      return 'رابط';
  }
}

export function getSocialIconContainerClass(platform: ContactIconType): string {
  switch (platform) {
    case 'whatsapp':
      return 'bg-[#25D366]/15 text-[#128C7E] dark:text-[#4ade80] border-[#25D366]/30';
    case 'facebook':
      return 'bg-[#1877F2]/12 text-[#1877F2] dark:text-[#60a5fa] border-[#1877F2]/25';
    case 'instagram':
      return 'bg-gradient-to-tr from-amber-500/15 via-rose-500/15 to-purple-500/15 text-rose-600 dark:text-rose-400 border-rose-400/25';
    case 'telegram':
      return 'bg-[#229ED9]/15 text-[#0284c7] dark:text-[#38bdf8] border-[#229ED9]/30';
    case 'tiktok':
      return 'bg-slate-900/10 dark:bg-white/10 text-slate-900 dark:text-white border-slate-400/30';
    case 'youtube':
      return 'bg-[#FF0000]/12 text-[#DC2626] dark:text-[#f87171] border-[#FF0000]/25';
    case 'linkedin':
      return 'bg-[#0A66C2]/12 text-[#0A66C2] dark:text-[#60a5fa] border-[#0A66C2]/25';
    case 'phone':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'email':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    case 'maps':
      return 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30';
    case 'chat':
      return 'bg-emerald-600/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/30';
    case 'website':
    case 'custom':
    default:
      return 'bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-400/25';
  }
}
