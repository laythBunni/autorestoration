// Utility Functions

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
};

export const formatDate = (dateString: string): string => {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const getConditionColor = (condition: string): string => {
  switch (condition) {
    case 'good':
      return '#10b981'; // green
    case 'renovate':
      return '#f59e0b'; // amber
    case 'replace':
      return '#ef4444'; // red
    default:
      return '#6b7280'; // gray
  }
};

export const getStatusColor = (status: string): string => {
  switch (status) {
    case 'removed':
      return '#8b5cf6'; // purple
    case 'stored':
      return '#3b82f6'; // blue
    case 'renovated':
      return '#10b981'; // green
    case 'installed':
      return '#059669'; // emerald
    default:
      return '#6b7280'; // gray
  }
};

export const convertImageToBase64 = async (uri: string): Promise<string> => {
  try {
    const response = await fetch(uri);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error('Error converting image to base64:', error);
    throw error;
  }
};

export const generateQRCodeDataURL = (text: string): string => {
  // In production, use a proper QR code library
  // For now, return a placeholder
  return `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><text x='50%' y='50%' text-anchor='middle' dy='.3em'>${text}</text></svg>`;
};
