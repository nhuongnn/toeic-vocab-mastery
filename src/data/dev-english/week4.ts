import type { ChatPartner, DevSession } from '@/types/dev-english';
import { firstOpenSourcePrClip, firstVersionClip, waitingForFirefoxClip } from './week4-clips';
import {
  askForHelpDialogue,
  incidentDialogue,
  releaseDialogue,
  reviewCommentsDialogue,
  standupDialogue,
} from './week4-dialogues';
import { drills } from './drills';

const SAM: ChatPartner = { name: 'Sam', roleVi: 'Senior dev cùng team, người Mỹ', accent: 'en-US' };
const EMMA: ChatPartner = { name: 'Emma', roleVi: 'Tech lead, người Anh', accent: 'en-GB' };
const LIAM: ChatPartner = { name: 'Liam', roleVi: 'Dev team khác, người Úc', accent: 'en-AU' };

export const week4Sessions: DevSession[] = [
  {
    id: 'w4d1',
    week: 4,
    day: 1,
    titleVi: 'Standup buổi sáng',
    goalVi: 'Báo ba việc: hôm qua xong gì, hôm nay làm gì, đang chờ hay bị chặn ở đâu.',
    dialogue: standupDialogue,
    clip: waitingForFirefoxClip,
    itemIds: [
      'dev:waiting-on', 'dev:blocked-by', 'dev:move-on-to', 'dev:so-far', 'dev:in-the-middle-of', 'dev:as-soon-as',
    ],
    grammar: {
      titleVi: 'Báo việc hôm nay: đừng bỏ am, is, are',
      ruleVi: 'Việc đang làm: am/is/are + V-ing. Trạng thái như done, ready, blocked, green cũng cần am/is/are đứng trước. Khi nói, chúng rút còn I\'m, it\'s, we\'re nên dễ nghe sót, nhưng khi viết thì không được bỏ.',
      examples: [
        { en: "I'm waiting on the API keys.", vi: 'Không viết "I waiting on the API keys".' },
        { en: 'The login page is done.', vi: 'Done là trạng thái, nên cần is.' },
      ],
      drills: drills('w4d1', [
        ['Hôm nay tôi làm trang tìm kiếm.', '___ on the search page today. (I, work)', [["I'm working"]], 'Việc đang làm: am + V-ing.'],
        ['Trang đăng nhập xong rồi.', 'The login page ___. (done)', [['is done']], 'Done ở đây là trạng thái, cần is.'],
        ['Tôi đang bị chặn vì một test rớt.', '___ by a failing test. (I, blocked)', [["I'm blocked"]], 'Blocked cũng là trạng thái, cần am.'],
        ['Emma và Sam đang review PR đó.', 'Emma and Sam ___ the PR. (review)', [['are reviewing']], 'Hai người nên dùng are.'],
        ['Tôi sẽ merge ngay khi CI xanh.', "I'll merge it as soon as ___. (CI, green)", [['CI is green', "CI's green"]], 'Sau as soon as vẫn là một câu đủ, nên cần is.'],
        ['Bạn có đang kẹt ở đâu không?', '___ stuck on anything? (you)', [['are you']], 'Câu hỏi với be: đưa are lên đầu.'],
      ]),
    },
    chat: {
      mode: 'text',
      partner: EMMA,
      briefVi: 'Emma chủ trì standup trên Slack. Hôm qua bạn làm xong trang đăng nhập, hôm nay chuyển sang trang tìm kiếm nhưng còn chờ API key. Nếu thích, bạn có thể báo việc thật của mình.',
      briefForAi: 'Async morning standup on Slack, and you run it. The teammate finished the login page yesterday, is moving on to the search page, and is waiting on API keys from the platform team. They may describe their own real work instead; follow their lead. Ask what they finished, what they are on today, what is blocking them and when they expect to finish.',
      goalTurns: 6,
      scripted: [
        { partner: 'Morning! Quick standup. What did you get done yesterday?', sampleReply: 'morning! I finished the login page yesterday' },
        { partner: 'Lovely. What are you on today?', sampleReply: "I'm moving on to the search page" },
        { partner: 'How is it going?', sampleReply: "so far it looks good, but I'm blocked by the API keys" },
        { partner: 'Is anyone helping you with that?', sampleReply: "yes, I'm waiting on the platform team" },
        { partner: 'Okay. When do you think you can finish?', sampleReply: "I'll finish it as soon as I get the keys" },
        { partner: 'Perfect, thanks for the update!', sampleReply: 'thanks Emma!' },
      ],
    },
  },
  {
    id: 'w4d2',
    week: 4,
    day: 2,
    titleVi: 'Nhờ team khác gỡ chỗ kẹt',
    goalVi: 'Nhờ người khác xem giúp, hỏi cách làm tạm, rồi hẹn hỏi lại.',
    dialogue: askForHelpDialogue,
    itemIds: [
      'dev:take-a-look', 'dev:a-couple-of', 'dev:reach-out', 'dev:follow-up', 'dev:for-now', 'dev:right-away',
    ],
    grammar: {
      titleVi: 'a, an hay the khi nhờ giúp',
      ruleVi: 'Nhắc lần đầu hoặc một cái bất kỳ: a/an. Cái mà hai người đều biết: the. Đã có my, your, this đứng trước thì không thêm a hay the nữa. Cả ba chữ đều đọc rất nhẹ, nên hãy nhớ theo cụm: take a look, one of the.',
      examples: [
        { en: 'Can you take a look at the PR?', vi: '"Take a look" là cụm cố định. "The PR" là cái hai người đang nói tới.' },
        { en: 'I have a question about your code.', vi: 'Có your rồi, không viết "the your code".' },
      ],
      drills: drills('w4d2', [
        ['Bạn xem qua PR của tôi được không?', 'Can you take ___ at my PR? (look)', [['a look', 'a quick look']], 'Take a look là cụm cố định, luôn có a.'],
        ['Tôi có một câu hỏi về API.', 'I have ___ about ___. (question, API)', [['a question'], ['the API']], 'Câu hỏi nhắc lần đầu: a. API của dự án, ai cũng biết: the.'],
        ['Tôi cần một API key để test.', 'I need ___ to test this. (API key)', [['an API key']], 'API đọc bắt đầu bằng nguyên âm nên dùng an.'],
        ['Một trong các test đang rớt.', 'One of ___ is failing. (tests)', [['the tests', 'our tests']], 'One of the + danh từ số nhiều.'],
        ['Đó là một lỗi đã biết.', "That's ___. (known issue)", [['a known issue']], 'Issue đếm được, một lỗi trong nhiều lỗi: a.'],
        ['Tôi sẽ nhắn cho team platform.', "I'll reach out to ___. (platform team)", [['the platform team']], 'Công ty chỉ có một team platform, ai cũng biết: the.'],
      ]),
    },
    chat: {
      mode: 'voice',
      partner: LIAM,
      briefVi: 'Liam gửi tin nhắn thoại, bạn nghe rồi gõ trả lời. Một test trong PR của bạn rớt vì service của team Liam. Hãy nhờ Liam xem giúp, hỏi cách làm tạm và hẹn hỏi lại.',
      briefForAi: 'You are a friendly Australian developer from another team. One test in the teammate\'s PR fails because of your service, which is a known issue you are fixing this week. Find out what they need, how urgent it is, suggest skipping the test for now, and agree on when to talk again.',
      goalTurns: 6,
      scripted: [
        { partner: 'Hey, you pinged me earlier. What is up?', sampleReply: 'hey Liam, can you take a look at my PR?' },
        { partner: 'Sure thing. What is the problem?', sampleReply: 'one of the tests fails on your service. I have a couple of questions' },
        { partner: 'Ah, I think I know that one. Is it urgent?', sampleReply: "a bit, I'm blocked. what can I do for now?" },
        { partner: 'You can skip that test until we fix it. Does that work for you?', sampleReply: "yes, I'll do that right away" },
        { partner: 'Great. We should have a fix this week.', sampleReply: "thanks, I'll follow up with you on Friday" },
        { partner: 'Sounds good. Cheers!', sampleReply: 'thanks for your help!' },
      ],
    },
  },
  {
    id: 'w4d3',
    week: 4,
    day: 3,
    titleVi: 'Kể lại một sự cố',
    goalVi: 'Kể một sự cố theo thứ tự: lúc nào, vì sao, đã làm gì, giờ ra sao.',
    dialogue: incidentDialogue,
    itemIds: [
      'dev:go-down', 'dev:run-into', 'dev:all-of-a-sudden', 'dev:for-some-reason', 'dev:by-accident', 'dev:up-and-running',
    ],
    grammar: {
      titleVi: 'Quá khứ bất quy tắc khi kể sự cố',
      ruleVi: 'Sự cố đã qua thì động từ phải ở quá khứ. Hay gặp: go → went, break → broke, run → ran, get → got, find → found, tell → told, take → took. Việc đang làm dở lúc sự cố tới: was/were + V-ing.',
      examples: [
        { en: 'The site went down at midnight.', vi: 'Không viết "goed down" hay "go down".' },
        { en: 'I was sleeping when I got the alert.', vi: 'Đang ngủ là việc dở dang, nhận cảnh báo là việc xen vào.' },
      ],
      drills: drills('w4d3', [
        ['Tôi đang deploy thì API sập.', 'I ___ when the API ___ down. (deploy, go)', [['was deploying'], ['went']], 'Việc đang dở dùng was + V-ing, việc xen vào dùng went.'],
        ['Tôi nhận được cảnh báo lúc 2 giờ sáng.', 'I ___ an alert at 2am. (get)', [['got']], 'Get, got, got.'],
        ['Tôi lỡ tay làm hỏng trang thanh toán.', 'I ___ the payment page by accident. (break)', [['broke']], 'Break, broke, broken.'],
        ['Database hết dung lượng ổ đĩa.', 'The database ___ out of disk space. (run)', [['ran']], 'Run out of là dùng hết. Run, ran, run.'],
        ['Tôi báo cho cả team, rồi tìm ra nguyên nhân.', 'I ___ the team, then I ___ the cause. (tell, find)', [['told'], ['found']], 'Tell, told, told. Find, found, found.'],
        ['Cả sáng chúng tôi gỡ lỗi, mất ba tiếng.', 'We ___ all morning. It ___ three hours. (debug, take)', [['were debugging', 'debugged'], ['took']], 'We đi với were. Take, took, taken.'],
      ]),
    },
    chat: {
      mode: 'text',
      partner: SAM,
      briefVi: 'Tối qua API bị sập và bạn là người xử lý. Database hết dung lượng ổ đĩa, bạn xóa log cũ rồi khởi động lại. Sam vừa thấy cảnh báo và muốn biết chuyện gì đã xảy ra.',
      briefForAi: 'Last night the API went down because the database ran out of disk space. The teammate handled it: they deleted old logs and restarted it. You just saw the alert this morning. Ask what happened, why, what they did, whether everything is fine now and how to prevent it. Use natural past-tense questions.',
      goalTurns: 6,
      scripted: [
        { partner: 'Hey, I just saw the alert from last night. What happened?', sampleReply: 'the API went down at midnight' },
        { partner: 'Oh no. Do we know why?', sampleReply: 'yes, we ran into a disk problem. all of a sudden the database was full' },
        { partner: 'Ouch. What did you do?', sampleReply: 'I deleted some old logs and restarted it. for some reason it took an hour' },
        { partner: 'Is everything okay now?', sampleReply: 'yes, everything is up and running again' },
        { partner: 'Nice work. How do we stop it from happening again?', sampleReply: "I'll add an alert for disk space today" },
        { partner: 'Good idea. Thanks for handling it!', sampleReply: 'no problem!' },
      ],
    },
  },
  {
    id: 'w4d4',
    week: 4,
    day: 4,
    titleVi: 'Trả lời góp ý trong PR',
    goalVi: 'Giải thích vì sao bạn sửa như vậy, nhận góp ý đúng, và hỏi khi nào merge được.',
    dialogue: reviewCommentsDialogue,
    clip: firstOpenSourcePrClip,
    itemIds: [
      'dev:makes-sense', 'dev:good-point', 'dev:get-rid-of', 'dev:the-rest-of', 'dev:make-sure', 'dev:instead-of',
    ],
    grammar: {
      titleVi: 'was, were: trạng thái và bị động',
      ruleVi: 'Kể chuyện đã qua vẫn phải có be: was với I, it, he, she; were với you, we, they và số nhiều. Bị động cũng vậy: was/were + động từ dạng 3, như was added, were skipped.',
      examples: [
        { en: 'The timeout was too short.', vi: 'Không viết "The timeout too short".' },
        { en: 'Two tests were skipped.', vi: 'Test không tự bỏ qua, nên dùng bị động.' },
      ],
      drills: drills('w4d4', [
        ['Lúc đó timeout quá ngắn.', 'The timeout ___. (too short)', [['was too short']], 'Too short là trạng thái, cần was.'],
        ['File này được thêm do nhầm lẫn.', 'This file ___ by accident. (add)', [['was added']], 'Bị động: was + added.'],
        ['Hai test đã bị bỏ qua.', 'Two tests ___. (skip)', [['were skipped']], 'Hai test là số nhiều nên dùng were.'],
        ['Cấu hình trên staging bị sai.', 'The config on staging ___. (wrong)', [['was wrong']], 'Chủ ngữ là config, số ít.'],
        ['Thay đổi đó đã được review chưa?', '___ that change ___? (review)', [['was'], ['reviewed']], 'Câu hỏi bị động: đưa was lên đầu, reviewed giữ dạng 3.'],
        ['Hôm qua log trống trơn nên tôi không thấy lỗi.', 'The logs ___ yesterday, so I ___ the error. (empty, not see)', [['were empty'], ["didn't see", "couldn't see"]], 'Logs số nhiều: were. Sau didn\'t là động từ nguyên mẫu.'],
      ]),
    },
    chat: {
      mode: 'voice',
      partner: EMMA,
      briefVi: 'Emma đang xem PR của bạn và gửi tin nhắn thoại. Bạn đổi timeout vì file lớn hay lỗi, và còn để sót một hàm cũ. Hãy giải thích, nhận góp ý đúng, rồi hỏi về phần còn lại.',
      briefForAi: 'You are reviewing the teammate\'s PR. They raised a timeout because big files always failed, left an old unused function in, and have no test for big files. Ask why they changed things, suggest improvements one at a time, and agree when it can be merged. Be warm and specific.',
      goalTurns: 6,
      scripted: [
        { partner: 'Hi! I am looking at your PR. Why did you change the timeout?', sampleReply: 'it was too short, so big files always failed' },
        { partner: 'I see. Could we retry the upload as well?', sampleReply: "that makes sense, I'll add it" },
        { partner: 'And what is this old function for?', sampleReply: "we don't need it, let me get rid of it" },
        { partner: 'Perfect. I noticed there is no test for big files yet.', sampleReply: "good point, I'll add one instead of testing by hand" },
        { partner: 'Brilliant. Anything else you want me to check?', sampleReply: 'can you review the rest of it? I want to make sure it works' },
        { partner: 'Will do. I will approve it this afternoon!', sampleReply: 'thanks Emma!' },
      ],
    },
  },
  {
    id: 'w4d5',
    week: 4,
    day: 5,
    titleVi: 'Tổng hợp: trước giờ ra bản mới',
    goalVi: 'Không có cụm mới. Nghe, ôn ngữ pháp và chat bằng các cụm đã học trong tuần.',
    dialogue: releaseDialogue,
    clip: firstVersionClip,
    itemIds: [],
    grammar: {
      titleVi: 'Trộn cả tuần: be, a/the, quá khứ',
      ruleVi: 'Trước khi gõ, tự hỏi ba câu. Có thiếu am, is, are, was, were không? Danh từ số ít đã có a, an hay the chưa? Việc đã xong thì động từ ở quá khứ chưa?',
      examples: [
        { en: "There's one bug left.", vi: 'Nói nhanh, \'s gần như biến mất, nhưng vẫn phải viết.' },
        { en: 'It took me an hour.', vi: 'Vừa có took (quá khứ), vừa có an.' },
      ],
      drills: drills('w4d5', [
        ['Một test vẫn đang rớt.', 'One test ___. (still, fail)', [['is still failing']], 'Đang xảy ra: is + still + V-ing.'],
        ['Hôm qua tôi tìm ra nguyên nhân gốc.', 'I ___ yesterday. (find, root cause)', [['found the root cause']], 'Find ở quá khứ là found. Nguyên nhân của lỗi đang nói tới: the.'],
        ['Sửa xong thì báo tôi nhé.', 'Tell me when ___. (it, fixed)', [["it's fixed", 'it is fixed']], 'Fixed là trạng thái, cần is.'],
        ['Một trong các ảnh quá nặng.', 'One of ___ too big. (images)', [['the images was', 'the images is']], 'Chủ ngữ là "one" nên dùng was hoặc is, không dùng were.'],
        ['Lúc đó tôi dùng sai cấu hình.', 'I ___. (use, wrong config)', [['used the wrong config', 'was using the wrong config']], 'Với wrong, luôn dùng the.'],
        ['Phần còn lại của PR sẵn sàng rồi.', '___ ready. (rest, PR)', [['the rest of the PR is']], 'Nghe kỹ sẽ có đủ ba từ ngắn: the, of, the.'],
      ]),
    },
    chat: {
      mode: 'voice',
      partner: SAM,
      briefVi: 'Bản mới sắp ra và Sam gửi tin nhắn thoại hỏi tình hình. Còn một lỗi: trang bị trắng trên điện thoại cũ vì một ảnh quá nặng. Báo bạn đã sửa tới đâu, đang chờ ai, và bao giờ xong.',
      briefForAi: 'The team is about to release a new version. The teammate has one bug left: the page goes blank on old phones because an image is too big. Ask about the bug, the cause, what is blocking the release, when it will go live, and offer to test on your phone. Use a mix of present and past questions.',
      goalTurns: 6,
      scripted: [
        { partner: 'Hey, how is the new release going?', sampleReply: "so far so good, there's one bug left" },
        { partner: 'What kind of bug is it?', sampleReply: 'the page goes blank on old phones. we ran into it yesterday' },
        { partner: 'Did you find the cause?', sampleReply: "yes, one of the images was too big. I'm fixing it right away" },
        { partner: 'Nice. Is anything blocking the release?', sampleReply: "I'm waiting on the design team for a smaller image" },
        { partner: 'Okay. When do you think it will be live?', sampleReply: "as soon as it's fixed. can you take a look at it on your phone?" },
        { partner: 'Sure, I will check it now. Good luck!', sampleReply: 'thanks Sam!' },
      ],
    },
  },
];
