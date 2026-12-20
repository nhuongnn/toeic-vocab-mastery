import type { ListeningClip } from '@/types/dev-english';

/**
 * Real developers talking, streamed from the publisher (Changelog Media) and never copied here.
 * Text is adapted from their transcripts (CC BY-SA 4.0) and corrected against the audio. Gaps sit only
 * in lines where the transcript and a speech recogniser agree. Days 2 and 3 have no clip: the fitting
 * passages we measured were all above 200 words per minute, far too fast after dialogues of about 140.
 */
export const waitingForFirefoxClip: ListeningClip = {
  id: 'waiting-for-firefox',
  titleVi: 'Chờ Firefox rồi mới ra mắt',
  speaker: 'Zeno Rocha',
  show: 'The Changelog #248',
  episodeUrl: 'https://changelog.com/podcast/248',
  audioUrl: 'https://cdn.changelog.com/uploads/podcast/248/the-changelog-248.mp3',
  kbps: 128,
  wordsPerMinute: 160,
  lines: [
    { start: 2243.02, end: 2245.76, text: 'So I built it and then I waited.' },
    { start: 2245.90, end: 2250.46, text: 'So I was [[waiting until]] Firefox would release that feature as well,' },
    { start: 2250.46, end: 2256.42, text: 'and I knew Firefox was [[going to]] release, because I was like tracking comments on blog posts.' },
    { start: 2256.42, end: 2262.52, text: "So I noticed some developers saying that, oh, this is on the other Firefox, it's on beta," },
    { start: 2263.28, end: 2268.34, text: 'and they talked about when they were going to release [[the stable]] version.' },
    { start: 2268.74, end: 2272.54, text: 'So I was tracking that, so when they released Firefox,' },
    { start: 2272.58, end: 2278.90, text: 'I think I waited like [[a few days]] until people would upgrade, and then I released the project.' },
  ],
  gist: {
    options: [
      'Người kể ra mắt ngay khi code xong, rồi mới phát hiện Firefox không chạy được.',
      'Người kể làm xong, chờ Firefox hỗ trợ và chờ người dùng nâng cấp, rồi mới ra mắt.',
      'Người kể nhờ team Firefox viết giúp một tính năng.',
    ],
    answer: 1,
  },
  glossary: [
    { term: 'as well', meaningVi: 'cũng vậy' },
    { term: 'track', meaningVi: 'theo dõi' },
    { term: 'on beta', meaningVi: 'đang ở bản thử nghiệm' },
    { term: 'the stable version', meaningVi: 'bản chính thức, ổn định' },
  ],
};

export const firstOpenSourcePrClip: ListeningClip = {
  id: 'first-open-source-pr',
  titleVi: 'PR open source đầu tiên',
  speaker: 'Preston Thorpe',
  show: 'The Changelog #642',
  episodeUrl: 'https://changelog.com/podcast/642',
  audioUrl: 'https://cdn.changelog.com/uploads/podcast/642/the-changelog-642.mp3',
  kbps: 192,
  wordsPerMinute: 121,
  lines: [
    { start: 3736.86, end: 3743.56, text: 'But that was my first like commit. [[That was my]] first PR, open source PR.' },
    { start: 3744.52, end: 3749.40, text: "And that was like, must've been beginning of '23." },
    { start: 3752.00, end: 3755.66, text: "Or yeah, I think so, beginning of '23." },
    { start: 3755.98, end: 3763.68, text: 'And I like screenshotted [[the whole]] process, and wrote this like [[big proposal]],' },
    { start: 3763.68, end: 3767.94, text: 'and like put the screenshots in there of like, this is like what it is.' },
    { start: 3768.32, end: 3769.95, text: 'This is [[the code]] I wrote.' },
  ],
  gist: {
    options: [
      'Người kể gửi PR đầu tiên kèm ảnh chụp màn hình và một bản đề xuất dài.',
      'Người kể bị từ chối PR đầu tiên vì quên giải thích.',
      'Người kể review PR đầu tiên của một người mới.',
    ],
    answer: 0,
  },
  glossary: [
    { term: "must've been", meaningVi: 'chắc là, hẳn là (nói về chuyện đã qua)' },
    { term: 'screenshot', meaningVi: 'chụp màn hình, ở đây dùng như động từ' },
    { term: 'proposal', meaningVi: 'bản đề xuất' },
  ],
};

export const firstVersionClip: ListeningClip = {
  id: 'first-version',
  titleVi: 'Một năm mới ra bản đầu tiên',
  speaker: 'Sugu Sougoumarane',
  show: 'The Changelog #651',
  episodeUrl: 'https://changelog.com/podcast/651',
  audioUrl: 'https://cdn.changelog.com/uploads/podcast/651/the-changelog-651.mp3',
  kbps: 192,
  wordsPerMinute: 157,
  lines: [
    { start: 704.72, end: 708.70, text: 'Because it felt like what we were doing now was a losing battle.' },
    { start: 708.74, end: 713.24, text: 'It was like whatever we were doing, things were getting [[worse by the]] day.' },
    { start: 714.16, end: 716.40, text: "And that's how Vitess was born." },
    { start: 716.80, end: 723.15, text: 'And we wrote code for [[about a year]], actually.' },
    { start: 723.16, end: 725.94, text: 'It [[took us]] about a year to launch the first version.' },
    { start: 726.62, end: 730.24, text: 'And the first version that we launched was just a connection pooler,' },
    { start: 730.24, end: 735.10, text: 'which was actually [[the biggest]] problem we were having with MySQL at that time.' },
  ],
  gist: {
    options: [
      'Team viết xong bản đầu trong vài ngày nên có nhiều lỗi.',
      'Team bỏ MySQL vì càng ngày càng tệ.',
      'Mọi thứ ngày một tệ nên team viết Vitess, mất khoảng một năm mới ra bản đầu.',
    ],
    answer: 2,
  },
  glossary: [
    { term: 'a losing battle', meaningVi: 'cố mấy cũng không thắng nổi' },
    { term: 'worse by the day', meaningVi: 'mỗi ngày một tệ hơn' },
    { term: 'Vitess', meaningVi: 'hệ thống giúp MySQL chạy ở quy mô lớn' },
    { term: 'connection pooler', meaningVi: 'phần gom và dùng lại các kết nối tới database' },
  ],
};
