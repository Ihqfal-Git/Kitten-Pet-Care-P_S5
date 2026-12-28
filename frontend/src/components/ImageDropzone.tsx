import { type ChangeEvent, type DragEvent, type RefObject, useEffect, useRef, useState } from 'react';
import { UploadCloud, X } from 'lucide-react';

const DEFAULT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;

function formatUkuranFile(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface ImageDropzoneProps {
  id: string;
  file: File | null;
  onFileSelect: (file: File | null) => void;
  onError?: (message: string) => void;
  accept?: string;
  allowedTypes?: string[];
  maxSizeBytes?: number;
  title?: string;
  hint?: string;
  previewAlt?: string;
  removeLabel?: string;
  compact?: boolean;
  disabled?: boolean;
  required?: boolean;
  showPreview?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
}

export default function ImageDropzone({
  id,
  file,
  onFileSelect,
  onError,
  accept = 'image/jpeg,image/png,image/webp',
  allowedTypes = DEFAULT_TYPES,
  maxSizeBytes = DEFAULT_MAX_BYTES,
  title = 'Pilih atau seret gambar ke sini',
  hint = 'Format JPG, PNG, atau WEBP · maks. 5 MB',
  previewAlt = 'Pratinjau gambar pilihan',
  removeLabel = 'Hapus gambar pilihan',
  compact = false,
  disabled = false,
  required = false,
  showPreview = true,
  inputRef,
}: ImageDropzoneProps) {
  const internalRef = useRef<HTMLInputElement | null>(null);
  const resolvedRef = inputRef ?? internalRef;
  const dragDepthRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!showPreview || !file) {
      setPreviewUrl(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file, showPreview]);

  const clearInputValue = () => {
    if (resolvedRef.current) resolvedRef.current.value = '';
  };

  const validateAndSelect = (nextFile: File | null) => {
    if (!nextFile) {
      onError?.('');
      onFileSelect(null);
      return;
    }
    if (allowedTypes.length > 0 && !allowedTypes.includes(nextFile.type)) {
      clearInputValue();
      onFileSelect(null);
      onError?.('Pilih gambar berformat JPG, PNG, atau WEBP.');
      return;
    }
    if (nextFile.size > maxSizeBytes) {
      clearInputValue();
      onFileSelect(null);
      const maxMb = Math.round((maxSizeBytes / (1024 * 1024)) * 10) / 10;
      onError?.(`Ukuran gambar maksimal ${maxMb} MB.`);
      return;
    }
    onError?.('');
    onFileSelect(nextFile);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    validateAndSelect(event.target.files?.[0] || null);
  };

  const handleDragEnter = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (disabled) return;
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (disabled) return;
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (disabled) return;
    const droppedFile = event.dataTransfer?.files?.[0] || null;
    if (!droppedFile) return;
    validateAndSelect(droppedFile);
  };

  const handleRemove = () => {
    clearInputValue();
    onError?.('');
    onFileSelect(null);
  };

  return (
    <div className="img-dropzone-wrap">
      <label
        htmlFor={id}
        className={`img-dropzone${compact ? ' is-compact' : ''}${file ? ' has-file' : ''}${isDragging ? ' is-dragging' : ''}${disabled ? ' is-disabled' : ''}`}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          ref={resolvedRef}
          id={id}
          className="sr-only"
          type="file"
          accept={accept}
          disabled={disabled}
          required={required && !file}
          onChange={handleChange}
        />
        {file ? (
          <div className="img-dropzone__selected">
            {showPreview && previewUrl && (
              <img className="img-dropzone__thumb" src={previewUrl} alt={previewAlt} />
            )}
            <div className="img-dropzone__meta">
              <strong>{file.name}</strong>
              <span>{formatUkuranFile(file.size)}</span>
              <span className="img-dropzone__action">
                {isDragging ? 'Lepaskan untuk mengganti gambar' : 'Klik atau seret gambar lain untuk mengganti'}
              </span>
            </div>
          </div>
        ) : (
          <div className="img-dropzone__empty">
            <span className="img-dropzone__icon" aria-hidden="true">
              <UploadCloud size={compact ? 18 : 22} />
            </span>
            <strong>{isDragging ? 'Lepaskan gambar di sini' : title}</strong>
            <span>{hint}</span>
          </div>
        )}
      </label>
      {file && !disabled && (
        <button type="button" className="img-dropzone__remove" onClick={handleRemove}>
          <X size={14} aria-hidden="true" />
          <span>{removeLabel}</span>
        </button>
      )}
    </div>
  );
}

