import type { ListeningClip } from '@/types/dev-english';

/**
 * Real developers talking, streamed from the publisher (Changelog Media) and never copied here.
 * Text is adapted from their transcripts (CC BY-SA 4.0) and corrected against the audio.
 * Times were measured word by word. Gaps sit only in lines that two separate transcriptions agree on.
 */
export const installerClip: ListeningClip = {
  id: "installer",
  titleVi: "Viết trình cài đặt cho Windows",
  speaker: "Tess Rinearson",
  show: "Go Time #23",
  episodeUrl: "https://changelog.com/gotime/23",
  audioUrl: "https://cdn.changelog.com/uploads/gotime/23/go-time-23.mp3",
  kbps: 128,
  wordsPerMinute: 129,
  lines: [
    { start: 1685.90, end: 1692.90, text: "Go actually kind of saved my butt last week, in an unexpected way." },
    { start: 1693.22, end: 1696.70, text: "I was [[working on]] writing this Windows [[installer]]." },
    { start: 1697.42, end: 1707.04, text: "I'm not a Windows user normally. I have a lot of love for Microsoft, I interned there, but I'm not a Windows user in my current incarnation." },
    { start: 1707.16, end: 1710.30, text: "But [[it turns out]] a lot of financial services people are." },
    { start: 1710.28, end: 1722.58, text: "And so I was working on this installer that would basically take our Go binary and stick it in application files," },
    { start: 1722.53, end: 1727.68, text: "and give you [[a shortcut]] on your start menu and all those things." },
    { start: 1727.70, end: 1735.99, text: "And I was just struggling so much with this unfamiliar Windows installer system" },
    { start: 1735.92, end: 1745.48, text: "that what I ended up doing was writing another Go program that just shells out and does all the hard work." },
  ],
  gist: {
    options: [
      "Người kể làm xong trình cài đặt trong một buổi vì đã quen với Windows.",
      "Người kể làm trình cài đặt cho Windows, thấy quá khó nên viết thêm một chương trình Go để lo phần khó.",
      "Người kể bỏ trình cài đặt và nhờ người khác làm.",
    ],
    answer: 1,
  },
  glossary: [
    { term: "saved my butt", meaningVi: "cứu tôi một phen (suồng sã)" },
    { term: "interned", meaningVi: "đi thực tập" },
    { term: "in my current incarnation", meaningVi: "ở công việc hiện tại (nói vui)" },
    { term: "binary", meaningVi: "file chạy đã biên dịch" },
    { term: "shell out", meaningVi: "gọi một chương trình khác từ trong code" },
  ],
};

export const worksLocallyClip: ListeningClip = {
  id: "works-locally",
  titleVi: "Lỗi chỉ có trên production",
  speaker: "Nick Nisi",
  show: "JS Party #270",
  episodeUrl: "https://changelog.com/jsparty/270",
  audioUrl: "https://cdn.changelog.com/uploads/jsparty/270/js-party-270.mp3",
  kbps: 128,
  wordsPerMinute: 159,
  lines: [
    { start: 1824.38, end: 1829.12, text: "I was trying to think of mine, and I don't fully remember the specifics of it," },
    { start: 1829.07, end: 1831.46, text: "but it [[took me]] probably a good solid [[week]]." },
    { start: 1831.41, end: 1837.62, text: "And it was something as silly as just animations not working properly," },
    { start: 1837.57, end: 1842.70, text: "but it was not something that you could [[test]] locally, because it worked [[every time]] locally." },
    { start: 1842.74, end: 1844.26, text: "It was [[only out]] in production." },
    { start: 1845.06, end: 1849.84, text: "But this was in the golden age, I think, of JavaScript," },
    { start: 1849.79, end: 1856.42, text: "where we were using, this is a Dojo project, and so we would have been using AMD, or asynchronous module definitions," },
    { start: 1856.37, end: 1861.24, text: "which are effectively the same in production and development." },
    { start: 1861.36, end: 1868.40, text: "You build by just combining them all together, but otherwise they're all the same exact thing." },
  ],
  gist: {
    options: [
      "Người kể mất cả tuần để sửa một lỗi animation chỉ xảy ra trên production.",
      "Người kể sửa lỗi animation trong một giờ vì tái hiện được ngay trên máy.",
      "Trang web sập trên máy của người kể nhưng chạy tốt trên production.",
    ],
    answer: 0,
  },
  glossary: [
    { term: "a good solid week", meaningVi: "tròn cả một tuần" },
    { term: "out in production", meaningVi: "trên môi trường thật" },
    { term: "the golden age", meaningVi: "thời hoàng kim" },
    { term: "Dojo, AMD", meaningVi: "thư viện và cách chia module JavaScript đời cũ" },
    { term: "effectively", meaningVi: "trên thực tế là" },
  ],
};

