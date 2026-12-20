import type { DevItem } from '@/types/dev-english';
import { week4Items } from './week4-items';

/**
 * Week 3: telling teammates what you did. Phrases were chosen from counts over 1,244 developer podcast
 * episodes and 990,000 developer chat messages, or heard in this week's clips. Sentences are our own.
 */
const week3Items: DevItem[] = [
  // Day 1: what you did yesterday
  {
    id: 'dev:was-working-on', text: "I was working on…", meaningVi: 'lúc đó tôi đang làm…',
    useWhenVi: 'Mở đầu khi kể việc hôm qua hoặc kể lại một sự cố.',
    example: "[[I was working on]] the installer when the build broke.", exampleVi: 'Tôi đang làm trình cài đặt thì build hỏng.',
    match: "\\b(was|were) working on\\b", alsoAccept: ['was working on'],
  },
  {
    id: 'dev:spent-most-of', text: 'I spent most of yesterday …-ing', meaningVi: 'gần như cả ngày hôm qua tôi…',
    useWhenVi: 'Standup, khi một việc chiếm gần hết ngày. Sau đó là động từ thêm -ing.',
    example: "[[I spent most of yesterday]] fixing flaky tests.", exampleVi: 'Gần như cả ngày hôm qua tôi sửa các test lúc đậu lúc rớt.',
    match: "\\bspent (most of|all|half of|the whole|a (few|couple)|two|three|\\d+)\\b", alsoAccept: ['spent most of yesterday'],
  },
  {
    id: 'dev:turns-out', text: 'it turns out', meaningVi: 'hóa ra là',
    useWhenVi: 'Báo điều vừa phát hiện, thường là nguyên nhân bất ngờ. Khi chat có thể bỏ "it".',
    example: "[[It turns out]] the token had expired.", exampleVi: 'Hóa ra token đã hết hạn.',
    match: "\\bturn(s|ed) out\\b", alsoAccept: ['turns out', 'it turned out', 'turned out'],
    soundsLikeVi: 'Chữ "it" gần như biến mất, còn "turns out" đọc liền như một từ.',
  },
  {
    id: 'dev:end-up', text: 'end up …-ing', meaningVi: 'rốt cuộc thì lại…',
    useWhenVi: 'Kết quả khác với dự định ban đầu. Theo sau là động từ thêm -ing.',
    example: "I [[ended up]] rewriting the whole script.", exampleVi: 'Rốt cuộc tôi viết lại cả script.',
    match: "\\bend(s|ed|ing)? up\\b",
    soundsLikeVi: '"Ended up" đọc liền như một từ, nhấn ở "up".',
  },
  {
    id: 'dev:struggle-with', text: 'struggle with', meaningVi: 'chật vật với',
    useWhenVi: 'Nói thật là mình đang gặp khó mà không than vãn.',
    example: "I'm still [[struggling with]] the Windows build.", exampleVi: 'Tôi vẫn đang chật vật với bản build trên Windows.',
    match: "\\bstruggl(e|es|ed|ing) with\\b",
  },
  {
    id: 'dev:kind-of', text: 'kind of', meaningVi: 'hơi, kiểu như',
    useWhenVi: 'Nói giảm cho câu bớt gắt. Khi chat hay viết "kinda".',
    example: "The API docs are [[kind of]] confusing.", exampleVi: 'Tài liệu API hơi khó hiểu.',
    match: "\\b(kind of|kinda)\\b", alsoAccept: ['kinda'],
    soundsLikeVi: 'Đọc gần như "kinda", chữ "of" chỉ còn một âm rất ngắn.',
  },
  {
    id: 'dev:basically', text: 'basically', meaningVi: 'nói đơn giản thì',
    useWhenVi: 'Trước khi tóm gọn một chuyện kỹ thuật.',
    example: "It [[basically]] wraps the old API.", exampleVi: 'Nói đơn giản thì nó bọc lại API cũ.',
    match: "\\bbasically\\b", soundsLikeVi: 'Chỉ đọc ba âm tiết, bỏ hẳn phần "al".',
  },
  {
    id: 'dev:not-familiar-with', text: "I'm not familiar with", meaningVi: 'tôi không rành về',
    useWhenVi: 'Lịch sự hơn "I don\'t know" khi bị hỏi về phần mình chưa đụng tới.',
    example: "[[I'm not familiar with]] that part of the codebase.", exampleVi: 'Tôi không rành phần đó của codebase.',
    match: "\\b(un)?familiar with\\b", alsoAccept: ['not familiar with'],
  },
  {
    id: 'dev:wrap-up', text: 'wrap up', meaningVi: 'làm nốt cho xong',
    useWhenVi: 'Việc gần xong, chỉ còn phần cuối.',
    example: "I'll [[wrap up]] the PR this morning.", exampleVi: 'Sáng nay tôi sẽ làm nốt PR.',
    match: "\\bwrap(s|ped|ping)?( \\w+)? up\\b",
  },
  {
    id: 'dev:get-it-working', text: 'get it working', meaningVi: 'làm cho nó chạy được',
    useWhenVi: 'Báo đã qua được chỗ kẹt, dù chưa hẳn gọn đẹp.',
    example: "I finally [[got it working]] on Windows.", exampleVi: 'Cuối cùng tôi cũng làm cho nó chạy được trên Windows.',
    match: "\\bg(et|ot|etting)\\b.{0,20}\\bworking\\b",
    soundsLikeVi: '"Got it" đọc liền, âm t ở giữa nghe gần như đ.',
  },

  // Day 2: a bug that only happens in production
  {
    id: 'dev:took-me-a-while', text: 'it took me a while to…', meaningVi: 'tôi mất khá lâu mới…',
    useWhenVi: 'Giải thích vì sao việc chậm. Thay "a while" bằng "a week", "two hours" đều được.',
    example: "[[It took me a while to]] find the bug.", exampleVi: 'Tôi mất khá lâu mới tìm ra lỗi.',
    match: "\\b(took|takes|take) (me|us|him|her|them) \\w+", alsoAccept: ['took me a while to'],
  },
  {
    id: 'dev:works-locally', text: 'it works fine locally', meaningVi: 'trên máy tôi thì chạy bình thường',
    useWhenVi: 'Khi lỗi chỉ xuất hiện ở môi trường khác.',
    example: "[[It works fine locally]], but CI is red.", exampleVi: 'Trên máy tôi chạy bình thường, nhưng CI báo đỏ.',
    match: "\\bwork(s|ed|ing)?( \\w+){0,3} (locally|on my machine)\\b", alsoAccept: ['works fine locally', 'it works locally', 'works locally'],
  },
  {
    id: 'dev:only-happens-in', text: 'it only happens in production', meaningVi: 'nó chỉ xảy ra trên production',
    useWhenVi: 'Thu hẹp phạm vi lỗi cho người đang giúp mình.',
    example: "[[It only happens in production]], never on staging.", exampleVi: 'Nó chỉ xảy ra trên production, không bao giờ trên staging.',
    match: "\\bonly (happen|happens|happened|happening|occurs?|breaks?|broke|fails?|failed)( \\w+)? (in|on|with|when)\\b",
    alsoAccept: ['only happens in production', 'it only happens in prod', 'only happens in prod'],
  },
  {
    id: 'dev:reproduce', text: 'reproduce', meaningVi: 'tái hiện lỗi',
    useWhenVi: 'Nói với QA hoặc khách hàng. Trong chat dev hay viết tắt "repro".',
    example: "I can't [[reproduce]] it on staging.", exampleVi: 'Tôi không tái hiện được lỗi trên staging.',
    match: "\\b(reproduc(e|es|ed|ing)|repro)\\b", alsoAccept: ['repro'],
  },
  {
    id: 'dev:the-specifics', text: 'the specifics', meaningVi: 'chi tiết cụ thể',
    useWhenVi: 'Khi chỉ nhớ đại ý, hoặc hứa sẽ gửi chi tiết sau.',
    example: "I don't remember [[the specifics]], but it was a caching issue.", exampleVi: 'Tôi không nhớ chi tiết, nhưng đó là lỗi liên quan tới cache.',
    match: "\\bspecifics\\b", alsoAccept: ['specifics'],
  },
  {
    id: 'dev:as-silly-as', text: 'something as silly as', meaningVi: 'chỉ vì một chuyện ngớ ngẩn như',
    useWhenVi: 'Kể nguyên nhân nhỏ mà gây hậu quả lớn.',
    example: "It was [[something as silly as]] a missing comma.", exampleVi: 'Chỉ vì một chuyện ngớ ngẩn như thiếu dấu phẩy.',
    match: "\\bas (silly|simple|small|dumb) as\\b", alsoAccept: ['as silly as'],
  },
  {
    id: 'dev:look-into', text: 'look into', meaningVi: 'tìm hiểu, xem xét nguyên nhân',
    useWhenVi: 'Nhận việc điều tra mà chưa hứa sẽ sửa được.',
    example: "I'll [[look into]] it this afternoon.", exampleVi: 'Chiều nay tôi sẽ xem xét.',
    match: "\\blook(s|ed|ing)? into\\b",
    soundsLikeVi: 'Âm k của "look" dính liền sang "into".',
  },
  {
    id: 'dev:track-down', text: 'track down', meaningVi: 'lần ra, truy ra',
    useWhenVi: 'Tìm ra nguồn gốc sau một quá trình dò.',
    example: "We finally [[tracked down]] the memory leak.", exampleVi: 'Cuối cùng chúng tôi cũng lần ra chỗ rò bộ nhớ.',
    match: "\\btrack(s|ed|ing)?( \\w+)? down\\b",
  },
  {
    id: 'dev:roll-back', text: 'roll back', meaningVi: 'quay về bản trước',
    useWhenVi: 'Khi bản deploy mới gây lỗi.',
    example: "We had to [[roll back]] the release.", exampleVi: 'Chúng tôi phải quay về bản trước.',
    match: "\\broll(s|ed|ing)?( \\w+)? back\\b|\\brollback\\b",
  },
  {
    id: 'dev:every-time', text: 'every time', meaningVi: 'lần nào cũng',
    useWhenVi: 'Cho biết lỗi ổn định, không phải lúc có lúc không. Viết rời hai chữ.',
    example: "It crashes [[every time]] I open the settings page.", exampleVi: 'Lần nào mở trang cài đặt nó cũng sập.',
    match: "\\bevery time\\b",
  },

  // Day 3: telling how you debugged something
  {
    id: 'dev:figure-out', text: 'figure out', meaningVi: 'tìm ra, hiểu ra',
    useWhenVi: 'Cụm dev dùng nhiều nhất khi nói về gỡ lỗi. Tự nhiên hơn "find the reason".',
    example: "I couldn't [[figure out]] why the test was failing.", exampleVi: 'Tôi không hiểu ra vì sao test rớt.',
    match: "\\bfigur(e|es|ed|ing)( \\w+)? out\\b",
    soundsLikeVi: 'Âm r cuối "figure" dính sang "out", nghe như một từ.',
  },
  {
    id: 'dev:realized-that', text: 'then I realized…', meaningVi: 'rồi tôi nhận ra…',
    useWhenVi: 'Bước ngoặt khi kể chuyện gỡ lỗi.',
    example: "[[Then I realized]] I was using the wrong config.", exampleVi: 'Rồi tôi nhận ra mình đang dùng sai cấu hình.',
    match: "\\breali[sz]ed\\b", alsoAccept: ['I realized', 'then I realised', 'and then I realized'],
  },
  {
    id: 'dev:getting-called', text: "isn't getting called", meaningVi: 'không được gọi tới',
    useWhenVi: 'Hàm, hook hoặc webhook không chạy. "Get" + động từ dạng 3 là cách nói bị động khi trò chuyện.',
    example: "The webhook [[isn't getting called]].", exampleVi: 'Webhook không được gọi tới.',
    match: "\\bget(s|ting)? (called|triggered|executed|fired|invoked)\\b|\\bgot (called|triggered|executed|fired|invoked)\\b",
    alsoAccept: ['is not getting called', 'getting called'],
  },
  {
    id: 'dev:at-least', text: 'at least', meaningVi: 'ít nhất',
    useWhenVi: 'Ước lượng thời gian hoặc số lượng ở mức tối thiểu.',
    example: "It'll take [[at least]] two days.", exampleVi: 'Sẽ mất ít nhất hai ngày.',
    match: "\\bat least\\b", soundsLikeVi: 'Âm t của "at" gần như không nghe thấy.',
  },
  {
    id: 'dev:day-and-a-half', text: 'a day and a half', meaningVi: 'một ngày rưỡi',
    useWhenVi: 'Nói thời lượng lẻ. Không nói "one day half".',
    example: "I lost [[a day and a half]] on that bug.", exampleVi: 'Tôi mất một ngày rưỡi vì lỗi đó.',
    match: "\\b(day|hour|week|month|year) and a half\\b",
  },
  {
    id: 'dev:stuck-on', text: 'stuck on', meaningVi: 'đang kẹt ở',
    useWhenVi: 'Nêu blocker trong standup.',
    example: "I'm [[stuck on]] the auth flow.", exampleVi: 'Tôi đang kẹt ở luồng đăng nhập.',
    match: "\\bstuck (on|with|at|in)\\b",
  },
  {
    id: 'dev:waste-time', text: 'waste time on', meaningVi: 'tốn công vô ích vào',
    useWhenVi: 'Cảnh báo người khác khỏi đi vào vết xe đổ.',
    example: "Don't [[waste time on]] that, it's a known issue.", exampleVi: 'Đừng tốn công vào chỗ đó, lỗi này đã biết rồi.',
    match: "\\bwast(e|es|ed|ing)( \\w+){1,3} (on|trying)\\b",
  },
  {
    id: 'dev:narrow-down', text: 'narrow it down', meaningVi: 'khoanh vùng',
    useWhenVi: 'Đang loại trừ dần để tìm nguyên nhân.',
    example: "I [[narrowed it down]] to the cache layer.", exampleVi: 'Tôi khoanh vùng được là ở tầng cache.',
    match: "\\bnarrow(s|ed|ing)?( \\w+)? down\\b",
  },
  {
    id: 'dev:root-cause', text: 'root cause', meaningVi: 'nguyên nhân gốc',
    useWhenVi: 'Phân biệt với triệu chứng hoặc cách vá tạm.',
    example: "We still don't know the [[root cause]].", exampleVi: 'Chúng tôi vẫn chưa biết nguyên nhân gốc.',
    match: "\\broot causes?\\b",
  },
  {
    id: 'dev:misconfigured', text: 'misconfigured', meaningVi: 'bị cấu hình sai',
    useWhenVi: 'Nói về môi trường, server, biến môi trường.',
    example: "The load balancer was [[misconfigured]].", exampleVi: 'Bộ cân bằng tải bị cấu hình sai.',
    match: "\\bmisconfigur(e|ed|ation)\\b",
  },

  // Day 4: short updates during the day
  {
    id: 'dev:pull-down', text: 'pull down', meaningVi: 'kéo code về máy',
    useWhenVi: 'Lấy repo hoặc nhánh về để chạy thử.',
    example: "Can you [[pull down]] my branch and try it?", exampleVi: 'Bạn kéo nhánh của tôi về chạy thử được không?',
    match: "\\bpull(s|ed|ing)?( \\w+){0,3} down\\b",
  },
  {
    id: 'dev:make-changes', text: 'make changes', meaningVi: 'sửa, thay đổi',
    useWhenVi: 'Dùng "make", không dùng "do changes".',
    example: "I [[made a few changes]] to the config.", exampleVi: 'Tôi sửa vài chỗ trong cấu hình.',
    match: "\\b(make|makes|made|making)( \\w+){0,3} changes?\\b", alsoAccept: ['made some changes', 'made changes'],
  },
  {
    id: 'dev:see-if-it-works', text: 'see if it works', meaningVi: 'xem có chạy không',
    useWhenVi: 'Thử một cách sửa mà chưa chắc.',
    example: "Let me restart it and [[see if it works]].", exampleVi: 'Để tôi khởi động lại xem có chạy không.',
    match: "\\bsee if (it|that|this|the|they|there)\\b",
  },
  {
    id: 'dev:having-an-issue-with', text: "I'm having an issue with", meaningVi: 'tôi đang gặp vấn đề với',
    useWhenVi: 'Mở đầu tin nhắn nhờ giúp.',
    example: "[[I'm having an issue with]] the staging database.", exampleVi: 'Tôi đang gặp vấn đề với database ở staging.',
    match: "\\b(have|having|had|has) (an |some |the same |this )?(issue|issues|problem|problems|trouble) with\\b",
    alsoAccept: ['having an issue with', "I'm having issues with"],
  },
  {
    id: 'dev:get-back-to', text: "I'll get back to you", meaningVi: 'tôi sẽ trả lời bạn sau',
    useWhenVi: 'Chưa có câu trả lời ngay nhưng vẫn giữ lời hứa.',
    example: "Let me check and [[I'll get back to you]].", exampleVi: 'Để tôi kiểm tra rồi trả lời bạn sau.',
    match: "\\b(get|getting|got) back to\\b", alsoAccept: ['get back to you'],
  },
  {
    id: 'dev:sidetracked', text: 'get sidetracked', meaningVi: 'bị cuốn sang việc khác',
    useWhenVi: 'Giải thích vì sao việc chính chưa xong.',
    example: "Sorry, I [[got sidetracked]] by a production issue.", exampleVi: 'Xin lỗi, tôi bị cuốn sang một sự cố trên production.',
    match: "\\bside ?tracked\\b", alsoAccept: ['sidetracked'],
  },
  {
    id: 'dev:pretty-much', text: 'pretty much', meaningVi: 'gần như, cơ bản là',
    useWhenVi: 'Gần xong hoặc gần đúng. "It\'s pretty much done."',
    example: "The migration is [[pretty much]] done.", exampleVi: 'Phần migration gần như xong.',
    match: "\\bpretty much\\b", soundsLikeVi: 'Âm t trong "pretty" nghe gần như đ.',
  },
  {
    id: 'dev:on-my-plate', text: 'on my plate', meaningVi: 'việc đang phải lo',
    useWhenVi: 'Nói khéo rằng mình đang nhiều việc.',
    example: "I have a lot [[on my plate]] this week.", exampleVi: 'Tuần này tôi có rất nhiều việc.',
    match: "\\bon (my|your|his|her|our|their) plate\\b",
  },
  {
    id: 'dev:still-working-on', text: 'still working on', meaningVi: 'vẫn đang làm',
    useWhenVi: 'Cập nhật ngắn khi chưa xong. Khi chat có thể bỏ "I\'m".',
    example: "I'm [[still working on]] the login page.", exampleVi: 'Tôi vẫn đang làm trang đăng nhập.',
    match: "\\bstill (working|looking|waiting) (on|into|for)\\b",
  },
  {
    id: 'dev:should-be-done-by', text: 'it should be done by…', meaningVi: 'dự kiến muộn nhất … là xong',
    useWhenVi: 'Hứa hạn một cách an toàn. "By Friday" tính cả thứ Sáu.',
    example: "[[It should be done by]] Friday.", exampleVi: 'Dự kiến muộn nhất thứ Sáu là xong.',
    match: "\\bshould be (done|ready|finished|up|live) (by|in|today|tomorrow|soon)\\b", alsoAccept: ['should be done by'],
  },
];

export const devItems: DevItem[] = [...week3Items, ...week4Items];

const byId = new Map(devItems.map((item) => [item.id, item]));

export function getDevItem(id: string): DevItem | undefined {
  return byId.get(id);
}
