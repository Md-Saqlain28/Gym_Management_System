import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export default function QRDisplay({ value, size = 240 }) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    if (!value) return;
    QRCode.toDataURL(value, { width: size, margin: 2 })
      .then(setDataUrl)
      .catch(() => setDataUrl(''));
  }, [value, size]);

  if (!value) return null;
  if (!dataUrl) return <p style={{ color: 'var(--muted)' }}>Generating QR...</p>;

  return <img src={dataUrl} alt="QR Code" style={{ width: size, height: size, maxWidth: '100%' }} />;
}
