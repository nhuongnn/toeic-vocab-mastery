export interface PodcastShow {
  /** First part of the ids of its episodes. */
  id: string;
  name: string;
  noteVi: string;
  feed: string;
  site: string;
  /** Shown on the lock screen. */
  cover: string;
  /** Shows that have ended are left out of the list of the newest episodes. */
  ended?: true;
}

const changelog = (id: string, name: string, cover: string, noteVi: string, ended?: true): PodcastShow => ({
  id,
  name,
  noteVi,
  feed: `https://changelog.com/${id === 'podcast' ? 'interviews' : id}/feed`,
  site: `https://changelog.com/${id === 'podcast' ? 'interviews' : id}`,
  cover: `https://cdn.changelog.com/uploads/covers/${cover}-original.png`,
  ...(ended && { ended }),
});

/** Feeds are only fetched for shows listed here. The ids of Changelog's shows are those in its links. */
export const podcastShows: PodcastShow[] = [
  {
    id: 'softskills',
    name: 'Soft Skills Engineering',
    noteVi: 'Hai dev trả lời thư về sếp, đồng nghiệp, lương, nghỉ việc. Khoảng 30 phút, nhiều câu đùa',
    feed: 'https://softskills.audio/feed.xml',
    site: 'https://softskills.audio/episodes/',
    cover: 'https://download.softskills.audio/sse-cover-art.png',
  },
  changelog('news', 'Changelog News', 'changelog-news', 'Tin công nghệ do một người đọc, 5–10 phút, hợp để bắt đầu'),
  changelog('podcast', 'Changelog Interviews', 'changelog-interviews', 'Phỏng vấn dài người làm phần mềm, 1–2 tiếng'),
  changelog('friends', 'Changelog & Friends', 'changelog--friends', 'Trò chuyện thoải mái nhiều người, 1–2 tiếng'),
  changelog('shipit', 'Ship It!', 'ship-it', 'Triển khai, hạ tầng, vận hành', true),
  changelog('gotime', 'Go Time', 'go-time', 'Ngôn ngữ Go và nghề lập trình', true),
  changelog('jsparty', 'JS Party', 'js-party', 'JavaScript và web, nói vui, nhiều người', true),
  changelog('founderstalk', 'Founders Talk', 'founders-talk', 'Chuyện lập công ty phần mềm', true),
  changelog('brainscience', 'Brain Science', 'brain-science', 'Tâm lý, thói quen và tập trung khi làm việc', true),
];
