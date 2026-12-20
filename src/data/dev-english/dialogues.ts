import type { DialogueSpeaker, ListeningDialogue } from '@/types/dev-english';

/**
 * Short conversations written for this app, on the same topics as the week's podcast clips.
 * The gaps often hide small words (was, the, is), because those are the ones learners miss.
 */
const SAM: DialogueSpeaker = { name: 'Sam', accent: 'en-US' };
const EMMA: DialogueSpeaker = { name: 'Emma', accent: 'en-GB' };
const LIAM: DialogueSpeaker = { name: 'Liam', accent: 'en-AU' };

export const yesterdayDialogue: ListeningDialogue = {
  titleVi: 'Emma hỏi Sam hôm qua làm gì',
  speakers: [EMMA, SAM],
  lines: [
    { speaker: 0, text: 'Morning, Sam. What did you do yesterday?', vi: 'Chào Sam. Hôm qua bạn làm gì?' },
    { speaker: 1, text: 'I [[was working on]] the Windows installer.', vi: 'Tôi làm trình cài đặt cho Windows.' },
    { speaker: 0, text: 'How did it go?', vi: 'Việc đó thế nào?' },
    { speaker: 1, text: "It was hard. I'm [[not familiar]] with Windows.", vi: 'Khó lắm. Tôi không rành về Windows.' },
    { speaker: 0, text: 'Did you get it working?', vi: 'Bạn có làm cho nó chạy được không?' },
    { speaker: 1, text: 'Yes, but I [[spent most of]] the day on it.', vi: 'Có, nhưng tôi mất gần cả ngày.' },
    { speaker: 0, text: "Nice work. What's next?", vi: 'Tốt lắm. Tiếp theo là gì?' },
    { speaker: 1, text: 'I just need to wrap up [[the docs]] today.', vi: 'Hôm nay tôi chỉ cần viết nốt tài liệu.' },
  ],
  gist: {
    options: [
      'Sam chưa làm được trình cài đặt và nhờ Emma giúp.',
      'Sam đã làm xong trình cài đặt, hôm nay chỉ còn viết tài liệu.',
      'Hôm qua Sam nghỉ, hôm nay mới bắt đầu làm trình cài đặt.',
    ],
    answer: 1,
  },
};

export const productionBugDialogue: ListeningDialogue = {
  titleVi: 'Trang đăng nhập bị lỗi',
  speakers: [SAM, EMMA],
  lines: [
    { speaker: 0, text: 'Hey, the login page is broken.', vi: 'Này, trang đăng nhập bị hỏng rồi.' },
    { speaker: 1, text: 'Really? It [[works fine]] on my machine.', vi: 'Thật à? Trên máy tôi nó chạy bình thường.' },
    { speaker: 0, text: 'It [[only happens]] in production.', vi: 'Nó chỉ xảy ra trên production.' },
    { speaker: 1, text: 'Can you reproduce it?', vi: 'Bạn tái hiện được không?' },
    { speaker: 0, text: 'Yes. It crashes [[every time]] I open Firefox.', vi: 'Được. Lần nào mở Firefox nó cũng sập.' },
    { speaker: 1, text: "Okay. Let's roll back first.", vi: 'Được rồi. Mình quay về bản cũ trước đã.' },
    { speaker: 0, text: "Good idea. Then I'll [[look into it]].", vi: 'Ý hay. Rồi tôi sẽ xem nguyên nhân.' },
    { speaker: 1, text: "Thanks. Tell me when [[it's fixed]].", vi: 'Cảm ơn. Sửa xong thì báo tôi nhé.' },
  ],
  gist: {
    options: [
      'Lỗi chỉ có trên production, hai người quay về bản cũ rồi mới tìm nguyên nhân.',
      'Lỗi có trên mọi máy, và Emma đã sửa xong.',
      'Sam không tái hiện được lỗi nên bỏ qua.',
    ],
    answer: 0,
  },
};

