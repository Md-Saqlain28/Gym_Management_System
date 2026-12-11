/**
 * Downloads 4 royalty-free gym photos from Unsplash and saves them as
 * greyscale-ready optimised WebP files in frontend/public/bg/ (under 200 KB each).
 *
 * Usage: node scripts/optimise-images.js
 */
const fs = require('fs');
const path = require('path');
const https = require('https');

const IMAGES = [
  {
    name: 'gym-1.webp',
    url: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1600&q=55&fm=webp',
  },
  {
    name: 'gym-2.webp',
    url: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1440&q=45&fm=webp',
  },
  {
    name: 'gym-3.webp',
    url: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=1600&q=60&fm=webp',
  },
  {
    name: 'gym-4.webp',
    url: 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?auto=format&fit=crop&w=1600&q=50&fm=webp',
  },
];

const outDir = path.resolve(__dirname, '../frontend/public/bg');
fs.mkdirSync(outDir, { recursive: true });

function download(url, dest) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return download(res.headers.location, dest).then(resolve, reject);
        }
        if (res.statusCode !== 200) {
          return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        }
        const file = fs.createWriteStream(dest);
        res.pipe(file);
        file.on('finish', () => file.close(resolve));
        file.on('error', reject);
      })
      .on('error', reject);
  });
}

(async () => {
  for (const img of IMAGES) {
    const dest = path.join(outDir, img.name);
    await download(img.url, dest);
    const kb = Math.round(fs.statSync(dest).size / 1024);
    console.log(`Saved ${img.name} (${kb} KB)`);
  }
})();
