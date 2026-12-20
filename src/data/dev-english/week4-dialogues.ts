import type { DialogueSpeaker, ListeningDialogue } from '@/types/dev-english';

/**
 * A step up from week 3: 12 lines instead of 8 or 9. Most gaps hold a short word that is swallowed in
 * natural speech (the, a, of, at, is), because those were 7 of the learner's 10 misses in week 3.
 */
const SAM: DialogueSpeaker = { name: 'Sam', accent: 'en-US' };
const EMMA: DialogueSpeaker = { name: 'Emma', accent: 'en-GB' };
const LIAM: DialogueSpeaker = { name: 'Liam', accent: 'en-AU' };

export const standupDialogue: ListeningDialogue = {
  titleVi: 'Standup buổi sáng của Emma và Sam',
  speakers: [EMMA, SAM],
  lines: [
    { speaker: 0, text: "Morning, Sam. What's your update?", vi: 'Chào Sam. Tình hình của bạn thế nào?' },
    { speaker: 1, text: 'I [[finished the]] login page yesterday.', vi: 'Hôm qua tôi làm xong trang đăng nhập.' },
    { speaker: 0, text: 'Nice! What are you doing today?', vi: 'Tốt quá! Hôm nay bạn làm gì?' },
    { speaker: 1, text: "[[I'm moving on]] to the search page.", vi: 'Tôi chuyển sang trang tìm kiếm.' },
    { speaker: 0, text: 'Is anything blocking you?', vi: 'Có gì đang chặn bạn không?' },
    { speaker: 1, text: "Yes, I'm still [[waiting on the]] API keys.", vi: 'Có, tôi vẫn đang chờ API key.' },
    { speaker: 0, text: 'Who has the keys?', vi: 'Ai giữ key?' },
    { speaker: 1, text: '[[Someone on the]] platform team.', vi: 'Một người ở team platform.' },
    { speaker: 0, text: "Okay, I'll send [[them a]] message.", vi: 'Được, tôi sẽ nhắn cho họ.' },
    { speaker: 1, text: 'Thanks. I can start [[as soon as]] I get them.', vi: 'Cảm ơn. Có key là tôi bắt đầu được ngay.' },
    { speaker: 0, text: 'Great. Anything else?', vi: 'Tốt. Còn gì nữa không?' },
    { speaker: 1, text: "No, that's it for today.", vi: 'Không, hôm nay vậy thôi.' },
  ],
  gist: {
    options: [
      'Sam chưa làm xong trang đăng nhập vì thiếu API key.',
      'Emma sẽ làm trang tìm kiếm thay cho Sam.',
      'Sam đã xong trang đăng nhập và đang chờ API key để làm trang tìm kiếm.',
    ],
    answer: 2,
  },
};

export const askForHelpDialogue: ListeningDialogue = {
  titleVi: 'Sam nhờ Liam gỡ một test bị rớt',
  speakers: [SAM, LIAM],
  lines: [
    { speaker: 0, text: 'Hey Liam, do you have a minute?', vi: 'Này Liam, bạn rảnh một phút không?' },
    { speaker: 1, text: "Sure, what's up?", vi: 'Có, chuyện gì vậy?' },
    { speaker: 0, text: 'Can you [[take a look at]] my PR?', vi: 'Bạn xem qua PR của tôi được không?' },
    { speaker: 1, text: 'Is it the payment one?', vi: 'Cái về thanh toán phải không?' },
    { speaker: 0, text: "Yes. [[It's a]] small change, but I'm blocked.", vi: 'Đúng rồi. Thay đổi nhỏ thôi, nhưng tôi đang bị chặn.' },
    { speaker: 1, text: "What's the problem?", vi: 'Vướng ở đâu?' },
    { speaker: 0, text: '[[One of the]] tests fails on your service.', vi: 'Một trong các test bị rớt ở service của bạn.' },
    { speaker: 1, text: "Oh, that's a known issue. Skip it [[for now]].", vi: 'À, lỗi đó biết rồi. Tạm thời cứ bỏ qua nó.' },
    { speaker: 0, text: 'Are you sure?', vi: 'Chắc không?' },
    { speaker: 1, text: "Yes. We're fixing it [[at the moment]].", vi: 'Chắc. Bọn tôi đang sửa.' },
    { speaker: 0, text: "Great. I'll [[follow up with]] you tomorrow.", vi: 'Tốt quá. Mai tôi sẽ hỏi lại bạn.' },
    { speaker: 1, text: "No worries. I'll approve your PR right away.", vi: 'Không sao. Tôi duyệt PR của bạn ngay đây.' },
  ],
  gist: {
    options: [
      'Liam bảo Sam tạm bỏ qua một test lỗi, rồi sẽ duyệt PR ngay.',
      'Liam từ chối duyệt PR cho tới khi Sam sửa xong test.',
      'Sam tìm ra lỗi trong service của Liam và đã sửa xong.',
    ],
    answer: 0,
  },
};

