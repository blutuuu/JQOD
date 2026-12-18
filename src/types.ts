export interface EventItem {
  id: string;
  label: string;
  url: string;
}

export interface MerchItem {
  id: string;
  title: string;
  imageUrl: string;
  cropX?: number;
  cropY?: number;
  cropZoom?: number;
}

export interface VideoItem {
  id: string;
  url: string;
}

export interface BandContent {
  events: EventItem[];
  merch: MerchItem[];
  videos?: VideoItem[];
  email?: string;
  contact?: string;
}
