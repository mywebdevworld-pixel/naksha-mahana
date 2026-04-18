export const MAKTAB_NAMES = [
  'Malpora', 'Sonpah', 'Budibug', 'Astanpora', 'Chak Tengoo',
  'Hagerpora', 'Babapora', 'Tantraypora', 'Mustafa Nagar', 'Sofipora',
  'Maharajpora', 'Noripora A', 'Kulipora', 'Ahmadpora', 'Joharpora',
  'Agar Dangarpura', 'Noulari Malik Mohalla', 'Tulipora', 'Qumru', 'Hardu Panzu',
  'Gund Khwaja Qasim', 'Krali Dangarpura', 'Aarampora', 'Aechihama', 'Watamagam',
  'Malmuh', 'Iskandarpora', 'Tunjiharen', 'Wanihama', 'Yagipora',
  'Mir Mohalla Hagarpora', 'Noripora Jadeed', 'Malla Buchan', 'Khanpora',
  'Noripora Jafri Mohalla', 'Lahori Chak Bund Nara', 'Malik Mohalla Dangarpura',
  'Shippora', 'Aechihama Dangarpura', 'Kanterbug', 'Nussu',
  'Mohalla Saadat Ahmadpora', 'Kuchaypora', 'Ghome Ali Garh', 'Kanchatipora',
  'Haft Chinar', 'Panches', 'Mir Mohalla Gund', 'Amargarh Shalla Boni', 'Alamdarpora',
];

// Generate email from maktab name: "Malpora" => "malpora@nakshamahana.app"
export const maktabToEmail = (name) =>
  name.toLowerCase().replace(/\s+/g, '_') + '@nakshamahana.app';

// Default password pattern (admin can share with each maktab)
export const DEFAULT_PASSWORD = 'Maktab@1234';
