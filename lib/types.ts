export type Sighting = {
  id: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  pigeon_count: number;
  notes: string;
  observed_at: string;
  created_at: string;
};
export type Position = { latitude: number; longitude: number; accuracy: number; timestamp: number };
export type Filter = 'all' | 'today' | 'week';
