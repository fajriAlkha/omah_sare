export type Room = {
  id: number;
  room_number: string;
  room_type: string;
  name: string;
  description: string;
  nightly_price: number;
  capacity: number;
  bed_label: string;
  size_sqm: number;
  image_url: string;
  amenities: string[];
  available: boolean;
};

export type Reservation = {
  id: number;
  reservation_code: string;
  guest_name: string;
  email: string;
  phone: string;
  guests: number;
  checkin_date: string;
  checkout_date: string;
  nights: number;
  total_price: number;
  status: string;
  payment_method: string;
  created_at: string;
  room_name?: string;
  room_number?: string;
  image_url?: string;
};
