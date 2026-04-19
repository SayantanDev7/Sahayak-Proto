/**
 * Strict document size limits (in KB) for various government schemes.
 * These are used by the SmartStepper to automatically compress images
 * or warn users about large PDFs.
 */
export const SCHEME_REQUIREMENTS = {
  // Central Schemes
  "PM-YASASVI": {
    "photo": 50,
    "aadhar": 200,
    "income": 300,
    "marksheet": 500,
    "generic": 500
  },
  "PM-USP Scholarship": {
    "photo": 50,
    "aadhar": 200,
    "income": 300,
    "marksheet": 500,
    "generic": 500
  },
  "Post-Matric Scholarship": {
    "photo": 100,
    "aadhar": 300,
    "generic": 500
  },
  
  // State Schemes (Example: Bihar)
  "Bihar Student Credit Card": {
    "photo": 50,
    "aadhar": 200,
    "bank_passbook": 500,
    "income": 200,
    "marksheet": 500,
    "generic": 500
  },
  
  // Generic Mapping for document types if scheme is not found
  "DEFAULT": {
    "photo": 100,
    "aadhar": 200,
    "income": 300,
    "generic": 500
  }
};

/**
 * Returns the target size in KB for a document type under a specific scheme.
 */
export const getTargetSize = (schemeName, docId) => {
  const scheme = SCHEME_REQUIREMENTS[schemeName] || SCHEME_REQUIREMENTS["DEFAULT"];
  
  // Try to match specific docId or keyword in label
  const key = Object.keys(scheme).find(k => 
    docId?.toLowerCase().includes(k)
  ) || "generic";
  
  return scheme[key];
};
