import imageCompression from 'browser-image-compression';
import { PDFDocument } from 'pdf-lib';

/**
 * Converts a Blob to an ArrayBuffer.
 */
const blobToArrayBuffer = (blob) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsArrayBuffer(blob);
  });
};

/**
 * Converts an Image Blob to a PDF File using pdf-lib.
 * @param {Blob} imageBlob 
 * @param {string} originalName 
 */
const convertImageToPdf = async (imageBlob, originalName = 'document') => {
  const pdfDoc = await PDFDocument.create();
  const imageBytes = await blobToArrayBuffer(imageBlob);
  
  let image;
  if (imageBlob.type === 'image/jpeg' || imageBlob.type === 'image/jpg') {
    image = await pdfDoc.embedJpg(imageBytes);
  } else if (imageBlob.type === 'image/png') {
    image = await pdfDoc.embedPng(imageBytes);
  } else {
    throw new Error(`Unsupported image format: ${imageBlob.type}`);
  }

  const page = pdfDoc.addPage([image.width, image.height]);
  page.drawImage(image, {
    x: 0,
    y: 0,
    width: image.width,
    height: image.height,
  });

  const pdfBytes = await pdfDoc.save();
  
  const baseName = originalName.split('.')[0] || 'document';
  return new File([pdfBytes], `${baseName}_optimized.pdf`, { type: 'application/pdf' });
};

/**
 * Compresses a document (image or PDF) to meet a target size limit.
 * Guaranteed to try multiple passes with increasing aggressiveness.
 */
export async function compressDocument(file, targetSizeKB, targetFormat = 'PDF', onProgress = () => {}) {
  const originalSizeBytes = file.size;
  const targetSizeBytes = targetSizeKB * 1024;
  const originalName = file.name || 'document';

  // --- IMAGE HANDLING ---
  if (file.type.startsWith('image/')) {
    try {
      let compressed = file;
      
      // Configuration for iterative compression passes
      // We start with high quality and gradually drop to ensure target is reached
      const passes = [
        { quality: 0.8, size: 1920, progress: [0, 30] },
        { quality: 0.6, size: 1600, progress: [30, 50] },
        { quality: 0.4, size: 1280, progress: [50, 70] },
        { quality: 0.2, size: 1000, progress: [70, 85] }
      ];

      for (let i = 0; i < passes.length; i++) {
        const pass = passes[i];
        
        // We add a safety buffer (aiming for 10% less than target) to avoid floating point issues
        const passTargetBytes = targetSizeBytes * 0.9;

        if (compressed.size > passTargetBytes) {
          const options = {
            maxSizeMB: (targetSizeKB * 0.92) / 1024, // Aim for slightly under to be safe
            maxWidthOrHeight: pass.size,
            useWebWorker: true,
            initialQuality: pass.quality,
            onProgress: (p) => onProgress(pass.progress[0] + p * (pass.progress[1] - pass.progress[0]) / 100),
          };
          
          compressed = await imageCompression(compressed, options);
        } else {
          onProgress(pass.progress[1]);
        }
      }

      // Final Check: If STILL over target, do an aggressive "Brute Force" pass
      if (compressed.size > targetSizeBytes) {
        const bruteOptions = {
          maxSizeMB: (targetSizeKB * 0.85) / 1024,
          maxWidthOrHeight: 800, // Reasonable min size for a document
          useWebWorker: true,
          initialQuality: 0.1,
          onProgress: (p) => onProgress(85 + p * 5 / 100),
        };
        compressed = await imageCompression(compressed, bruteOptions);
      }

      let finalFile = compressed;
      let finalFormat = compressed.type.split('/')[1]?.toUpperCase() || 'JPG';

      if (!(finalFile instanceof File)) {
        const baseName = originalName.split('.')[0];
        finalFile = new File([finalFile], `${baseName}_optimized.${finalFile.type.split('/')[1]}`, { type: finalFile.type });
      }

      if (targetFormat.toUpperCase() === 'PDF') {
        onProgress(92);
        // Image-to-PDF conversion can add ~10% overhead, so the compression above
        // should have aimed for 0.85-0.9 of the target size.
        finalFile = await convertImageToPdf(finalFile, originalName);
        finalFormat = 'PDF';
      }

      onProgress(100);

      return {
        file: finalFile,
        originalSizeBytes,
        finalSizeBytes: finalFile.size,
        sizeOk: finalFile.size <= targetSizeBytes,
        format: finalFormat,
      };
    } catch (error) {
      console.error('Image processing failed:', error);
      onProgress(100);
      return {
        file,
        originalSizeBytes,
        finalSizeBytes: file.size,
        sizeOk: file.size <= targetSizeBytes,
        format: file.type.split('/')[1]?.toUpperCase() || 'UNKNOWN',
      };
    }
  }

  // --- PDF HANDLING --- (Currently Passthrough)
  if (file.type === 'application/pdf') {
    onProgress(100);
    return {
      file,
      originalSizeBytes,
      finalSizeBytes: file.size,
      sizeOk: file.size <= targetSizeBytes,
      format: 'PDF',
    };
  }

  // --- FALLBACK ---
  onProgress(100);
  return {
    file,
    originalSizeBytes,
    finalSizeBytes: file.size,
    sizeOk: file.size <= targetSizeBytes,
    format: file.type.split('/')[1]?.toUpperCase() || 'UNKNOWN',
  };
}

/**
 * Formats bytes into a human-readable string.
 */
export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
