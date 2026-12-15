import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImagePlus, Loader2, X, ZoomIn } from 'lucide-react';
import { uploadPhotoFiles, isDisplayablePhotoUrl } from '../utils/compressImage';

/**
 * Reusable local image-file picker & preview strip for reports, tickets, and replies.
 */
export function PhotoUploadField({
  photos = [],
  onChange,
  folder = 'uploads',
  maxFiles = 5,
  label = 'Attach Photos (from device files)',
  compact = false,
  onUploadingChange,
}) {
  const inputRef = useRef(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const safePhotos = Array.isArray(photos) ? photos.filter(isDisplayablePhotoUrl) : [];
  const remainingSlots = Math.max(0, maxFiles - safePhotos.length);

  const handleFilesSelected = async (fileList) => {
    if (!fileList || fileList.length === 0 || remainingSlots <= 0) return;
    setUploadError('');
    setIsUploading(true);
    onUploadingChange?.(true);

    try {
      const { urls, errors } = await uploadPhotoFiles(fileList, folder, remainingSlots);
      if (urls.length > 0) {
        onChange([...safePhotos, ...urls]);
      }
      if (errors.length > 0) {
        setUploadError(errors[0]);
      }
    } catch (err) {
      setUploadError(err?.message || 'Could not upload photo.');
    } finally {
      setIsUploading(false);
      onUploadingChange?.(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleRemove = (idx) => {
    onChange(safePhotos.filter((_, i) => i !== idx));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '6px' : '8px' }}>
      {!compact && label && (
        <label style={{ fontSize: '0.84rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>
          {label} <span style={{ fontWeight: 400, opacity: 0.8 }}>(up to {maxFiles} images)</span>
        </label>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => handleFilesSelected(e.target.files)}
      />

      {compact ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={isUploading || remainingSlots <= 0}
            onClick={() => inputRef.current?.click()}
            className="btn-secondary"
            title={remainingSlots <= 0 ? `Maximum ${maxFiles} photos reached` : 'Attach photo from files'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '8px',
              fontSize: '0.8rem',
              opacity: isUploading || remainingSlots <= 0 ? 0.6 : 1,
            }}
          >
            {isUploading ? <Loader2 size={14} style={{ animation: 'spin 0.9s linear infinite' }} /> : <ImagePlus size={14} />}
            <span>{isUploading ? 'Uploading...' : label}</span>
          </button>
          {uploadError && (
            <span style={{ fontSize: '0.78rem', color: '#f87171' }}>{uploadError}</span>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={isUploading || remainingSlots <= 0}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!isUploading && remainingSlots > 0) {
              handleFilesSelected(e.dataTransfer?.files);
            }
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            padding: '13px 16px',
            borderRadius: '11px',
            border: '1.5px dashed rgba(99, 102, 241, 0.45)',
            background: 'rgba(99, 102, 241, 0.06)',
            color: 'var(--color-text-main)',
            cursor: isUploading || remainingSlots <= 0 ? 'not-allowed' : 'pointer',
            fontSize: '0.86rem',
            fontWeight: 500,
            opacity: isUploading || remainingSlots <= 0 ? 0.65 : 1,
            transition: 'border-color 0.2s, background 0.2s',
          }}
        >
          {isUploading ? (
            <>
              <Loader2 size={17} color="#818cf8" style={{ animation: 'spin 0.9s linear infinite' }} />
              <span>Compressing &amp; uploading photo(s)...</span>
            </>
          ) : (
            <>
              <ImagePlus size={17} color="#818cf8" />
              <span>
                {remainingSlots <= 0
                  ? `Maximum ${maxFiles} photos attached`
                  : 'Click to upload screenshots / photos from your files (or drag & drop)'}
              </span>
            </>
          )}
        </button>
      )}

      {!compact && uploadError && (
        <div style={{ fontSize: '0.8rem', color: '#f87171' }}>{uploadError}</div>
      )}

      {safePhotos.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '2px' }}>
          {safePhotos.map((src, idx) => (
            <div
              key={`${idx}-${src.slice(0, 32)}`}
              style={{
                position: 'relative',
                width: compact ? '60px' : '74px',
                height: compact ? '60px' : '74px',
                borderRadius: '9px',
                overflow: 'hidden',
                border: '1px solid var(--color-border)',
                background: 'rgba(15, 23, 42, 0.4)',
                flexShrink: 0,
              }}
            >
              <img
                src={src}
                alt={`Attachment ${idx + 1}`}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                title="Remove photo"
                style={{
                  position: 'absolute',
                  top: '3px',
                  right: '3px',
                  width: '20px',
                  height: '20px',
                  borderRadius: '999px',
                  border: 'none',
                  background: 'rgba(15, 23, 42, 0.85)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Renders attached photos as clickable thumbnails with a full-screen lightbox preview.
 */
export function PhotoAttachmentGallery({ photos = [], compact = false, title = null }) {
  const [lightboxSrc, setLightboxSrc] = useState(null);
  const safePhotos = Array.isArray(photos) ? photos.filter(isDisplayablePhotoUrl) : [];

  if (safePhotos.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {title && (
        <span style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {title} ({safePhotos.length})
        </span>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {safePhotos.map((src, idx) => (
          <button
            key={`${idx}-${src.slice(0, 32)}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxSrc(src);
            }}
            title="Click to enlarge photo"
            style={{
              position: 'relative',
              width: compact ? '84px' : '116px',
              height: compact ? '66px' : '88px',
              padding: 0,
              borderRadius: '9px',
              overflow: 'hidden',
              border: '1px solid var(--color-border)',
              background: 'rgba(15, 23, 42, 0.4)',
              cursor: 'zoom-in',
              flexShrink: 0,
            }}
          >
            <img
              src={src}
              alt={`Evidence photo ${idx + 1}`}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
            <span
              style={{
                position: 'absolute',
                bottom: '4px',
                right: '4px',
                width: '22px',
                height: '22px',
                borderRadius: '6px',
                background: 'rgba(15, 23, 42, 0.72)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ZoomIn size={12} />
            </span>
          </button>
        ))}
      </div>

      {lightboxSrc &&
        createPortal(
          <div
            onClick={() => setLightboxSrc(null)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 10050,
              background: 'rgba(2, 6, 23, 0.88)',
              backdropFilter: 'blur(6px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '24px',
            }}
          >
            <button
              type="button"
              onClick={() => setLightboxSrc(null)}
              title="Close preview"
              style={{
                position: 'fixed',
                top: '20px',
                right: '24px',
                width: '40px',
                height: '40px',
                borderRadius: '999px',
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(15, 23, 42, 0.85)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={20} />
            </button>
            <img
              src={lightboxSrc}
              alt="Enlarged attachment"
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: '92vw',
                maxHeight: '88vh',
                borderRadius: '12px',
                boxShadow: '0 24px 64px rgba(0, 0, 0, 0.65)',
                objectFit: 'contain',
              }}
            />
          </div>,
          document.body
        )}
    </div>
  );
}
