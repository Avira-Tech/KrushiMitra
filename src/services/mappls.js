const MAPPLS_API_KEY = 'YOUR_API_KEY_HERE';

export const geocodeAddress = async (address) => {
  // Return null if key is not configured
  if (!MAPPLS_API_KEY || MAPPLS_API_KEY === 'YOUR_API_KEY_HERE') return null;

  try {
    const res = await fetch(
      `https://apis.mappls.com/advancedmaps/v1/${MAPPLS_API_KEY}/geo_code?addr=${encodeURIComponent(address)}`,
    );

    if (!res.ok) return null;

    const data = await res.json();

    if (data?.results?.length > 0) {
      return {
        lat: data.results[0].lat,
        lng: data.results[0].lng,
      };
    }

    return null;
  } catch (err) {
    console.log('Mappls geocode error:', err.message);
    return null;
  }
};