export const hostNetworkingClip: ListeningClip = {
  id: "host-networking",
  titleVi: "Mất một ngày rưỡi vì cấu hình sai",
  speaker: "Erik St. Martin",
  show: "Go Time #29",
  episodeUrl: "https://changelog.com/gotime/29",
  audioUrl: "https://cdn.changelog.com/uploads/gotime/29/go-time-29.mp3",
  kbps: 128,
  wordsPerMinute: 172,
  lines: [
    { start: 2843.67, end: 2847.73, text: "I've done similar things though, too." },
    { start: 2847.68, end: 2853.97, text: "I was building a CNI plugin for Kubernetes, which is the container networking interface," },
    { start: 2853.92, end: 2860.53, text: "to basically control the networking interfaces that pop up in the container and their IPs and all that stuff." },
    { start: 2860.48, end: 2864.61, text: "And I couldn't figure out, for it was at least a day, maybe a day and a half," },
    { start: 2864.77, end: 2867.47, text: "why my CNI plugin was not [[getting called]]." },
    { start: 2867.35, end: 2870.87, text: "And [[I realized]] that I was [[using]] host networking," },
    { start: 2870.82, end: 2873.23, text: "and of course, host networking doesn't need to call it.", unclear: true },
    { start: 2874.63, end: 2875.97, text: "So yeah, that [[kind of]] sucked." },
    { start: 2876.03, end: 2877.81, text: "It's like, talk about some time wasted.", unclear: true },
  ],
  gist: {
    options: [
      "Plugin bị lỗi do đồng nghiệp sửa nhầm code.",
      "Người kể tìm ra lỗi ngay nhờ đọc log.",
      "Người kể mất một ngày rưỡi mới hiểu vì sao plugin không được gọi: đang dùng sai chế độ mạng.",
    ],
    answer: 2,
  },
  glossary: [
    { term: "CNI plugin", meaningVi: "plugin quản lý mạng cho container" },
    { term: "container networking interface", meaningVi: "chuẩn giao tiếp mạng của container" },
    { term: "pop up", meaningVi: "xuất hiện" },
    { term: "host networking", meaningVi: "container dùng chung mạng với máy chủ" },
    { term: "that kind of sucked", meaningVi: "chán thật (suồng sã)" },
  ],
};

export const forgotTheTaskClip: ListeningClip = {
  id: "forgot-the-task",
  titleVi: "Quên mất mình đang làm gì",
  speaker: "Divya Sasidharan",
  show: "JS Party #78",
  episodeUrl: "https://changelog.com/jsparty/78",
  audioUrl: "https://cdn.changelog.com/uploads/jsparty/78/js-party-78.mp3",
  kbps: 192,
  wordsPerMinute: 191,
  lines: [
    { start: 1963.22, end: 1967.20, text: "And that actually happened, like, was it yesterday? It might have been yesterday." },
    { start: 1967.14, end: 1973.50, text: "I was trying to figure out like [[an issue]] that I was having with a [[specific]] tool," },
    { start: 1973.42, end: 1983.01, text: "and then I ended up not being sure how to, like, I didn't want to pull down the GitHub repo for that specific module and then work on it," },
    { start: 1982.94, end: 1986.77, text: "and then try to link it to the local one to [[see if]] it [[worked]]." },
    { start: 1986.72, end: 1991.61, text: "So I pretty much went into the node modules, into the folder, into like the actual thing," },
    { start: 1991.58, end: 1993.84, text: "and then tried to [[make changes]]." },
    { start: 1993.79, end: 1997.68, text: "And then I was like, wait, what was I even [[working on]]?" },
  ],
  gist: {
    options: [
      "Người kể mở issue trên GitHub và chờ tác giả công cụ sửa.",
      "Người kể đang tìm lỗi của một công cụ, sửa thẳng trong node_modules rồi quên mất việc ban đầu.",
      "Người kể sửa xong công cụ rồi gửi PR cho team.",
    ],
    answer: 1,
  },
  glossary: [
    { term: "pull down the repo", meaningVi: "tải repo về máy" },
    { term: "link it to the local one", meaningVi: "nối package với bản trên máy" },
    { term: "node modules", meaningVi: "thư mục node_modules" },
    { term: "the actual thing", meaningVi: "chính cái đó" },
  ],
};

export const grayBackgroundClip: ListeningClip = {
  id: "grey-background",
  titleVi: "\"Sao bạn lại thêm màu nền này?\"",
  speaker: "Nick Nisi",
  show: "JS Party #181",
  episodeUrl: "https://changelog.com/jsparty/181",
  audioUrl: "https://cdn.changelog.com/uploads/jsparty/181/js-party-181.mp3",
  kbps: 128,
  wordsPerMinute: 211,
  lines: [
    { start: 1656.12, end: 1661.62, text: "I'm just thinking of a very specific example of where this kind of testing would have saved me in the past." },
    { start: 1661.58, end: 1668.04, text: "And I was working on a component, or like a kind of a composite component, that had a lot of different pieces to it." },
    { start: 1668.02, end: 1674.22, text: "And I [[ended up]] adding a very subtle gray [[background]] to one piece of that." },
    { start: 1674.58, end: 1679.32, text: "And I pushed it up, and then others on [[the team]] were like, hey, why'd you [[add]] this background to it?" },
    { start: 1679.20, end: 1681.12, text: "And I'm like, I didn't." },
    { start: 1681.07, end: 1688.34, text: "Because looking on my monitor, which was admittedly not the best, it couldn't distinguish that from just like the regular white." },
    { start: 1688.22, end: 1691.54, text: "And so I'm like staring at it and I'm just like, I [[cannot see]] that." },
    { start: 1691.44, end: 1696.20, text: "But I feel like a visual regression would have been able to easily point that out to me." },
  ],
  gist: {
    options: [
      "Người kể lỡ thêm nền xám, nhìn trên màn hình của mình không ra, nhưng đồng đội thì thấy.",
      "Người kể cố ý thêm nền xám theo yêu cầu của designer.",
      "Đồng đội không thấy nền xám nên người kể phải chụp màn hình.",
    ],
    answer: 0,
  },
  glossary: [
    { term: "subtle", meaningVi: "nhẹ, khó nhận ra" },
    { term: "composite component", meaningVi: "component ghép từ nhiều phần" },
    { term: "push it up", meaningVi: "đẩy code lên" },
    { term: "why'd you", meaningVi: "viết tắt của \"why did you\"" },
    { term: "admittedly", meaningVi: "phải thừa nhận là" },
    { term: "visual regression", meaningVi: "test so ảnh giao diện để phát hiện thay đổi ngoài ý muốn" },
    { term: "point that out", meaningVi: "chỉ ra điều đó" },
  ],
};
