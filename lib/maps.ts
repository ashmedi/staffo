import { Linking } from 'react-native';

/** A standard maps link for an address: opens the maps app, or the browser. */
export const mapsUrl = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

export async function openInMaps(address: string): Promise<void> {
  await Linking.openURL(mapsUrl(address));
}
