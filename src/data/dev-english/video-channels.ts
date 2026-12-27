export interface VideoChannel {
  id: string;
  name: string;
  handle: string;
  noteVi: string;
}

/** The ids come from each channel page. Feeds are only fetched for channels listed here. */
export const videoChannels: VideoChannel[] = [
  { id: 'UCZgt6AzoyjslHTC9dz0UoTw', name: 'ByteByteGo', handle: 'ByteByteGo', noteVi: 'Thiết kế hệ thống, video ngắn có hình minh họa' },
  { id: 'UCc98QQw1D-y38wg6mO3w4MQ', name: 'Dan Vega', handle: 'danvega', noteVi: 'Spring và Java, vừa nói vừa viết code' },
  { id: 'UCYt1sfh5464XaDBH0oH_o7Q', name: 'Java Brains', handle: 'Java.Brains', noteVi: 'Java, giải thích từng bước, giọng Ấn Độ' },
  { id: 'UC2KfmYEM4KCuA1ZurravgYw', name: 'Amigoscode', handle: 'amigoscode', noteVi: 'Java, Spring, DevOps, giọng Anh' },
  { id: 'UCyU5wkjgQYGRB0hIHMwm2Sg', name: 'Syntax', handle: 'syntaxfm', noteVi: 'Hai dev web trò chuyện, nhiều câu nói đời thường' },
  { id: 'UCsBjURrPoezykLs9EqgamOA', name: 'Fireship', handle: 'Fireship', noteVi: 'Tin công nghệ, nói rất nhanh, nhiều câu đùa' },
];
