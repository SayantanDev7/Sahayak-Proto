/**
 * Generates a 'government-ready' filename for verified documents.
 * Format: [SchemeID]_[DocName]_[UserName]_Verified.ext
 * 
 * @param {string} originalName - The original file name (used for extension fallback)
 * @param {string} schemeId - The technical ID of the scheme (e.g., CEN-EDU-01)
 * @param {string} userName - The name of the user
 * @param {string} docLabel - The label of the document (e.g., Aadhaar Card)
 * @param {string} [targetFormat] - The target format from scheme reqs (e.g., 'PDF', 'JPG')
 * @returns {string} - The formatted verified filename
 */
export function getVerifiedFileName(originalName, schemeId, userName, docLabel, targetFormat) {
  // Determine extension: use targetFormat if provided, otherwise fallback to original
  let extension;
  if (targetFormat) {
    extension = targetFormat.toLowerCase();
    if (extension === 'jpg') extension = 'jpg';
    if (extension === 'jpeg') extension = 'jpg';
  } else {
    extension = originalName.split('.').pop().toLowerCase();
  }

  const cleanSchemeId = (schemeId || 'SAHAYAK').replace(/[\s\-]+/g, '_').toUpperCase();
  const cleanDocLabel = (docLabel || 'DOC').replace(/[\s\-]+/g, '_').toUpperCase();
  const cleanUserName = (userName || 'CITIZEN').replace(/[\s\-]+/g, '_').toUpperCase();
  
  return `${cleanSchemeId}_${cleanDocLabel}_${cleanUserName}_Verified.${extension}`;
}
