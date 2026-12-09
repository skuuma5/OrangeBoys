import { vidlinkProvider } from "../providers/vidlink";
import { vixsrcProvider } from "../providers/vixsrc";
import {
  lightProvider,
  nebulaProvider,
  polarisProvider,
  siriusProvider,
} from "../providers/wing";
import type { MediaType, PlayerProvider } from "../types";

/**
 * Independent provider registry.
 */
const registeredProviders: PlayerProvider[] = [
  vixsrcProvider,
  vidlinkProvider,
  lightProvider,
  nebulaProvider,
  siriusProvider,
  polarisProvider,
];

export function registerProvider(provider: PlayerProvider): void {
  if (registeredProviders.some((p) => p.id === provider.id)) {
    throw new Error(`Duplicate provider id: ${provider.id}`);
  }
  registeredProviders.push(provider);
}

export function getAllProviders(): readonly PlayerProvider[] {
  return registeredProviders;
}

export function getEnabledProvidersForType(type: MediaType): PlayerProvider[] {
  return registeredProviders.filter(
    (p) =>
      p.status === "enabled" &&
      p.supportedTypes.includes(type) &&
      (type === "movie" ? p.supportsMovies : p.supportsTV)
  );
}
