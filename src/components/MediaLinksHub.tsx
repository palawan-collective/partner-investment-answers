import React from 'react';
import { Download, ExternalLink, FileText, Globe, Image as ImageIcon, MapPin } from 'lucide-react';
import type { ImageAttachment, LinkAttachment, LocationAttachment, Proposal } from '../types/app';
import { downloadImageAttachment, formatBytes, formatDateTime } from '../lib/format';

interface MediaLinksHubProps {
  proposals: Proposal[];
  searchQuery: string;
  onOpenProposal: (proposalId: string) => void;
}

export const MediaLinksHub: React.FC<MediaLinksHubProps> = ({
  proposals,
  searchQuery,
  onOpenProposal,
}) => {
  const qLower = searchQuery.trim().toLowerCase();

  const allImages: Array<{ img: ImageAttachment; proposalTitle: string; proposalId: string }> = [];
  const allLinks: Array<{
    link: LinkAttachment;
    author: string;
    createdAt: string;
    proposalTitle: string;
    proposalId: string;
  }> = [];
  const allLocations: Array<{
    loc: LocationAttachment;
    context: string;
    proposalTitle: string;
    proposalId: string;
  }> = [];

  for (const p of proposals) {
    if (p.location) {
      allLocations.push({
        loc: p.location,
        context: 'Proposal Site',
        proposalTitle: p.title,
        proposalId: p.id,
      });
    }
    for (const qu of p.questions) {
      for (const a of qu.answers) {
        a.images.forEach((img) =>
          allImages.push({ img, proposalTitle: p.title, proposalId: p.id })
        );
        a.links.forEach((link) =>
          allLinks.push({
            link,
            author: a.authorName,
            createdAt: a.createdAt,
            proposalTitle: p.title,
            proposalId: p.id,
          })
        );
        if (a.location) {
          allLocations.push({
            loc: a.location,
            context: `Q${qu.order} Answer (${a.authorName})`,
            proposalTitle: p.title,
            proposalId: p.id,
          });
        }
      }
      for (const c of qu.comments) {
        c.images.forEach((img) =>
          allImages.push({ img, proposalTitle: p.title, proposalId: p.id })
        );
        c.links.forEach((link) =>
          allLinks.push({
            link,
            author: c.authorName,
            createdAt: c.createdAt,
            proposalTitle: p.title,
            proposalId: p.id,
          })
        );
        if (c.location) {
          allLocations.push({
            loc: c.location,
            context: `Q${qu.order} Comment (${c.authorName})`,
            proposalTitle: p.title,
            proposalId: p.id,
          });
        }
      }
    }
  }

  const filteredImages = allImages.filter(
    (item) =>
      !qLower ||
      item.img.name.toLowerCase().includes(qLower) ||
      item.proposalTitle.toLowerCase().includes(qLower) ||
      item.img.addedBy.toLowerCase().includes(qLower)
  );

  const filteredLinks = allLinks.filter(
    (item) =>
      !qLower ||
      item.link.title.toLowerCase().includes(qLower) ||
      item.link.url.toLowerCase().includes(qLower) ||
      item.proposalTitle.toLowerCase().includes(qLower)
  );

  const filteredLocations = allLocations.filter(
    (item) =>
      !qLower ||
      item.loc.label.toLowerCase().includes(qLower) ||
      item.proposalTitle.toLowerCase().includes(qLower)
  );

  const handleDownloadAllImages = () => {
    filteredImages.forEach((item, idx) => {
      setTimeout(() => downloadImageAttachment(item.img), idx * 140);
    });
  };

  return (
    <div className="space-y-8">
      {/* Shared Device Images Section */}
      <section className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2D9CB] dark:border-[#3B424B] pb-4">
          <div>
            <h2 className="font-display-condensed text-2xl">
              Shared Project Images ({filteredImages.length})
            </h2>
            <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
              All multi-image uploads stored encrypted inside your vault and ready to download.
            </p>
          </div>
          {filteredImages.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadAllImages}
              className="inline-flex items-center gap-2 rounded-lg bg-[#B60212] px-4 py-2 text-xs font-semibold text-white hover:bg-[#96020F]"
            >
              <Download className="h-4 w-4" />
              <span>Download All Images</span>
            </button>
          )}
        </div>

        {filteredImages.length === 0 ? (
          <div className="py-10 text-center">
            <ImageIcon className="mx-auto h-8 w-8 text-[#CD7C32]" />
            <p className="mt-2 text-sm font-semibold">No images uploaded yet</p>
            <p className="mt-1 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
              Open any proposal question and attach multiple photos from your device to share them here.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredImages.map(({ img, proposalTitle, proposalId }) => (
              <div
                key={img.id}
                className="overflow-hidden rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F]"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#E7CCB1]/30 dark:bg-[#1B1F24]">
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-3 space-y-2">
                  <p className="truncate text-xs font-semibold">{img.name}</p>
                  <button
                    type="button"
                    onClick={() => onOpenProposal(proposalId)}
                    className="block truncate text-left text-[11px] text-[#B60212] dark:text-[#E7CCB1] hover:underline"
                  >
                    {proposalTitle}
                  </button>
                  <div className="flex items-center justify-between text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                    <span className="font-mono-tabular">{formatBytes(img.sizeBytes)}</span>
                    <button
                      type="button"
                      onClick={() => downloadImageAttachment(img)}
                      className="inline-flex items-center gap-1 font-semibold text-[#151719] dark:text-[#F7F2EA] hover:text-[#B60212]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Websites & Google Drive URLs */}
      <section className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-6">
        <h2 className="font-display-condensed text-2xl border-b border-[#E2D9CB] dark:border-[#3B424B] pb-3">
          Shared Websites &amp; Google Drive Documents ({filteredLinks.length})
        </h2>
        {filteredLinks.length === 0 ? (
          <p className="mt-4 text-sm text-[#4A4E54] dark:text-[#B8B4AC]">
            No links attached yet.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#E2D9CB] dark:divide-[#3B424B]">
            {filteredLinks.map(({ link, author, createdAt, proposalTitle, proposalId }) => (
              <div
                key={link.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {link.kind === 'google_drive' ? (
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#CD7C32]" />
                  ) : (
                    <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#B60212]" />
                  )}
                  <div className="min-w-0">
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold hover:text-[#B60212] underline decoration-[#D8CFC0] underline-offset-4"
                    >
                      <span className="truncate">{link.title}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                    <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC] truncate">
                      {link.kind === 'google_drive' ? 'Google Drive / Docs' : 'Website'} · Shared by{' '}
                      {author} ·{' '}
                      <button
                        type="button"
                        onClick={() => onOpenProposal(proposalId)}
                        className="underline hover:text-[#B60212]"
                      >
                        {proposalTitle}
                      </button>
                    </p>
                  </div>
                </div>
                <span className="font-mono-tabular text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                  {formatDateTime(createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Shared Locations */}
      <section className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-6">
        <h2 className="font-display-condensed text-2xl border-b border-[#E2D9CB] dark:border-[#3B424B] pb-3">
          Shared Locations ({filteredLocations.length})
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {filteredLocations.map((item, idx) => (
            <div
              key={`${item.proposalId}_${idx}`}
              className="flex items-start justify-between gap-3 rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA]/60 dark:bg-[#24292F] p-3.5"
            >
              <div>
                <p className="text-sm font-semibold flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#B60212]" />
                  <span>{item.loc.label}</span>
                </p>
                <p className="mt-1 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                  {item.context} · {item.proposalTitle}
                </p>
                <p className="mt-1 font-mono-tabular text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                  {item.loc.lat.toFixed(4)}, {item.loc.lng.toFixed(4)}
                </p>
              </div>
              <a
                href={`https://www.openstreetmap.org/?mlat=${item.loc.lat}&mlon=${item.loc.lng}#map=14/${item.loc.lat}/${item.loc.lng}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1] hover:underline shrink-0"
              >
                <span>Map</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
