import React, { useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  Globe,
  MapPin,
  Maximize2,
  X,
} from 'lucide-react';
import type { ImageAttachment, LinkAttachment, LocationAttachment } from '../types/app';
import { downloadImageAttachment, formatBytes, formatDateTime } from '../lib/format';

interface AttachmentViewerProps {
  images: ImageAttachment[];
  links: LinkAttachment[];
  location?: LocationAttachment;
}

export const AttachmentViewer: React.FC<AttachmentViewerProps> = ({
  images,
  links,
  location,
}) => {
  const [lightboxImg, setLightboxImg] = useState<ImageAttachment | null>(null);

  if (images.length === 0 && links.length === 0 && !location) {
    return null;
  }

  const handleDownloadAll = () => {
    images.forEach((img, idx) => {
      setTimeout(() => downloadImageAttachment(img), idx * 140);
    });
  };

  return (
    <div className="mt-3 space-y-3 border-t border-[#E2D9CB]/80 dark:border-[#3B424B]/80 pt-3">
      {/* Links & Location metadata row */}
      {(links.length > 0 || location) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          {links.map((lnk) => (
            <a
              key={lnk.id}
              href={lnk.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-[#151719] dark:text-[#F7F2EA] hover:text-[#B60212] dark:hover:text-[#E7CCB1] underline decoration-[#D8CFC0] underline-offset-4 transition-colors"
            >
              {lnk.kind === 'google_drive' ? (
                <FileText className="h-3.5 w-3.5 text-[#CD7C32] shrink-0" />
              ) : (
                <Globe className="h-3.5 w-3.5 text-[#B60212] shrink-0" />
              )}
              <span>
                {lnk.kind === 'google_drive' ? 'Drive Doc: ' : ''}
                {lnk.title}
              </span>
              <ExternalLink className="h-3 w-3 opacity-60 shrink-0" />
            </a>
          ))}

          {location && (
            <a
              href={`https://www.openstreetmap.org/?mlat=${location.lat}&mlon=${location.lng}#map=14/${location.lat}/${location.lng}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#B60212] transition-colors"
            >
              <MapPin className="h-3.5 w-3.5 text-[#B60212] shrink-0" />
              <span>{location.label}</span>
              <span className="font-mono-tabular">
                ({location.lat.toFixed(4)}, {location.lng.toFixed(4)})
              </span>
              <ExternalLink className="h-3 w-3 opacity-60 shrink-0" />
            </a>
          )}
        </div>
      )}

      {/* Images Grid with Individual & Batch Download */}
      {images.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#4A4E54] dark:text-[#B8B4AC]">
              Shared Images ({images.length})
            </span>
            {images.length > 1 && (
              <button
                type="button"
                onClick={handleDownloadAll}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1] hover:underline"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download All ({images.length})</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {images.map((img) => (
              <div
                key={img.id}
                className="group overflow-hidden rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E7CCB1]/30 dark:bg-[#1B1F24]">
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    referrerPolicy="no-referrer"
                    onClick={() => setLightboxImg(img)}
                    className="h-full w-full cursor-pointer object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                  <button
                    type="button"
                    onClick={() => setLightboxImg(img)}
                    aria-label="Preview image"
                    className="absolute right-2 top-2 rounded-md bg-[#151719]/75 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">{img.name}</p>
                    <p className="text-[11px] text-[#4A4E54] dark:text-[#B8B4AC] font-mono-tabular">
                      {formatBytes(img.sizeBytes)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadImageAttachment(img)}
                    aria-label={`Download ${img.name}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#D8CFC0] dark:border-[#3B424B] text-[#151719] dark:text-[#F7F2EA] hover:border-[#B60212] hover:text-[#B60212] transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxImg(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-xl border border-[#3B424B] bg-[#151719] text-[#F7F2EA]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#3B424B] px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{lightboxImg.name}</p>
                <p className="text-xs text-[#B8B4AC] tabular-nums">
                  Shared by {lightboxImg.addedBy} · {formatDateTime(lightboxImg.addedAt)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => downloadImageAttachment(lightboxImg)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#B60212] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#96020F]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxImg(null)}
                  aria-label="Close preview"
                  className="rounded-md p-1.5 text-[#B8B4AC] hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex max-h-[78vh] items-center justify-center bg-black p-4">
              <img
                src={lightboxImg.dataUrl}
                alt={lightboxImg.name}
                referrerPolicy="no-referrer"
                className="max-h-[72vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
