export interface EventItem {
  id: string;
  label: string;
  url: string;
}

export interface MerchItem {
  id: string;
  title: string;
  imageUrl: string;
}

export interface BandContent {
  events: EventItem[];
  merch: MerchItem[];
}
