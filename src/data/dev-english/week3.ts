import type { ChatPartner, DevSession, GrammarDrill } from '@/types/dev-english';
import {
  forgotTheTaskClip,
  grayBackgroundClip,
  hostNetworkingClip,
  installerClip,
  worksLocallyClip,
} from './clips';

const SAM: ChatPartner = { name: 'Sam', roleVi: 'Senior dev cùng team, người Mỹ', accent: 'en-US' };
const EMMA: ChatPartner = { name: 'Emma', roleVi: 'Tech lead, người Anh', accent: 'en-GB' };
const LIAM: ChatPartner = { name: 'Liam', roleVi: 'Dev team khác, người Úc', accent: 'en-AU' };

function drills(
  prefix: string,
  rows: [cueVi: string, sentence: string, blanks: string[][], whyVi: string][]
): GrammarDrill[] {
  return rows.map(([cueVi, sentence, blanks, whyVi], index) => ({
    id: `${prefix}-${index + 1}`, cueVi, sentence, blanks, whyVi,
  }));
}

export const week3Sessions: DevSession[] = [
  {
    id: 'w3d1',
    week: 3,
    day: 1,
    titleVi: 'Hôm qua tôi đã làm gì',
    goalVi: 'Kể một việc hôm qua: đang làm gì, gặp khó gì, rốt cuộc xử lý ra sao.',
    clip: installerClip,
    itemIds: [
      'dev:was-working-on', 'dev:spent-most-of', 'dev:turns-out', 'dev:end-up', 'dev:struggle-with',
      'dev:kind-of', 'dev:basically', 'dev:not-familiar-with', 'dev:wrap-up', 'dev:get-it-working',
    ],
    grammar: {
      titleVi: 'Việc đã xong và việc đang làm dở',
      ruleVi: 'Việc đã xong dùng quá khứ đơn: fixed, shipped, broke. Việc đang diễn ra ở một thời điểm hôm qua dùng was/were + V-ing.',
      examples: [
        { en: 'I was working on the installer.', vi: 'Lúc đó tôi đang làm, chưa nói là đã xong.' },
        { en: 'I finished the installer.', vi: 'Đã xong.' },
      ],
      drills: drills('w3d1', [
        ['Hôm qua bạn merge PR, xong rồi.', 'I ___ the PR yesterday. (merge)', [['merged']], 'Việc đã xong, có mốc "yesterday".'],
        ['Lúc Sam nhắn thì bạn đang test dở.', 'I ___ the fix when Sam pinged me. (test)', [['was testing']], 'Đang làm dở thì có việc xen vào.'],
        ['Build hỏng lúc 3 giờ chiều.', 'The build ___ at 3pm. (break)', [['broke']], 'Break là động từ bất quy tắc: break, broke, broken.'],
        ['Suốt sáng qua cả team gỡ lỗi đăng nhập.', 'We ___ the login issue all morning. (debug)', [['were debugging', 'debugged']], 'Nhấn vào quá trình thì dùng were debugging. Debugged cũng đúng.'],
        ['Tuần trước bạn viết xong script migration.', 'I ___ the migration script last week. (write)', [['wrote']], 'Write là động từ bất quy tắc: write, wrote, written.'],
        ['Bạn đang deploy thì mất mạng.', 'I ___ to staging when the network ___. (deploy, go down)', [['was deploying'], ['went down']], 'Việc dài đang diễn ra, việc ngắn cắt ngang.'],
      ]),
    },
    chat: {
      mode: 'text',
      partner: SAM,
      briefVi: 'Bạn đóng vai người trong đoạn vừa nghe. Hôm qua bạn làm trình cài đặt cho Windows, gặp nhiều khó khăn. Kể cho Sam nghe bạn đã làm gì và giờ tới đâu. Nếu thích, bạn có thể kể việc thật của mình.',
      briefForAi: 'Async standup on Slack. Yesterday the teammate was building a Windows installer for your Go tool and struggled with it, then wrote a small helper program to do the hard part. They may also describe their own real work instead; follow their lead. Ask about what they did, what was hard, how they solved it and what is left.',
      goalTurns: 8,
      scripted: [
        { partner: 'Morning! How did yesterday go? Last I heard you were on the Windows installer.', sampleReply: 'morning! I spent most of yesterday on it, it was kind of painful' },
        { partner: 'Oh no, what was the hardest part?', sampleReply: "I'm not familiar with Windows, so I was struggling with the installer system" },
        { partner: 'Makes sense. So what did you do in the end?', sampleReply: 'I ended up writing a small Go program that does the hard work' },
        { partner: 'Nice idea! Is it working now?', sampleReply: 'yep, I finally got it working late yesterday' },
        { partner: 'Great. Anything left to do?', sampleReply: 'just need to wrap up the docs' },
        { partner: 'Cool. Anything blocking you?', sampleReply: 'nope, all good' },
        { partner: 'Awesome. Want me to review it when it is ready?', sampleReply: 'that would be great, I will send you the PR this afternoon' },
        { partner: 'Sounds good, talk later!', sampleReply: 'thanks Sam!' },
      ],
    },
  },
  {
    id: 'w3d2',
    week: 3,
    day: 2,
    titleVi: 'Lỗi chỉ có trên production',
    goalVi: 'Mô tả một lỗi khó: xảy ra ở đâu, không xảy ra ở đâu, mất bao lâu.',
    clip: worksLocallyClip,
    itemIds: [
      'dev:took-me-a-while', 'dev:works-locally', 'dev:only-happens-in', 'dev:reproduce', 'dev:the-specifics',
      'dev:as-silly-as', 'dev:look-into', 'dev:track-down', 'dev:roll-back', 'dev:every-time',
    ],
    grammar: {
      titleVi: 'Câu hỏi và câu phủ định về chuyện đã qua',
      ruleVi: 'Dùng did hoặc didn\'t, động từ chính trở về nguyên mẫu: "didn\'t work", không phải "didn\'t worked". Riêng khi hỏi về chủ ngữ thì không cần did: "What broke?", "Who deployed this?".',
      examples: [
        { en: "The fix didn't work.", vi: 'Bản sửa không có tác dụng.' },
        { en: 'When did it start?', vi: 'Nó bắt đầu từ khi nào?' },
      ],
      drills: drills('w3d2', [
        ['Bản sửa không có tác dụng.', 'The fix ___. (not work)', [["didn't work"]], 'Didn\'t + động từ nguyên mẫu.'],
        ['Hôm qua bạn có deploy không?', '___ you ___ yesterday? (deploy)', [['did'], ['deploy']], 'Did đứng đầu câu, deploy giữ nguyên.'],
        ['Lỗi bắt đầu từ khi nào?', 'When ___ it ___ happening? (start)', [['did'], ['start']], 'Từ hỏi + did + chủ ngữ + nguyên mẫu.'],
        ['Tôi không đổi gì trong cấu hình.', 'I ___ anything in the config. (not change)', [["didn't change"]], 'Sau didn\'t dùng anything, không dùng nothing.'],
        ['Cái gì đã hỏng?', 'What ___? (break)', [['broke']], 'What là chủ ngữ nên không cần did.'],
        ['Vì sao build rớt?', 'Why ___ the build ___? (fail)', [['did'], ['fail']], 'Did đứng trước chủ ngữ, động từ về nguyên mẫu.'],
      ]),
    },
    chat: {
      mode: 'voice',
      partner: SAM,
      briefVi: 'Sam gửi tin nhắn thoại, bạn nghe rồi gõ trả lời. Bạn vừa mở lại lỗi animation: chạy bình thường trên máy, chỉ hỏng trên production. Hãy giải thích tình hình.',
      briefForAi: 'The teammate reopened an animation bug. It works fine on their machine but is broken in production, and it has taken them days. You want to understand it and help. Ask when it started, whether they can reproduce it, what they tried, and whether to roll back.',
      goalTurns: 8,
      scripted: [
        { partner: 'Hey, I saw you reopened the animation bug. What happened?', sampleReply: 'it works fine locally, but it only happens in production' },
        { partner: 'Ah, classic. When did it start?', sampleReply: 'I think it started after the last release' },
        { partner: 'Can you reproduce it on staging?', sampleReply: "no, I can't reproduce it there" },
        { partner: 'Hmm. What have you tried so far?', sampleReply: 'I looked into the logs and cleared the cache, but that did not help' },
        { partner: 'Should we roll back while you look into it?', sampleReply: 'good idea, let me roll back first' },
        { partner: 'Okay. Do you need a hand with anything?', sampleReply: 'can you check the build config? it took me a while to read it' },
        { partner: 'Sure. Let me know if you find anything new.', sampleReply: 'will do, I will track it down today' },
        { partner: 'Thanks for staying on it!', sampleReply: 'no problem, thanks for the help' },
      ],
    },
  },
  {
    id: 'w3d3',
    week: 3,
    day: 3,
    titleVi: 'Kể lại quá trình gỡ lỗi',
    goalVi: 'Kể theo thứ tự: triệu chứng, đã thử gì, nhận ra điều gì, nguyên nhân gốc.',
    clip: hostNetworkingClip,
    itemIds: [
      'dev:figure-out', 'dev:realized-that', 'dev:getting-called', 'dev:at-least', 'dev:day-and-a-half',
      'dev:stuck-on', 'dev:waste-time', 'dev:narrow-down', 'dev:root-cause', 'dev:misconfigured',
    ],
    grammar: {
      titleVi: 'Nối hai việc bằng when và while',
      ruleVi: 'While đi với việc đang diễn ra: while I was testing. When thường đi với việc xen vào: when it crashed. Việc xen vào dùng quá khứ đơn.',
      examples: [
        { en: 'While I was reading the logs, I noticed a typo.', vi: 'Đang đọc log thì tôi thấy một lỗi gõ.' },
        { en: 'I was reading the logs when Emma called.', vi: 'Tôi đang đọc log thì Emma gọi.' },
      ],
      drills: drills('w3d3', [
        ['Đang xem log thì bạn để ý thấy lỗi 500.', 'While I ___ at the logs, I ___ a 500 error. (look, notice)', [['was looking'], ['noticed']], 'Việc đang làm, rồi một việc xen vào.'],
        ['Server đang khởi động lại thì request tới.', 'The server ___ when the request ___ in. (restart, come)', [['was restarting'], ['came']], 'Come là động từ bất quy tắc: come, came, come.'],
        ['Bạn kẹt một ngày rưỡi rồi mới tìm ra.', 'I ___ stuck for a day and a half, then I ___ it out. (be, figure)', [['was'], ['figured']], 'Hai việc nối tiếp nhau, đều dùng quá khứ đơn.'],
        ['Trong lúc CI chạy, bạn sửa tài liệu.', 'While CI ___, I ___ the docs. (run, update)', [['was running'], ['updated', 'was updating']], 'CI đang chạy là việc nền.'],
        ['Nó rớt vì bạn đang dùng sai cấu hình.', 'It ___ because I ___ the wrong config. (fail, use)', [['failed', 'was failing'], ['was using', 'used']], 'Was using nhấn rằng lúc đó đang dùng sai.'],
        ['Lúc bạn nhận ra lỗi thì đã 2 giờ sáng.', 'It ___ 2am when I ___ the mistake. (be, notice)', [['was'], ['noticed']], 'Notice là việc xảy ra trong khoảnh khắc.'],
      ]),
    },
    chat: {
      mode: 'text',
      partner: EMMA,
      briefVi: 'Emma, tech lead, hỏi vì sao việc này mất tới một ngày rưỡi. Bạn kể: plugin không được gọi, bạn khoanh vùng dần, rồi nhận ra mình dùng sai chế độ mạng.',
      briefForAi: 'You are a supportive British tech lead. The teammate lost a day and a half because their plugin was not getting called; the cause was a wrong network setting. Ask them to walk you through it: symptoms, what they tried, how they narrowed it down, the root cause, and how to avoid it next time.',
      goalTurns: 10,
      scripted: [
        { partner: 'Hi! I saw the plugin ticket finally moved. Can you walk me through what happened?', sampleReply: "sure. my plugin wasn't getting called and I couldn't figure out why" },
        { partner: 'Right. How long were you stuck on it?', sampleReply: 'at least a day, maybe a day and a half' },
        { partner: 'Ouch. What did you try first?', sampleReply: 'I checked the logs and added more logging' },
        { partner: 'And how did you narrow it down?', sampleReply: 'I narrowed it down to the network settings, the plugin itself was fine' },
        { partner: 'So what was the root cause?', sampleReply: 'then I realized I was using host networking. the cluster was misconfigured' },
        { partner: 'Ah, I see. Is everything working now?', sampleReply: 'yes, it works after I changed the setting' },
        { partner: 'Brilliant. How can we stop others from losing time on this?', sampleReply: "I'll add a note to the docs so nobody wastes time on it" },
        { partner: 'That would be lovely. Anything you need from me?', sampleReply: 'can you review the docs PR later?' },
        { partner: 'Of course. Next time, do ping me if you are stuck for more than half a day.', sampleReply: 'will do, thanks' },
        { partner: 'Good work on this one!', sampleReply: 'thanks Emma!' },
      ],
    },
  },
  {
    id: 'w3d4',
    week: 3,
    day: 4,
    titleVi: 'Cập nhật ngắn trong ngày',
    goalVi: 'Báo việc đang tới đâu, vì sao chậm, khi nào xong.',
    clip: forgotTheTaskClip,
    itemIds: [
      'dev:pull-down', 'dev:make-changes', 'dev:see-if-it-works', 'dev:having-an-issue-with', 'dev:get-back-to',
      'dev:sidetracked', 'dev:pretty-much', 'dev:on-my-plate', 'dev:still-working-on', 'dev:should-be-done-by',
    ],
    grammar: {
      titleVi: 'Định làm nhưng chưa thành: was trying to',
      ruleVi: 'Was trying to + động từ nguyên mẫu: lúc đó đang cố làm, kết quả chưa rõ hoặc không như ý. Các động từ hay đi kèm khi kể chuyện đều bất quy tắc: broke, went, found, got, took, ran.',
      examples: [
        { en: 'I was trying to figure out an issue with a tool.', vi: 'Lúc đó tôi đang cố tìm lỗi của một công cụ.' },
        { en: 'I ran into a weird error.', vi: 'Tôi gặp phải một lỗi lạ.' },
      ],
      drills: drills('w3d4', [
        ['Bạn đang cố sửa cache nhưng nó lại tệ hơn.', 'I ___ to fix the cache, but it got worse. (try)', [['was trying', 'tried']], 'Was trying nhấn rằng đang làm dở. Tried cũng đúng.'],
        ['Lần deploy đó mất hai mươi phút.', 'The deploy ___ twenty minutes. (take)', [['took']], 'Take, took, taken.'],
        ['Bạn gặp phải một lỗi lạ.', 'I ___ into a weird error. (run)', [['ran']], 'Run into là gặp phải. Run, ran, run.'],
        ['Cả team tìm ra lỗi nằm ở parser.', 'We ___ the bug in the parser. (find)', [['found']], 'Find, found, found.'],
        ['Tối qua staging bị sập.', 'Staging ___ down last night. (go)', [['went']], 'Go down là ngừng hoạt động. Go, went, gone.'],
        ['Đang thử nối package thì mọi thứ hỏng.', 'I ___ to link the package when everything ___. (try, break)', [['was trying'], ['broke']], 'Đang làm dở thì có việc xen vào.'],
      ]),
    },
    chat: {
      mode: 'voice',
      partner: LIAM,
      briefVi: 'Liam ở team khác đang chờ bạn sửa một công cụ dùng chung, và gửi tin nhắn thoại để hỏi thăm. Bạn bị cuốn sang việc khác nên chưa xong. Hãy cập nhật tình hình và hẹn thời gian.',
      briefForAi: 'You are a friendly Australian developer from another team, waiting for a fix in a shared internal tool. The teammate got sidetracked and is not finished. Ask for an update, when it will be done, offer to test their branch, and agree on a time. Be relaxed about the delay.',
      goalTurns: 8,
      scripted: [
        { partner: 'Hey, just checking in. Any news on the shared tool?', sampleReply: 'sorry, I got sidetracked by a production issue' },
        { partner: 'No worries at all. Where are you at with it?', sampleReply: "I'm still working on it, but it's pretty much done" },
        { partner: 'Nice. What is left?', sampleReply: 'I need to make a few changes and see if it works' },
        { partner: 'When do you reckon it will be ready?', sampleReply: 'it should be done by Friday' },
        { partner: 'That works for us. Do you want me to test your branch?', sampleReply: 'yes please, can you pull down my branch and try it?' },
        { partner: 'Sure. Is there anything I should look out for?', sampleReply: "I'm having an issue with the config file, so check that part" },
        { partner: 'Got it. Could you let me know if the date changes?', sampleReply: "of course, I'll get back to you tomorrow" },
        { partner: 'Cheers, mate!', sampleReply: 'thanks for waiting!' },
      ],
    },
  },
  {
    id: 'w3d5',
    week: 3,
    day: 5,
    titleVi: 'Tổng hợp: trả lời đồng đội về PR của bạn',
    goalVi: 'Không có mục mới. Nghe một đoạn nhanh hơn và chat dài hơn, dùng lại các cụm trong tuần.',
    clip: grayBackgroundClip,
    itemIds: [],
    grammar: {
      titleVi: 'Trộn cả bốn buổi',
      ruleVi: 'Trước khi gõ, tự hỏi: việc đã xong hay đang dở? Có phải câu hỏi hoặc phủ định không? Có việc nào xen vào không?',
      examples: [
        { en: "Why'd you add this background?", vi: '"Why\'d" là "why did", nên theo sau là add, không phải added.' },
      ],
      drills: drills('w3d5', [
        ['Hôm qua bạn chưa test nó.', 'I ___ it yesterday. (not test)', [["didn't test"]], 'Didn\'t + nguyên mẫu.'],
        ['Ai đã push cái này?', 'Who ___ this? (push)', [['pushed']], 'Who là chủ ngữ nên không cần did.'],
        ['Đang review PR thì sự cố bắt đầu.', 'I ___ your PR when the incident ___. (review, start)', [['was reviewing'], ['started']], 'Việc đang làm, rồi việc xen vào.'],
        ['Sao bạn lại thêm cái này?', 'Why ___ you ___ this? (add)', [['did'], ['add']], 'Nói nhanh sẽ thành "Why\'d you add this?".'],
        ['Trên màn hình của tôi không nhìn thấy nó.', 'I ___ it on my monitor. (not see)', [["didn't see", "couldn't see"]], 'Sau didn\'t và couldn\'t đều là nguyên mẫu.'],
        ['Rốt cuộc chúng tôi phải quay về bản cũ.', 'We ___ up rolling back the release. (end)', [['ended']], 'Ended up + V-ing.'],
      ]),
    },
    chat: {
      mode: 'voice',
      partner: SAM,
      briefVi: 'Sam xem PR của bạn và thấy một thay đổi lạ mà bạn không hề biết. Trả lời các câu hỏi, giải thích chuyện gì đã xảy ra, rồi báo luôn việc hôm nay. Đây là cuộc chat dài nhất tuần.',
      briefForAi: 'You are reviewing the teammate\'s PR and noticed a light gray background they did not mean to add; they could not see it on their monitor. Start with that, then move on to their other work this week, blockers and plans for today. Keep it friendly. Use natural past-tense questions.',
      goalTurns: 14,
      scripted: [
        { partner: 'Hey, quick question about your PR. Why did you add this gray background?', sampleReply: "wait, I didn't. which file is it in?" },
        { partner: 'It is in the card component. Can you see it on your side?', sampleReply: "no, I can't see it on my monitor" },
        { partner: 'Ha, it is pretty subtle. Do you know how it got in there?', sampleReply: 'I was trying to debug the layout, so I probably forgot to remove it' },
        { partner: 'Makes sense. Can you take it out?', sampleReply: "sure, I'll make the change now" },
        { partner: 'Thanks! How is the rest of the PR going?', sampleReply: "it's pretty much done, I just need to wrap up the tests" },
        { partner: 'Did the tests pass locally?', sampleReply: 'they work fine locally but one of them fails on CI' },
        { partner: 'Interesting. What does the error say?', sampleReply: "it says timeout, I'm still looking into it" },
        { partner: 'Does it fail every time?', sampleReply: 'no, only sometimes, so it took me a while to notice' },
        { partner: 'Sounds like a flaky test. How long have you spent on it?', sampleReply: 'I spent at least two hours on it this morning' },
        { partner: 'Do not waste too much time on it. Want a hand?', sampleReply: 'yes please, I could not figure out the root cause' },
        { partner: 'I can look after lunch. What else is on your plate today?', sampleReply: "I'm stuck on the auth ticket, I need to talk to Emma" },
        { partner: 'Okay. When do you think the PR will be ready?', sampleReply: 'it should be done by the end of the day' },
        { partner: 'Great, I will approve it once CI is green.', sampleReply: "thanks, I'll ping you when it's ready" },
        { partner: 'Perfect. Have a good one!', sampleReply: 'you too, thanks for the review!' },
      ],
    },
  },
];
