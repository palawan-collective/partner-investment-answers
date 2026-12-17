import React, { useState } from 'react';
import { FileText, Globe, ImagePlus, Link2, MapPin, Plus, X } from 'lucide-react';
import type { ImageAttachment, LinkAttachment, LocationAttachment } from '../types/app';
import {
  classifyLinkKind,
  formatBytes,
  readImageFilesAsAttachments,
  sanitizeHttpUrl,
} from '../lib/format';

interface AttachmentComposerProps {
  authorName: string;
  images: ImageAttachment[];
  onChangeImages: (imgs: ImageAttachment[]) => void;
  links: LinkAttachment[];
  onChangeLinks: (links: LinkAttachment[]) => void;
  location?: LocationAttachment;
  onChangeLocation: (loc?: LocationAttachment) => void;
  compact?: boolean;
}

export const AttachmentComposer: React.FC<AttachmentComposerProps> = ({
  authorName,
  images,
  onChangeImages,
  links,
  onChangeLinks,
  location,
  onChangeLocation,
  compact = false,
}) => {
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkError, setLinkError] = useState('');

  const [showLocationForm, setShowLocationForm] = useState(false);
  const [locLabel, setLocLabel] = useState(location?.label || '');
  const [locLat, setLocLat] = useState(location ? String(location.lat) : '');
  const [locLng, setLocLng] = useState(location ? String(location.lng) : '');
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const processed = await readImageFilesAsAttachments(files, authorName);
    onChangeImages([...images, ...processed]);
    e.target.value = '';
  };

  const handleAddLink = () => {
    const safe = sanitizeHttpUrl(linkUrl);
    if (!safe) {
      setLinkError('Enter a valid Website or Google Drive URL (https://...)');
      return;
    }
    const kind = classifyLinkKind(safe);
    const defaultTitle =
      kind === 'google_drive'
        ? 'Google Drive Document'
        : new URL(safe).hostname.replace(/^www\./, '');
    onChangeLinks([
      ...links,
      {
        id: `lnk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        url: safe,
        title: linkTitle.trim() || defaultTitle,
        kind,
      },
    ]);
    setLinkUrl('');
    setLinkTitle('');
    setLinkError('');
    setShowLinkForm(false);
  };

  const handleUseCurrentGps = () => {
    if (!('geolocation' in navigator)) {
      setLocError('Geolocation is unavailable in this browser.');
      return;
    }
    setLocating(true);
    setLocError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setLocLat(String(lat));
        setLocLng(String(lng));
        if (!locLabel.trim()) {
          setLocLabel('Current GPS Pin');
        }
        onChangeLocation({
          label: locLabel.trim() || 'Current GPS Pin',
          lat,
          lng,
          sharedAt: new Date().toISOString(),
        });
        setLocating(false);
      },
      () => {
        setLocating(false);
        setLocError('Permission denied. Enter place name & coordinates manually.');
      },
      { timeout: 8000 }
    );
  };

  const handleSaveManualLocation = () => {
    const lat = Number(locLat);
    const lng = Number(locLng);
    if (!locLabel.trim()) {
      setLocError('Enter a place or site name.');
      return;
    }
    if (Number.isNaN(lat) || Number.isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      setLocError('Enter valid latitude (-90..90) and longitude (-180..180).');
      return;
    }
    onChangeLocation({
      label: locLabel.trim(),
      lat,
      lng,
      sharedAt: new Date().toISOString(),
    });
    setLocError('');
    setShowLocationForm(false);
  };

  return (
    <div className="space-y-3">
      {/* Action Buttons Bar — Uniform Mobile/Tablet Grid */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2">
        <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-2 text-xs font-semibold hover:border-[#B60212] transition-colors">
          <ImagePlus className="h-4 w-4 shrink-0 text-[#B60212]" />
          <span>Add Photos</span>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleImagePick}
            className="hidden"
          />
        </label>

        <button
          type="button"
          onClick={() => setShowLinkForm((v) => !v)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-2 text-xs font-semibold hover:border-[#B60212] transition-colors"
        >
          <Link2 className="h-4 w-4 shrink-0 text-[#CD7C32]" />
          <span>Website / Drive</span>
        </button>

        <button
          type="button"
          onClick={() => setShowLocationForm((v) => !v)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-2 text-xs font-semibold hover:border-[#B60212] transition-colors"
        >
          <MapPin className="h-4 w-4 shrink-0 text-[#B60212]" />
          <span>{location ? 'Edit Location' : 'Share Location'}</span>
        </button>
      </div>

      {/* Add URL Subform */}
      {showLinkForm && (
        <div className="rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA]/80 dark:bg-[#24292F] p-3.5 space-y-2.5">
          <div className={`grid gap-2.5 ${compact ? 'grid-cols-1' : 'sm:grid-cols-2'}`}>
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://drive.google.com/... or https://website.com"
              className="min-h-[44px] rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-3.5 py-2 text-base sm:text-sm focus:border-[#B60212] focus:outline-none"
            />
            <input
              type="text"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="Label (e.g. Budget Sheet, Site Website)"
              className="min-h-[44px] rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-3.5 py-2 text-base sm:text-sm focus:border-[#B60212] focus:outline-none"
            />
          </div>
          {linkError && <p className="text-xs text-[#B60212]">{linkError}</p>}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowLinkForm(false)}
              className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-[#4A4E54] dark:text-[#B8B4AC]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAddLink}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#B60212] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#96020F]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Attach URL</span>
            </button>
          </div>
        </div>
      )}

      {/* Share Location Subform */}
      {showLocationForm && (
        <div className="rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA]/80 dark:bg-[#24292F] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold">Pin a site, city, or GPS coordinates</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setLocLabel('El Nido, Palawan');
                  setLocLat('11.1795');
                  setLocLng('119.3936');
                }}
                className="min-h-[36px] px-2 text-xs underline text-[#CD7C32]"
              >
                Palawan Sample
              </button>
              <button
                type="button"
                onClick={handleUseCurrentGps}
                disabled={locating}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] px-3 py-1 text-xs font-semibold hover:border-[#B60212]"
              >
                <MapPin className="h-3 w-3 text-[#B60212]" />
                <span>{locating ? 'Locating...' : 'Use My GPS'}</span>
              </button>
            </div>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              value={locLabel}
              onChange={(e) => setLocLabel(e.target.value)}
              placeholder="Site / City name"
              className="min-h-[44px] rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-3.5 py-2 text-base sm:text-sm"
            />
            <input
              type="text"
              inputMode="decimal"
              value={locLat}
              onChange={(e) => setLocLat(e.target.value)}
              placeholder="Latitude (e.g. 9.7392)"
              className="min-h-[44px] rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-3.5 py-2 text-base sm:text-sm font-mono-tabular"
            />
            <input
              type="text"
              inputMode="decimal"
              value={locLng}
              onChange={(e) => setLocLng(e.target.value)}
              placeholder="Longitude (e.g. 118.7353)"
              className="min-h-[44px] rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-3.5 py-2 text-base sm:text-sm font-mono-tabular"
            />
          </div>
          {locError && <p className="text-xs text-[#B60212]">{locError}</p>}
          <div className="flex items-center justify-end gap-2">
            {location && (
              <button
                type="button"
                onClick={() => {
                  onChangeLocation(undefined);
                  setShowLocationForm(false);
                }}
                className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-[#B60212]"
              >
                Remove Location
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveManualLocation}
              className="min-h-[40px] rounded-lg bg-[#151719] dark:bg-[#E7CCB1] px-4 py-1.5 text-xs font-semibold text-white dark:text-[#151719]"
            >
              Save Location Pin
            </button>
          </div>
        </div>
      )}

      {/* Pending Previews */}
      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((img) => (
            <div
              key={img.id}
              className="relative flex items-center gap-2 rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-1.5 pr-7"
            >
              <img
                src={img.dataUrl}
                alt={img.name}
                referrerPolicy="no-referrer"
                className="h-10 w-10 rounded object-cover"
              />
              <div className="min-w-0">
                <p className="max-w-[140px] truncate text-xs font-medium">{img.name}</p>
                <p className="text-[11px] text-[#4A4E54] dark:text-[#B8B4AC] font-mono-tabular">
                  {formatBytes(img.sizeBytes)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onChangeImages(images.filter((i) => i.id !== img.id))}
                aria-label="Remove image"
                className="absolute right-1.5 top-1.5 rounded p-0.5 text-[#4A4E54] hover:text-[#B60212]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {links.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {links.map((lnk) => (
            <div
              key={lnk.id}
              className="inline-flex items-center gap-2 rounded-md border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-2.5 py-1 text-xs"
            >
              {lnk.kind === 'google_drive' ? (
                <FileText className="h-3.5 w-3.5 text-[#CD7C32]" />
              ) : (
                <Globe className="h-3.5 w-3.5 text-[#B60212]" />
              )}
              <span className="max-w-[200px] truncate font-medium">{lnk.title}</span>
              <button
                type="button"
                onClick={() => onChangeLinks(links.filter((l) => l.id !== lnk.id))}
                aria-label="Remove link"
                className="text-[#4A4E54] hover:text-[#B60212]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {location && (
        <div className="inline-flex items-center gap-2 rounded-md border border-[#E2D9CB] dark:border-[#3B424B] bg-[#E7CCB1]/25 dark:bg-[#24292F] px-2.5 py-1 text-xs">
          <MapPin className="h-3.5 w-3.5 text-[#B60212]" />
          <span className="font-medium">{location.label}</span>
          <span className="font-mono-tabular text-[#4A4E54] dark:text-[#B8B4AC]">
            ({location.lat.toFixed(4)}, {location.lng.toFixed(4)})
          </span>
          <button
            type="button"
            onClick={() => onChangeLocation(undefined)}
            aria-label="Remove location"
            className="text-[#4A4E54] hover:text-[#B60212]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
