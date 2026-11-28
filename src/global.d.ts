import { IslandBridgeApi } from './shared/types';

declare global {
  interface Window {
    islandApi: IslandBridgeApi;
  }
}

export {};
