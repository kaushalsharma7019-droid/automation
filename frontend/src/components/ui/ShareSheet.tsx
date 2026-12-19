import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Mail,
  MessageCircle,
  Send,
  Share2,
} from 'lucide-react';
import { useToast } from '../../lib/toast';
import { Button, Modal } from './index';

export function ShareSheet({
  open,
  onClose,
  title,
  text,
  hashtags = [],
  shareUrl,
  videoBlobUrl,
  fileName = 'creatorpilot-short.webm',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  text: string;
  hashtags?: string[];
  shareUrl?: string;
  videoBlobUrl?: string | null;
  fileName?: string;
}) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const [sharingNative, setSharingNative] = useState(false);

  const tagLine = hashtags.length > 0 ? `\n\n${hashtags.join(' ')}` : '';
  const fullText = `${title}${text ? `\n\n${text}` : ''}${tagLine}`.trim();
  const encodedText = encodeURIComponent(fullText);
  const encodedTitle = encodeURIComponent(title);
  const encodedUrl = encodeURIComponent(shareUrl || window.location.origin);

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    setSharingNative(true);
    try {
      const payload: ShareData = { title, text: fullText };
      if (videoBlobUrl) {
        const res = await fetch(videoBlobUrl);
        const blob = await res.blob();
        const file = new File([blob], fileName, { type: blob.type || 'video/webm' });
        if ((navigator as any).canShare && (navigator as any).canShare({ files: [file] })) {
          payload.files = [file];
        }
      }
      await navigator.share(payload);
      toast.show('Share menu opened.', 'success');
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        toast.show('Browser could not open native share sheet; use the direct links below.', 'info');
      }
    } finally {
      setSharingNative(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    toast.show('Caption & hashtags copied.', 'success');
  };

  const handleDownload = () => {
    if (!videoBlobUrl) return;
    const a = document.createElement('a');
    a.href = videoBlobUrl;
    a.download = fileName;
    a.click();
  };

  const links = [
    { label: 'WhatsApp', url: `https://wa.me/?text=${encodedText}`, icon: MessageCircle },
    { label: 'X (Twitter)', url: `https://twitter.com/intent/tweet?text=${encodedText}`, icon: Send },
    { label: 'LinkedIn', url: `https://www.linkedin.com/feed/?shareActive=true&text=${encodedText}`, icon: ExternalLink },
    { label: 'Facebook', url: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`, icon: ExternalLink },
    { label: 'Telegram', url: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`, icon: Send },
    { label: 'Email', url: `mailto:?subject=${encodedTitle}&body=${encodedText}`, icon: Mail },
  ];

  return (
    <Modal open={open} onClose={onClose} title="Share Video & Post">
      <div className="space-y-4">
        <div className="rounded-control border border-line bg-canvas p-3 text-xs text-ink whitespace-pre-wrap max-h-36 overflow-y-auto">
          {fullText}
        </div>

        <div className="flex flex-wrap gap-2">
          {canNativeShare && (
            <Button onClick={handleNativeShare} loading={sharingNative} className="flex-1">
              <Share2 className="h-4 w-4" />
              {videoBlobUrl ? 'Share video file / app' : 'Share via device'}
            </Button>
          )}
          <Button variant="outline" onClick={handleCopy} className={canNativeShare ? '' : 'flex-1'}>
            {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
            Copy caption
          </Button>
          {videoBlobUrl && (
            <Button variant="outline" onClick={handleDownload}>
              <Download className="h-4 w-4" /> Download .webm
            </Button>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Direct app share links</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {links.map((ln) => (
              <a
                key={ln.label}
                href={ln.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-control border border-line bg-surface hover:border-primary hover:text-primary px-3 py-2 text-xs font-medium text-ink transition-colors"
              >
                <ln.icon className="h-3.5 w-3.5" />
                {ln.label}
              </a>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-line">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Upload video directly to channel studio</p>
          <div className="flex flex-wrap gap-2">
            <a href="https://studio.youtube.com/" target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline inline-flex items-center gap-1">
              YouTube Studio <ExternalLink className="h-3 w-3" />
            </a>
            <a href="https://www.instagram.com/" target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline inline-flex items-center gap-1">
              Instagram <ExternalLink className="h-3 w-3" />
            </a>
            <a href="https://business.facebook.com/" target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline inline-flex items-center gap-1">
              Meta Business Suite <ExternalLink className="h-3 w-3" />
            </a>
            <a href="https://www.linkedin.com/feed/" target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline inline-flex items-center gap-1">
              LinkedIn <ExternalLink className="h-3 w-3" />
            </a>
            <a href="https://x.com/compose/post" target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline inline-flex items-center gap-1">
              X Compose <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>
    </Modal>
  );
}
