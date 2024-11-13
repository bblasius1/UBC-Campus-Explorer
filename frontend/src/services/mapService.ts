// Import necessary types

// Sample utility or service function
export const fetchData = async (url: string): Promise<any> => {
    try {
      const response = await fetch(url);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching data:', error);
      throw error;
    }
  };
  
  // A sample utility function that performs a specific task
  export const calculateDistance = (start: { lat: number; lng: number }, end: { lat: number; lng: number }): number => {
    // Basic Haversine formula for distance between two lat/lng points
    const R = 6371; // Radius of Earth in kilometers
    const dLat = (end.lat - start.lat) * (Math.PI / 180);
    const dLng = (end.lng - start.lng) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(start.lat * (Math.PI / 180)) * Math.cos(end.lat * (Math.PI / 180)) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // Distance in kilometers
  };