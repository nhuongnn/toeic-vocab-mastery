import type { DevItem } from '@/types/dev-english';

/**
 * Week 4: the standup itself, being blocked, incidents and review comments. Phrases were chosen from
 * counts over 1,461 developer podcast episodes. Many carry the small words learners drop: a, the, of, at.
 */
export const week4Items: DevItem[] = [
  // Day 1: the morning standup
  {
    id: 'dev:waiting-on', text: 'waiting on', meaningVi: 'đang chờ (ai đó, thứ gì đó)',
    useWhenVi: 'Standup, khi việc của bạn phụ thuộc vào người khác. "Waiting for" cũng dùng được.',
    example: "I'm still [[waiting on]] the API keys.", exampleVi: 'Tôi vẫn đang chờ API key.',
    match: "\\bwait(s|ed|ing)? (on|for)\\b", alsoAccept: ['waiting for'],
  },
  {
    id: 'dev:blocked-by', text: 'blocked by', meaningVi: 'bị chặn vì',
    useWhenVi: 'Nêu thứ khiến bạn không làm tiếp được. Luôn có be đứng trước: I\'m blocked.',
    example: "I'm [[blocked by]] a failing test.", exampleVi: 'Tôi đang bị chặn vì một test rớt.',
    match: "\\bblocked (by|on)\\b", alsoAccept: ['blocked on'],
  },
  {
    id: 'dev:move-on-to', text: 'move on to', meaningVi: 'chuyển sang việc tiếp theo',
    useWhenVi: 'Việc trước đã xong, báo việc tiếp theo.',
    example: "Today I'm [[moving on to]] the search page.", exampleVi: 'Hôm nay tôi chuyển sang trang tìm kiếm.',
    match: "\\bmov(e|es|ed|ing) on ?to\\b",
    soundsLikeVi: '"On to" đọc liền thành một từ, chữ "to" chỉ còn /tə/.',
  },
  {
    id: 'dev:so-far', text: 'so far', meaningVi: 'tính đến giờ',
    useWhenVi: 'Báo tình hình khi việc chưa xong hẳn.',
    example: "[[So far]] it looks good.", exampleVi: 'Tính đến giờ thì ổn.',
    match: "\\bso far\\b",
  },
  {
    id: 'dev:in-the-middle-of', text: 'in the middle of', meaningVi: 'đang dở tay',
    useWhenVi: 'Khi ai đó nhắn mà bạn chưa rảnh, hoặc báo việc đang làm dở.',
    example: "I'm [[in the middle of]] a deploy.", exampleVi: 'Tôi đang dở tay deploy.',
    match: "\\bin the middle of\\b",
    soundsLikeVi: 'Chỉ nhấn ở "middle". "In the" và "of" đọc lướt.',
  },
  {
    id: 'dev:as-soon-as', text: 'as soon as', meaningVi: 'ngay khi',
    useWhenVi: 'Hứa làm ngay sau một việc khác. Phía sau dùng hiện tại, không dùng will.',
    example: "I'll merge it [[as soon as]] CI is green.", exampleVi: 'Tôi sẽ merge ngay khi CI xanh.',
    match: "\\bas soon as\\b",
    soundsLikeVi: 'Hai chữ "as" chỉ còn /əz/, nhấn ở "soon".',
  },

  // Day 2: asking another team to unblock you
  {
    id: 'dev:take-a-look', text: 'take a look at', meaningVi: 'xem qua giúp',
    useWhenVi: 'Nhờ review hoặc nhờ xem một lỗi. Nhẹ nhàng hơn "check".',
    example: "Can you [[take a look at]] my PR?", exampleVi: 'Bạn xem qua PR của tôi được không?',
    match: "\\bt(ake|akes|ook|aking|aken) (a|another)( quick)? look\\b", alsoAccept: ['take a quick look at'],
    soundsLikeVi: 'Nghe như hai nhịp: "take" và "look". Chữ "a" và "at" rất ngắn.',
  },
  {
    id: 'dev:reach-out', text: 'reach out to', meaningVi: 'liên hệ, nhắn cho',
    useWhenVi: 'Chủ động nhắn một người hoặc một team mà bạn ít làm việc cùng.',
    example: "I [[reached out to]] the platform team.", exampleVi: 'Tôi đã nhắn cho team platform.',
    match: "\\breach(es|ed|ing)? out\\b",
    soundsLikeVi: 'Đuôi -ed nối sang "out", nghe như "reach-tout".',
  },
  {
    id: 'dev:follow-up', text: 'follow up with', meaningVi: 'hỏi lại, nhắc lại sau',
    useWhenVi: 'Hứa quay lại một việc đang chờ người khác trả lời.',
    example: "I'll [[follow up with]] them tomorrow.", exampleVi: 'Ngày mai tôi sẽ hỏi lại họ.',
    match: "\\bfollow(s|ed|ing)?[- ]up\\b",
  },
  {
    id: 'dev:for-now', text: 'for now', meaningVi: 'tạm thời',
    useWhenVi: 'Cách làm chưa phải cuối cùng, sau này sẽ sửa lại.',
    example: "I'm using fake data [[for now]].", exampleVi: 'Tạm thời tôi dùng dữ liệu giả.',
    match: "\\bfor now\\b",
  },
  {
    id: 'dev:right-away', text: 'right away', meaningVi: 'ngay lập tức',
    useWhenVi: 'Nhận làm luôn, không để sau.',
    example: "I'll fix it [[right away]].", exampleVi: 'Tôi sẽ sửa ngay.',
    match: "\\bright away\\b", soundsLikeVi: 'Âm t nối sang "away", nghe gần như đ.',
  },
  {
    id: 'dev:a-couple-of', text: 'a couple of', meaningVi: 'một hai, một vài',
    useWhenVi: 'Số lượng nhỏ, không cần chính xác. Danh từ theo sau ở số nhiều.',
    example: "I have [[a couple of]] questions about the API.", exampleVi: 'Tôi có vài câu hỏi về API.',
    match: "\\ba couple( of| more)?\\b",
    soundsLikeVi: 'Chữ "of" chỉ còn /ə/, dính liền sau "couple".',
  },

  // Day 3: telling the story of an incident
  {
    id: 'dev:go-down', text: 'go down', meaningVi: 'sập, ngừng hoạt động',
    useWhenVi: 'Nói về server, trang web, dịch vụ. Quá khứ là went down.',
    example: "The API [[went down]] last night.", exampleVi: 'Tối qua API bị sập.',
    match: "\\b(go|goes|went|going|gone) down\\b",
  },
  {
    id: 'dev:for-some-reason', text: 'for some reason', meaningVi: 'không hiểu vì sao',
    useWhenVi: 'Kể một việc lạ mà bạn chưa tìm ra nguyên nhân.',
    example: "[[For some reason]], the job didn't run.", exampleVi: 'Không hiểu vì sao job không chạy.',
    match: "\\bfor some reason\\b",
    soundsLikeVi: '"For some" đọc lướt, nhấn ở "reason".',
  },
  {
    id: 'dev:all-of-a-sudden', text: 'all of a sudden', meaningVi: 'đột nhiên',
    useWhenVi: 'Mở đầu lúc mọi thứ bắt đầu hỏng.',
    example: "[[All of a sudden]], the site got really slow.", exampleVi: 'Đột nhiên trang web rất chậm.',
    match: "\\ball of a sudden\\b",
    soundsLikeVi: '"All of a" đọc liền như một từ, nhấn ở "sudden".',
  },
  {
    id: 'dev:by-accident', text: 'by accident', meaningVi: 'lỡ tay, vô tình',
    useWhenVi: 'Nhận lỗi nhẹ nhàng khi bạn không cố ý.',
    example: "I deleted the file [[by accident]].", exampleVi: 'Tôi lỡ tay xóa file đó.',
    match: "\\b(by accident|accidentally)\\b", alsoAccept: ['accidentally'],
  },
  {
    id: 'dev:run-into', text: 'run into', meaningVi: 'đụng phải một lỗi bất ngờ',
    useWhenVi: 'Gặp lỗi giữa chừng. Quá khứ là ran into.',
    example: "We [[ran into]] a problem with the cache.", exampleVi: 'Chúng tôi gặp phải một lỗi với cache.',
    match: "\\b(run|runs|ran|running) into\\b",
  },
  {
    id: 'dev:up-and-running', text: 'up and running', meaningVi: 'đã chạy lại bình thường',
    useWhenVi: 'Báo hệ thống đã ổn sau sự cố, hoặc đã cài đặt xong.',
    example: "Everything is [[up and running]] again.", exampleVi: 'Mọi thứ đã chạy lại bình thường.',
    match: "\\bup and running\\b", soundsLikeVi: '"And" chỉ còn /ən/, dính liền sau "up".',
  },

  // Day 4: answering review comments
  {
    id: 'dev:the-rest-of', text: 'the rest of', meaningVi: 'phần còn lại của',
    useWhenVi: 'Nói về phần chưa xem, chưa làm.',
    example: "I'll review [[the rest of]] it tomorrow.", exampleVi: 'Ngày mai tôi sẽ review phần còn lại.',
    match: "\\bthe rest of\\b",
    soundsLikeVi: 'Nhấn ở "rest". "The" và "of" rất nhẹ, dễ nghe thành mỗi chữ "rest".',
  },
  {
    id: 'dev:make-sure', text: 'make sure', meaningVi: 'kiểm tra cho chắc',
    useWhenVi: 'Dặn người khác hoặc hứa sẽ kiểm tra. Theo sau là cả một câu.',
    example: "[[Make sure]] the tests pass before you merge.", exampleVi: 'Kiểm tra cho chắc là test đậu rồi hãy merge.',
    match: "\\bma(ke|kes|de|king) sure\\b",
  },
  {
    id: 'dev:get-rid-of', text: 'get rid of', meaningVi: 'bỏ hẳn đi',
    useWhenVi: 'Xóa code cũ, bước thừa, thư viện không còn dùng.',
    example: "Let's [[get rid of]] the old endpoint.", exampleVi: 'Mình bỏ hẳn endpoint cũ đi.',
    match: "\\bg(et|ets|ot|etting) rid of\\b", soundsLikeVi: 'Ba chữ đọc liền, "of" chỉ còn /əv/.',
  },
  {
    id: 'dev:makes-sense', text: 'that makes sense', meaningVi: 'nghe hợp lý đấy',
    useWhenVi: 'Đồng ý với một góp ý hoặc báo là đã hiểu. Một trong những câu dev chat nhiều nhất.',
    example: "[[That makes sense]], I'll change it.", exampleVi: 'Nghe hợp lý đấy, để tôi sửa.',
    match: "\\bma(ke|kes|de) (\\w+ )?sense\\b", alsoAccept: ['makes sense'],
  },
  {
    id: 'dev:good-point', text: 'good point', meaningVi: 'ý hay, tôi chưa nghĩ tới',
    useWhenVi: 'Nhận một góp ý đúng mà bạn đã bỏ sót.',
    example: "[[Good point]], I'll add a test for that.", exampleVi: 'Ý hay đấy, để tôi thêm test cho chỗ đó.',
    match: "\\bgood point\\b",
  },
  {
    id: 'dev:instead-of', text: 'instead of', meaningVi: 'thay vì',
    useWhenVi: 'Đề xuất hoặc giải thích một lựa chọn. Sau đó là danh từ hoặc động từ thêm -ing.',
    example: "Let's use a queue [[instead of]] a cron job.", exampleVi: 'Mình dùng queue thay vì cron job đi.',
    match: "\\binstead of\\b", soundsLikeVi: 'Âm d nối sang "of", chữ "of" chỉ còn /əv/.',
  },
];