export const pluginStoryDialogue: ListeningDialogue = {
  titleVi: 'Vì sao plugin không chạy',
  speakers: [EMMA, SAM],
  lines: [
    { speaker: 0, text: 'You were stuck on that plugin. What happened?', vi: 'Bạn bị kẹt ở plugin đó. Chuyện gì vậy?' },
    { speaker: 1, text: "It [[wasn't getting]] called, and I didn't know why.", vi: 'Nó không được gọi, mà tôi không biết vì sao.' },
    { speaker: 0, text: 'How long did it take?', vi: 'Mất bao lâu?' },
    { speaker: 1, text: '[[At least]] a day. Maybe [[a day and a half]].', vi: 'Ít nhất một ngày. Có lẽ một ngày rưỡi.' },
    { speaker: 0, text: 'So what [[was the]] root cause?', vi: 'Vậy nguyên nhân gốc là gì?' },
    { speaker: 1, text: 'I was using [[the wrong]] config.', vi: 'Tôi dùng sai cấu hình.' },
    { speaker: 0, text: 'How did you find it?', vi: 'Bạn tìm ra bằng cách nào?' },
    { speaker: 1, text: 'I narrowed it down to the network settings.', vi: 'Tôi khoanh vùng dần tới phần cài đặt mạng.' },
  ],
  gist: {
    options: [
      'Plugin có lỗi trong code, Emma tìm ra giúp Sam.',
      'Sam chưa tìm ra nguyên nhân, và còn cần một ngày rưỡi.',
      'Sam mất hơn một ngày mới biết mình dùng sai cấu hình.',
    ],
    answer: 2,
  },
};

export const sharedToolDialogue: ListeningDialogue = {
  titleVi: 'Liam hỏi bao giờ xong',
  speakers: [LIAM, SAM],
  lines: [
    { speaker: 0, text: 'Hi Sam. Is the shared tool ready?', vi: 'Chào Sam. Công cụ dùng chung xong chưa?' },
    { speaker: 1, text: 'Not yet. I [[got sidetracked]] yesterday.', vi: 'Chưa. Hôm qua tôi bị cuốn sang việc khác.' },
    { speaker: 0, text: 'No worries. What happened?', vi: 'Không sao. Có chuyện gì vậy?' },
    { speaker: 1, text: 'There [[was an issue]] in production.', vi: 'Có một sự cố trên production.' },
    { speaker: 0, text: 'When will the tool [[be ready]]?', vi: 'Khi nào công cụ xong?' },
    { speaker: 1, text: 'It [[should be done]] by Friday.', vi: 'Dự kiến muộn nhất thứ Sáu là xong.' },
    { speaker: 0, text: 'Great. Can I test it before that?', vi: 'Tốt quá. Tôi thử trước được không?' },
    { speaker: 1, text: 'Sure. Pull down my branch and [[see if it]] works.', vi: 'Được. Kéo nhánh của tôi về rồi xem có chạy không.' },
  ],
  gist: {
    options: [
      'Công cụ đã xong, Liam có thể dùng ngay hôm nay.',
      'Công cụ chậm vì một sự cố, dự kiến muộn nhất thứ Sáu là xong.',
      'Liam sẽ làm nốt công cụ thay cho Sam.',
    ],
    answer: 1,
  },
};

export const reviewDialogue: ListeningDialogue = {
  titleVi: 'Emma xem PR của Sam',
  speakers: [EMMA, SAM],
  lines: [
    { speaker: 0, text: 'Hey Sam, why did you add this gray background?', vi: 'Này Sam, sao bạn lại thêm nền xám này?' },
    { speaker: 1, text: "I didn't. [[Which file]] is it in?", vi: 'Tôi có thêm đâu. Nó ở file nào?' },
    { speaker: 0, text: 'The card component. Can you see it?', vi: 'Component card. Bạn thấy không?' },
    { speaker: 1, text: "No, I can't see it [[on my monitor]].", vi: 'Không, trên màn hình của tôi không thấy.' },
    { speaker: 0, text: "It's very light. Maybe you forgot to remove it.", vi: 'Nó rất nhạt. Có thể bạn quên xóa.' },
    { speaker: 1, text: "Oh, you're right. I [[was testing]] the layout.", vi: 'À, đúng rồi. Lúc đó tôi đang thử bố cục.' },
    { speaker: 0, text: 'No problem. Is [[the rest of]] the PR ready?', vi: 'Không sao. Phần còn lại của PR xong chưa?' },
    { speaker: 1, text: 'Almost. One test [[is still failing]].', vi: 'Gần xong. Còn một test vẫn rớt.' },
    { speaker: 0, text: "Okay. I'll review it after lunch.", vi: 'Được. Ăn trưa xong tôi sẽ review.' },
  ],
  gist: {
    options: [
      'Sam quên xóa một nền xám dùng để thử, và PR còn một test rớt.',
      'Emma không thấy nền xám nên nhờ Sam thêm vào.',
      'PR đã xong hết và được merge sau bữa trưa.',
    ],
    answer: 0,
  },
};
