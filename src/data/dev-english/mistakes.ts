import type { MistakeTopic } from '@/types/dev-english';
import { drills } from './drills';

/** Short lessons for the mistakes Vietnamese learners repeat most in the chats. */
export const mistakeTopics: MistakeTopic[] = [
  {
    id: 'be',
    titleVi: 'Thiếu am, is, are, was, were',
    ruleVi: 'Tiếng Việt nói "tôi vẫn đang làm", "mọi thứ sẵn sàng" là đủ. Tiếng Anh phải có am, is, are, was hoặc were trước tính từ, trước V-ing và trước động từ bị động.',
    examples: [
      { en: "I'm still working on it.", vi: 'Không viết "I still working on it".' },
      { en: 'Ping me when the build is ready.', vi: 'Không viết "when the build ready".' },
      { en: 'The network was misconfigured.', vi: 'Không viết "the network misconfigured".' },
    ],
    drills: drills('fix-be', [
      ['Tôi vẫn đang sửa nó.', '___ it. (I, still, fix)', [["I'm still fixing"]], 'Đang làm: am/is/are + V-ing.'],
      ['Khi mọi thứ sẵn sàng, tôi sẽ báo bạn.', "I'll let you know when ___. (everything, ready)", [['everything is ready', "everything's ready"]], 'Ready là tính từ, phải có is. Everything đi với is.'],
      ['Test đang rớt.', 'The tests ___ right now. (fail)', [['are failing']], 'Tests là số nhiều nên dùng are.'],
      ['Hôm qua server bị cấu hình sai.', 'The server ___ yesterday. (misconfigure)', [['was misconfigured']], 'Bị động: was/were + động từ dạng -ed.'],
      ['Chúng tôi đang chờ bản build.', '___ for the build. (we, wait)', [["we're waiting"]], 'We đi với are.'],
      ['Nó chỉ hỏng trên production.', '___ in production. (it, only, broken)', [["it's only broken", 'it is only broken']], 'Broken ở đây là tính từ, phải có is.'],
      ['Giờ ai cũng dùng được.', 'Now ___ use it. (everyone, able to)', [['everyone is able to', "everyone's able to"]], 'Able là tính từ. Everyone đi với is.'],
      ['PR của bạn sẵn sàng để review chưa?', '___ for review? (your PR, ready)', [['is your PR ready']], 'Câu hỏi với be: đưa is lên đầu.'],
      ['Tôi không chắc vì sao nó chậm.', "I'm not sure why ___. (it, slow)", [["it's slow", 'it is slow', 'it was slow']], 'Câu hỏi nằm bên trong thì giữ thứ tự thường: it is slow.'],
      ['Lúc bạn nhắn thì tôi đang họp.', '___ when you pinged me. (I, in a meeting)', [['I was in a meeting']], 'Nói ai đang ở đâu cũng cần be.'],
    ]),
  },
  {
    id: 'article',
    titleVi: 'Thiếu a, an, the',
    ruleVi: 'Danh từ đếm được số ít không đứng một mình. Một cái bất kỳ hoặc nhắc lần đầu: a/an. Cả hai bên đều biết là cái nào: the. Tên riêng và các cụm như "in production", "on staging" thì không cần.',
    examples: [
      { en: 'I found a bug.', vi: 'Một lỗi nào đó, người nghe chưa biết.' },
      { en: 'I fixed the bug.', vi: 'Đúng cái lỗi hai người đang nói tới.' },
      { en: 'It only breaks in Firefox.', vi: 'Tên riêng, không có the.' },
    ],
    drills: drills('fix-article', [
      ['Tôi tìm ra nguyên nhân gốc của lỗi đó.', 'I found ___. (root cause, bug)', [['the root cause of the bug', 'the root cause of that bug']], 'Một lỗi cụ thể và nguyên nhân của chính nó, nên cả hai đều có the.'],
      ['Hóa ra là sai phiên bản.', 'It was ___. (wrong version)', [['the wrong version']], 'Với wrong, right, same thì dùng the.'],
      ['Tôi gặp một lỗi lạ.', 'I ran into ___. (weird error)', [['a weird error']], 'Nhắc lần đầu, người nghe chưa biết: a.'],
      ['Nó chỉ xảy ra trên production.', 'It only happens ___. (production)', [['in production', 'on production']], 'In production là cụm cố định, không có the.'],
      ['Tôi sẽ deploy một bản mới lên staging.', "I'll deploy ___ to staging. (new version)", [['a new version']], 'Version đếm được, nhắc lần đầu: a.'],
      ['Tôi trễ vì một sự cố mạng.', "I'm late because of ___. (network issue)", [['a network issue']], 'Issue đếm được, nên cần a.'],
      ['Bạn xem giúp log được không?', 'Can you check ___? (logs)', [['the logs']], 'Log của hệ thống đang nói tới: the.'],
      ['Build mất một tiếng.', 'The build took ___. (hour)', [['an hour', 'one hour']], 'Hour đọc bắt đầu bằng nguyên âm nên dùng an.'],
      ['Tôi viết một hướng dẫn cho cả team.', 'I wrote ___ for ___. (guide, team)', [['a guide'], ['the team', 'the whole team']], 'Hướng dẫn mới: a. Team của mình, ai cũng biết: the.'],
      ['Tôi thử lại trên Firefox.', 'I tried again in ___. (Firefox)', [['Firefox']], 'Tên riêng không có the.'],
    ]),
  },
  {
    id: 'past',
    titleVi: 'Quá khứ bất quy tắc',
    ruleVi: 'Việc đã xong thì động từ phải ở quá khứ. Nhiều động từ hay dùng khi kể việc là bất quy tắc: spend → spent, find → found, take → took, break → broke, go → went, run → ran, write → wrote.',
    examples: [
      { en: 'I spent a day on it.', vi: 'Không viết "spended".' },
      { en: 'I managed to fix it yesterday.', vi: 'Không viết "I manage to fix it yesterday".' },
      { en: 'It crashes every time.', vi: 'Giờ vẫn xảy ra thì dùng hiện tại.' },
    ],
    drills: drills('fix-past', [
      ['Tôi mất cả ngày vào việc đó.', 'I ___ all day on it. (spend)', [['spent']], 'Spend, spent, spent.'],
      ['Hôm qua tôi tìm ra lỗi.', 'I ___ the bug yesterday. (find)', [['found']], 'Find, found, found.'],
      ['Lần trước nó mất hai tiếng.', 'It ___ two hours last time. (take)', [['took']], 'Take, took, taken.'],
      ['Thứ Hai tuần trước nó hỏng.', 'It ___ last Monday. (break)', [['broke']], 'Break, broke, broken.'],
      ['Staging sập lúc 3 giờ chiều.', 'Staging ___ down at 3pm. (go)', [['went']], 'Go, went, gone.'],
      ['Tôi gặp một lỗi lạ nên làm lại từ đầu.', 'I ___ into a strange error, so I ___ over. (run, start)', [['ran'], ['started']], 'Run, ran, run. Start là động từ có quy tắc.'],
      ['Tuần trước tôi viết script đó rồi quên mất.', 'I ___ that script last week, then ___ about it. (write, forget)', [['wrote'], ['forgot']], 'Write, wrote, written. Forget, forgot, forgotten.'],
      ['Cuối cùng tôi cũng sửa được.', 'I finally ___ to fix it. (manage)', [['managed']], 'Đã làm xong, nên managed.'],
      ['Lần nào tôi mở trang đó nó cũng sập.', 'It ___ every time I ___ that page. (crash, open)', [['crashes'], ['open']], 'Giờ vẫn xảy ra thì dùng hiện tại, không dùng quá khứ.'],
      ['Hôm qua nó còn chạy, hôm nay thì không.', 'It ___ yesterday, but it ___ today. (work, not work)', [['worked'], ["doesn't work", "isn't working"]], 'Hôm qua: quá khứ. Hôm nay: hiện tại.'],
    ]),
  },
];
