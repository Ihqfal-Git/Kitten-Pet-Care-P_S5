import { ImgHTMLAttributes, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

type ProtectedImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> & {
  src: string;
  alt: string;
};

export function ProtectedImage({ src, alt, width, height, className, ...imageProps }: ProtectedImageProps) {
  const { token } = useAuth();
  const [imageUrl, setImageUrl] = useState('');
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    setImageUrl('');

    if (!token) {
      setStatus('error');
      return () => {
        active = false;
      };
    }

    setStatus('loading');
    fetch(src, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => {
        if (!res.ok) throw new Error('Foto tidak dapat dimuat.');
        return res.blob();
      })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (active) {
          setImageUrl(objectUrl);
          setStatus('ready');
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      })
      .catch(() => {
        if (active) setStatus('error');
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src, token]);

  if (status !== 'ready' || !imageUrl) {
    return (
      <div
        className={`protected-image-placeholder ${className || ''}`}
        role={status === 'error' ? 'img' : 'status'}
        aria-label={status === 'error' ? `Foto ${alt} tidak tersedia` : `Memuat foto ${alt}`}
        style={{ aspectRatio: `${width || 1} / ${height || 1}` }}
      >
        {status === 'error' ? 'Foto tidak tersedia' : 'Memuat foto'}
      </div>
    );
  }

  return <img {...imageProps} className={className} src={imageUrl} alt={alt} width={width} height={height} />;
}
