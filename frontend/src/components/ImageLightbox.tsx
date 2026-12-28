import { useEffect, useState } from 'react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { ProtectedImage } from './ProtectedImage';
import { Modal } from './Modal';

interface ImageLightboxProps {
  open: boolean;
  src: string | null;
  alt: string;
  caption?: string;
  protectedImage?: boolean;
  onClose: () => void;
}

export function ImageLightbox({
  open,
  src,
  alt,
  caption,
  protectedImage = false,
  onClose,
}: ImageLightboxProps) {
  const [zoom, setZoom] = useState(1);
  const [lastImage, setLastImage] = useState<{
    src: string;
    alt: string;
    caption?: string;
    protectedImage: boolean;
  } | null>(() => src ? { src, alt, caption, protectedImage } : null);

  useEffect(() => {
    if (src) setLastImage({ src, alt, caption, protectedImage });
    if (open && src) setZoom(1);
  }, [open, src, alt, caption, protectedImage]);

  const image = src ? { src, alt, caption, protectedImage } : lastImage;
  if (!image) return null;

  return (
    <Modal
      open={open && Boolean(src)}
      onClose={onClose}
      title={image.caption || 'Pratinjau gambar'}
      size="xl"
      closeOnBackdrop
      footer={
        <div className="lightbox-controls" aria-label="Kontrol pembesaran gambar">
          <button
            type="button"
            className="modal-icon-button"
            aria-label="Perkecil gambar"
            title="Perkecil"
            onClick={() => setZoom((current) => Math.max(0.75, current - 0.25))}
            disabled={zoom <= 0.75}
          >
            <ZoomOut size={19} aria-hidden="true" />
          </button>
          <span className="lightbox-zoom-value" aria-live="polite">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="modal-icon-button"
            aria-label="Perbesar gambar"
            title="Perbesar"
            onClick={() => setZoom((current) => Math.min(3, current + 0.25))}
            disabled={zoom >= 3}
          >
            <ZoomIn size={19} aria-hidden="true" />
          </button>
          <button type="button" className="modal-icon-button" aria-label="Atur ulang pembesaran" title="Atur ulang" onClick={() => setZoom(1)}>
            <RotateCcw size={18} aria-hidden="true" />
          </button>
        </div>
      }
    >
      <div className="lightbox-viewer">
        {image.protectedImage ? (
          <ProtectedImage
            className="lightbox-image"
            src={image.src}
            alt={image.alt}
            width="1200"
            height="900"
            style={{ transform: `scale(${zoom})` }}
          />
        ) : (
          <img
            className="lightbox-image"
            src={image.src}
            alt={image.alt}
            style={{ transform: `scale(${zoom})` }}
          />
        )}
      </div>
    </Modal>
  );
}
