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

export interface BandContent {
  events: EventItem[];
  merch: MerchItem[];
  contact?: string;
}