export const incidentDialogue: ListeningDialogue = {
  titleVi: 'Chuyện gì xảy ra tối qua',
  speakers: [EMMA, SAM],
  lines: [
    { speaker: 0, text: 'Sam, what happened last night?', vi: 'Sam, tối qua có chuyện gì vậy?' },
    { speaker: 1, text: 'The API [[went down at]] midnight.', vi: 'API bị sập lúc nửa đêm.' },
    { speaker: 0, text: 'Oh no. Do we know why?', vi: 'Ôi trời. Mình biết vì sao chưa?' },
    { speaker: 1, text: 'Yes. The database [[ran out of]] disk space.', vi: 'Rồi. Database hết dung lượng ổ đĩa.' },
    { speaker: 0, text: 'How did you find out?', vi: 'Sao bạn biết?' },
    { speaker: 1, text: 'I [[got an alert]] on my phone.', vi: 'Tôi nhận được cảnh báo trên điện thoại.' },
    { speaker: 0, text: 'And what did you do?', vi: 'Rồi bạn làm gì?' },
    { speaker: 1, text: 'I [[deleted some]] old logs and restarted it.', vi: 'Tôi xóa bớt log cũ rồi khởi động lại.' },
    { speaker: 0, text: 'Did we lose any data?', vi: 'Mình có mất dữ liệu nào không?' },
    { speaker: 1, text: 'No, [[the data is]] safe.', vi: 'Không, dữ liệu vẫn an toàn.' },
    { speaker: 0, text: 'Good. How long did it take?', vi: 'Tốt. Mất bao lâu?' },
    { speaker: 1, text: "[[About an hour]]. It's up and running now.", vi: 'Khoảng một tiếng. Giờ nó chạy lại bình thường rồi.' },
  ],
  gist: {
    options: [
      'API chậm cả đêm và tới giờ vẫn chưa ai biết vì sao.',
      'API sập vì database hết dung lượng, Sam sửa xong trong khoảng một tiếng.',
      'Sam lỡ tay xóa dữ liệu nên API bị sập.',
    ],
    answer: 1,
  },
};

export const reviewCommentsDialogue: ListeningDialogue = {
  titleVi: 'Emma hỏi về PR của Liam',
  speakers: [EMMA, LIAM],
  lines: [
    { speaker: 0, text: 'Hi Liam, I have a question about your PR.', vi: 'Chào Liam, tôi có câu hỏi về PR của bạn.' },
    { speaker: 1, text: 'Sure, go ahead.', vi: 'Ừ, bạn hỏi đi.' },
    { speaker: 0, text: 'Why [[did you]] change the timeout?', vi: 'Sao bạn đổi timeout?' },
    { speaker: 1, text: '[[It was too]] short. Big files always failed.', vi: 'Nó ngắn quá. File lớn lần nào cũng lỗi.' },
    { speaker: 0, text: 'That makes sense. What about this function?', vi: 'Nghe hợp lý. Còn hàm này?' },
    { speaker: 1, text: "Oh, [[that's the old]] one. I'll get rid of it.", vi: 'À, đó là cái cũ. Tôi sẽ bỏ nó đi.' },
    { speaker: 0, text: 'And can you add a test?', vi: 'Bạn thêm một test được không?' },
    { speaker: 1, text: "Good point. I'll add one for big files.", vi: 'Ý hay. Tôi sẽ thêm một cái cho file lớn.' },
    { speaker: 0, text: 'Perfect. [[The rest of it]] looks good.', vi: 'Tuyệt. Phần còn lại ổn rồi.' },
    { speaker: 1, text: "Thanks. Should I merge it [[when it's]] done?", vi: 'Cảm ơn. Xong thì tôi merge luôn nhé?' },
    { speaker: 0, text: 'Yes, just [[make sure the]] tests pass.', vi: 'Ừ, chỉ cần kiểm tra cho chắc là test đậu.' },
    { speaker: 1, text: 'Will do.', vi: 'Được rồi.' },
  ],
  gist: {
    options: [
      'Emma yêu cầu Liam bỏ thay đổi về timeout rồi làm lại PR.',
      'Liam hỏi Emma cách viết test cho file lớn.',
      'PR gần như ổn, Liam sẽ bỏ một hàm cũ và thêm một test rồi merge.',
    ],
    answer: 2,
  },
};

export const releaseDialogue: ListeningDialogue = {
  titleVi: 'Trước giờ ra bản mới',
  speakers: [SAM, LIAM],
  lines: [
    { speaker: 0, text: "Hey Liam, how's the new release going?", vi: 'Này Liam, bản mới tới đâu rồi?' },
    { speaker: 1, text: "Almost ready. [[There's one]] bug left.", vi: 'Gần xong. Còn đúng một lỗi.' },
    { speaker: 0, text: 'Is it a big one?', vi: 'Lỗi lớn không?' },
    { speaker: 1, text: 'Not really. The page [[was blank on]] old phones.', vi: 'Không hẳn. Trang bị trắng trên điện thoại cũ.' },
    { speaker: 0, text: 'Did you find the cause?', vi: 'Bạn tìm ra nguyên nhân chưa?' },
    { speaker: 1, text: 'Yes, but [[it took me an]] hour.', vi: 'Rồi, nhưng tôi mất một tiếng.' },
    { speaker: 0, text: 'So is it fixed now?', vi: 'Vậy giờ sửa xong chưa?' },
    { speaker: 1, text: "[[It's fixed on]] staging. I'm testing it now.", vi: 'Trên staging thì xong rồi. Tôi đang test.' },
    { speaker: 0, text: 'Nice. When are we going live?', vi: 'Tốt. Khi nào mình ra chính thức?' },
    { speaker: 1, text: '[[At the end of]] the day, I hope.', vi: 'Cuối ngày hôm nay, hy vọng vậy.' },
    { speaker: 0, text: 'Do you need any help?', vi: 'Bạn cần giúp gì không?' },
    { speaker: 1, text: 'Yes, can you [[check it on]] your phone?', vi: 'Có, bạn kiểm tra trên điện thoại của bạn được không?' },
  ],
  gist: {
    options: [
      'Bản mới bị hoãn sang tuần sau vì còn nhiều lỗi lớn.',
      'Còn một lỗi đã sửa trên staging, dự kiến cuối ngày ra bản mới.',
      'Bản mới đã ra, nhưng trang bị trắng trên mọi điện thoại.',
    ],
    answer: 1,
  },
};
