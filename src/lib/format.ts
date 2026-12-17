import type { ImageAttachment, LinkAttachment, Proposal } from '../types/app';

export function formatPhp(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const datePart = d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

export function sanitizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function classifyLinkKind(url: string): LinkAttachment['kind'] {
  const lower = url.toLowerCase();
  if (
    lower.includes('drive.google.com') ||
    lower.includes('docs.google.com') ||
    lower.includes('sheets.google.com') ||
    lower.includes('slides.google.com')
  ) {
    return 'google_drive';
  }
  if (
    lower.endsWith('.pdf') ||
    lower.endsWith('.docx') ||
    lower.endsWith('.xlsx') ||
    lower.includes('notion.so')
  ) {
    return 'document';
  }
  return 'website';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function readImageFilesAsAttachments(
  files: FileList | File[],
  authorName: string
): Promise<ImageAttachment[]> {
  const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
  const results: ImageAttachment[] = [];

  for (const file of list) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1400;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(String(reader.result));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          resolve(canvas.toDataURL(outMime, 0.85));
        };
        img.onerror = () => resolve(String(reader.result));
        img.src = String(reader.result);
      };
      reader.onerror = () => reject(reader.error || new Error('Failed to read image'));
      reader.readAsDataURL(file);
    });

    results.push({
      id: `img_${crypto.randomUUID().slice(0, 8)}`,
      name: file.name,
      mimeType: file.type || 'image/jpeg',
      sizeBytes: file.size,
      dataUrl,
      addedBy: authorName,
      addedAt: new Date().toISOString(),
    });
  }

  return results;
}

export function triggerFileDownload(filename: string, content: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadImageAttachment(img: ImageAttachment) {
  const a = document.createElement('a');
  a.href = img.dataUrl;
  a.download = img.name || 'merqato-project-image.jpg';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function buildMarkdownExport(proposals: Proposal[]): string {
  const lines: string[] = [
    '# MerQato Align — Business Alignment & Q&A Export',
    `Exported: ${formatDateTime(new Date().toISOString())}`,
    'Studio Reference: https://merqato.digital/',
    '',
  ];

  for (const p of proposals) {
    lines.push(`## ${p.title}`);
    lines.push(`- Business Type: ${p.businessType}`);
    lines.push(`- Status: ${p.status}`);
    lines.push(`- Target Capital: ${formatPhp(p.targetCapitalPhp)}`);
    lines.push(`- Allocated Capital: ${formatPhp(p.allocatedCapitalPhp)}`);
    if (p.location) {
      lines.push(`- Location: ${p.location.label} (${p.location.lat.toFixed(4)}, ${p.location.lng.toFixed(4)})`);
    }
    lines.push(`- Summary: ${p.summary}`);
    lines.push('');

    for (const q of p.questions) {
      lines.push(`### Q${q.order}. ${q.prompt}`);
      lines.push(`Category: ${q.category} | Tip: ${q.helperTip}`);
      if (q.answers.length === 0) {
        lines.push('_No answers submitted yet._');
      } else {
        for (const a of q.answers) {
          lines.push(`- **${a.authorName}** (${a.authorRole}) · ${formatDateTime(a.createdAt)}`);
          lines.push(`  ${a.body}`);
          if (a.capitalAmountPhp !== undefined) {
            lines.push(`  Capital: ${formatPhp(a.capitalAmountPhp)}`);
          }
          if (a.participationChoice) {
            lines.push(`  Participation: ${a.participationChoice}`);
          }
          if (a.links.length > 0) {
            lines.push(`  Links: ${a.links.map((l) => `${l.title} (${l.url})`).join('; ')}`);
          }
        }
      }
      if (q.comments.length > 0) {
        lines.push('  Comments:');
        for (const c of q.comments) {
          lines.push(`  - ${c.authorName} (${formatDateTime(c.createdAt)}): ${c.body}`);
        }
      }
      lines.push('');
    }
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

export function buildCsvExport(proposals: Proposal[]): string {
  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const headers = [
    'Proposal ID',
    'Title',
    'Business Type',
    'Status',
    'Target Capital (PHP)',
    'Allocated Capital (PHP)',
    'Questions Total',
    'Questions Answered',
    'Location',
    'Updated At',
  ];
  const rows = proposals.map((p) => {
    const answered = p.questions.filter((q) => q.answers.length > 0).length;
    return [
      escape(p.id),
      escape(p.title),
      escape(p.businessType),
      escape(p.status),
      escape(p.targetCapitalPhp),
      escape(p.allocatedCapitalPhp),
      escape(p.questions.length),
      escape(answered),
      escape(p.location?.label || ''),
      escape(p.updatedAt),
    ].join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

export function sendBrowserPushNotification(title: string, body: string, enabled: boolean) {
  if (!enabled || typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: '/assets/palawan-collective-light.png',
      });
    } catch {
      // Ignore environments that block Notification constructor inside iframes
    }
  }
}
