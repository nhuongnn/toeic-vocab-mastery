/** Phrases and grammar that developers use again and again when they explain things on video. */

export interface SpokenPhrase {
  text: string;
  meaningVi: string;
  useWhenVi: string;
  /** Regex source, case-insensitive. */
  match: string;
}

const p = (text: string, match: string, meaningVi: string, useWhenVi: string): SpokenPhrase => ({ text, match, meaningVi, useWhenVi });

export const spokenPhrases: SpokenPhrase[] = [
  p('go ahead and', 'go(?:ing)? ahead and', 'cứ làm luôn, tiến hành làm', 'Báo trước việc mình sắp làm ngay'),
  p("let's say", "let'?s say", 'giả sử, ví dụ như', 'Đưa ra một ví dụ để giải thích'),
  p('take a look at', 'tak(?:e|es|ing) a (?:quick |closer )?look at|took a (?:quick |closer )?look at', 'xem qua, xem thử', 'Mời người nghe xem một thứ'),
  p('as you can see', 'as you can see', 'như bạn thấy', 'Chỉ vào thứ đang hiện trên màn hình'),
  p('make sure', 'mak(?:e|es|ing) sure|made sure', 'đảm bảo, nhớ kiểm tra', 'Nhắc một việc không được quên'),
  p('figure out', 'figur(?:e|es|ed|ing) (?:it |this |that |things )?out', 'tìm ra, hiểu ra', 'Khi phải tự mò để hiểu một vấn đề'),
  p('end up', 'end(?:s|ed|ing)? up', 'rốt cuộc thì, cuối cùng lại', 'Kể kết quả, thường không như dự tính'),
  p('turn out', 'turn(?:s|ed)? out', 'hóa ra là', 'Kể điều bất ngờ vừa phát hiện'),
  p('set up', 'set(?:s|ting)? (?:it |this |that )?up', 'cài đặt, thiết lập', 'Chuẩn bị môi trường, công cụ, dự án'),
  p('spin up', 'spi?u?n(?:s|ning)? up', 'dựng lên, khởi chạy', 'Khởi chạy server, container'),
  p('come up with', '(?:com(?:e|es|ing)|came) up with', 'nghĩ ra', 'Nghĩ ra ý tưởng, cách làm'),
  p('run into', '(?:run(?:s|ning)?|ran) into', 'gặp phải, vướng phải', 'Gặp lỗi hay vấn đề ngoài ý muốn'),
  p('deal with', 'deal(?:s|t|ing)? with', 'xử lý, đối phó với', 'Nói về việc hay vấn đề phải lo'),
  p('get rid of', '(?:get(?:s|ting)?|got) rid of', 'bỏ đi, loại bỏ', 'Xóa thứ không cần nữa'),
  p('keep in mind', 'keep(?:ing)? (?:that |this )?in mind', 'lưu ý, nhớ rằng', 'Nhắc điều cần nhớ khi làm'),
  p('keep track of', '(?:keep(?:s|ing)?|kept) track of', 'theo dõi, ghi lại', 'Theo dõi trạng thái, số lượng'),
  p('rely on', 'rel(?:y|ies|ied|ying) on', 'dựa vào, phụ thuộc vào', 'Nói một phần cần phần khác để chạy'),
  p('point out', 'point(?:s|ed|ing)? out', 'chỉ ra', 'Nhấn vào một điều đáng chú ý'),
  p('walk through', 'walk(?:s|ed|ing)? (?:you |us |me )?through', 'đi qua từng bước, hướng dẫn từng bước', 'Giải thích code hay quy trình theo thứ tự'),
  p('dive into', '(?:div(?:e|es|ed|ing)|dove) (?:deep(?:er)? |right )?into', 'đi sâu vào', 'Bắt đầu phần chi tiết'),
  p('jump into', 'jump(?:s|ed|ing)? (?:right |straight )?into', 'bắt tay vào ngay', 'Bắt đầu luôn, không dài dòng'),
  p('get started', '(?:get(?:s|ting)?|got) started', 'bắt đầu', 'Mở đầu phần thực hành'),
  p('under the hood', 'under the hood', 'bên trong, ở tầng dưới', 'Nói về cách một thứ thực sự hoạt động'),
  p('out of the box', 'out of the box', 'có sẵn, dùng được ngay', 'Tính năng không cần cài thêm'),
  p('behind the scenes', 'behind the scenes', 'ở phía sau, ngầm bên trong', 'Việc hệ thống tự làm mà ta không thấy'),
  p('by default', 'by default', 'mặc định', 'Nói giá trị hay hành vi khi chưa chỉnh gì'),
  p('from scratch', 'from scratch', 'từ con số không', 'Làm mới hoàn toàn'),
  p('on top of', 'on top of', 'dựa trên nền, thêm vào', 'Xây thêm lên thứ đã có'),
  p('in terms of', 'in terms of', 'xét về mặt', 'Giới hạn khía cạnh đang nói'),
  p('when it comes to', 'when it comes to', 'khi nói đến, về khoản', 'Chuyển sang một chủ đề'),
  p('at the end of the day', 'at the end of the day', 'xét cho cùng', 'Chốt lại điều quan trọng nhất'),
  p('for the most part', 'for the most part', 'phần lớn, nhìn chung', 'Nói đúng trong đa số trường hợp'),
  p('a bunch of', 'a (?:whole )?bunch of', 'một đống, nhiều', 'Nói số lượng nhiều một cách thân mật'),
  p('a couple of', 'a couple (?:of|more)', 'một vài', 'Nói số lượng ít, khoảng hai ba'),
  p('all of a sudden', 'all of a sudden', 'đột nhiên', 'Kể việc xảy ra bất ngờ'),
  p('kind of', 'kind of|kinda', 'kiểu như, hơi hơi', 'Nói giảm, nói không chắc lắm'),
  p('sort of', 'sort of', 'kiểu như, đại loại', 'Nói giảm, giống "kind of"'),
  p('pretty much', 'pretty much', 'gần như, cơ bản là', 'Nói gần đúng hoàn toàn'),
  p('at least', 'at least', 'ít nhất', 'Nêu mức tối thiểu'),
  p('as well', 'as well(?! as)', 'cũng, nữa', 'Thêm một ý vào cuối câu'),
  p('as long as', 'as long as', 'miễn là', 'Nêu điều kiện'),
  p('instead of', 'instead of', 'thay vì', 'So hai cách làm'),
  p('rather than', 'rather than', 'thay vì, hơn là', 'So hai cách và chọn một'),
  p('that way', 'that way', 'như vậy thì', 'Nêu lợi ích của việc vừa nói'),
  p('the reason why', 'the (?:main |only |whole )?reason (?:why|that|is|for)', 'lý do là', 'Giải thích vì sao'),
  p('the thing is', 'the thing is', 'vấn đề là', 'Dẫn vào điểm mấu chốt hoặc điểm trừ'),
  p('I mean', 'i mean', 'ý mình là', 'Nói rõ lại ý vừa nói'),
  p('you know', 'you know(?=,|\\s(?:it|the|i|we|if|when|that|like))', 'bạn biết đấy', 'Câu đệm khi đang nói'),
  p('feel free to', 'feel free to', 'cứ thoải mái', 'Mời người khác làm gì đó'),
  p('it depends', 'it (?:really |all )?depends', 'còn tùy', 'Trả lời khi không có đáp án chung'),
  p('it makes sense', '(?:mak(?:e|es|ing)|made) (?:a lot of |more |perfect |no )?sense', 'hợp lý, dễ hiểu', 'Đồng ý hoặc xác nhận đã hiểu'),
  p('for free', 'for free', 'có luôn không cần làm gì, miễn phí', 'Lợi ích đi kèm mà không tốn công'),
  p('trade-off', 'trade-?\\s?offs?', 'sự đánh đổi', 'So điểm được và điểm mất'),
  p('scale up', 'scal(?:e|es|ed|ing) (?:up|out|down)', 'tăng, giảm quy mô', 'Nói về tải và số máy chủ'),
  p('move on', 'mov(?:e|es|ed|ing) on', 'chuyển sang phần tiếp', 'Kết thúc một phần'),
  p('wrap up', 'wrap(?:s|ped|ping)? (?:it |this |things )?up', 'kết thúc, gói lại', 'Kết thúc video hay công việc'),
  p('check out', 'check(?:s|ed|ing)? (?:it |this |that |them )?out', 'xem thử', 'Giới thiệu một thứ nên xem'),
  p('go over', '(?:go(?:es|ing)?|went) over', 'xem qua, giải thích lần lượt', 'Trình bày một danh sách'),
  p('no longer', 'no longer', 'không còn nữa', 'Nói điều trước đúng, giờ không'),
  p('so far', 'so far', 'cho tới giờ', 'Tóm tắt phần đã làm'),
  p('right away', 'right away', 'ngay lập tức', 'Việc xảy ra tức thì'),
  p('on the other hand', 'on the other hand', 'mặt khác', 'Đưa ra ý trái lại'),
  p('at scale', 'at scale', 'ở quy mô lớn', 'Nói về hệ thống nhiều người dùng'),
];

export interface SpokenGrammar {
  id: string;
  titleVi: string;
  form: string;
  useVi: string;
  match: string;
}

const PARTICIPLE =
  '(?:\\w{2,}ed|been|become|begun|broken|brought|built|chosen|come|done|drawn|driven|found|forgotten|given|gone|got|gotten|grown|had|heard|held|hidden|kept|known|learned|left|lost|made|meant|met|paid|put|read|run|said|seen|sent|set|shown|sold|spent|split|spoken|stored|taken|taught|thought|told|understood|used|won|written)';
const ADVERB = '(?:(?:not|also|just|already|never|always|actually|really|only|probably|now|then|still|ever|\\w{3,}ly) )?';

export const spokenGrammar: SpokenGrammar[] = [
  {
    id: 'going-to', titleVi: 'Sắp làm: be going to', form: 'am/is/are + going to + động từ',
    useVi: 'Báo việc sắp làm. Khi nói nhanh thành "gonna". Trong video hướng dẫn, gần như bước nào cũng dùng.',
    match: "(?:'m|'re|'s|am|are|is) " + ADVERB + '(?:going to(?! the\\b)|gonna) \\w+',
  },
  {
    id: 'present-perfect', titleVi: 'Hiện tại hoàn thành', form: 'have/has + V3',
    useVi: 'Việc đã xảy ra và còn liên quan tới bây giờ, không nói rõ lúc nào.',
    match: `(?:have|has|(?:i|you|we|they)'ve) ${ADVERB}(?!to\\b)${PARTICIPLE}\\b`,
  },
  {
    id: 'passive', titleVi: 'Bị động', form: 'be + V3',
    useVi: 'Khi việc được làm quan trọng hơn người làm: request được gửi, dữ liệu được lưu.',
    match: `(?:is|are|was|were|be|been|being|gets?|got) ${ADVERB}(?!been\\b|become\\b|gone\\b|come\\b|started\\b|excited\\b|interested\\b|supposed\\b|used to\\b)${PARTICIPLE}\\b`,
  },
  {
    id: 'relative', titleVi: 'Mệnh đề quan hệ', form: 'danh từ + that/which/who + động từ',
    useVi: 'Nói rõ thêm về thứ vừa nhắc, để không phải tách thành hai câu.',
    match: '(?:(?:a|an|the|this|one|every|any|some) (?:\\w+ ){1,2}(?:that|who)|something that|anything that|everything that|, which) (?:is|are|was|were|has|have|can|will|does|\\w+s|we|you|i|they)\\b',
  },
  {
    id: 'indirect-question', titleVi: 'Câu hỏi nằm trong câu', form: 'từ để hỏi + chủ ngữ + động từ',
    useVi: 'Sau "how, what, why" là thứ tự câu thường, không đảo: "how it works", không phải "how does it work".',
    match: '(?:see|know|understand|show(?: you)?|explain|wonder(?:ing)?|learn|decide|tell(?: you)?|sure|about|is|at) (?:how|what|why|where) (?:i|you|we|they|it|this|that|the \\w+) (?!to\\b)\\w+',
  },
  {
    id: 'how-to', titleVi: 'Từ để hỏi + to', form: 'how/what/where + to + động từ',
    useVi: 'Nói cách làm hay việc cần làm một cách ngắn gọn. Không dùng làm câu hỏi đứng riêng.',
    match: '(?:how|what|where|when|which one) to \\w+',
  },
  {
    id: 'if-will', titleVi: 'If: điều có thể xảy ra', form: 'If + hiện tại, ... will/can/hiện tại',
    useVi: 'Nêu điều kiện thật. Sau "if" dùng hiện tại, không dùng "will".',
    match: "\\bif (?:i|you|we|they|it|this|that|the \\w+|there) (?!were\\b|was\\b|had\\b|could\\b|would\\b)\\w+",
  },
  {
    id: 'would', titleVi: 'Giả định: would', form: 'would + động từ',
    useVi: 'Nói điều giả định, hoặc nói ý kiến cho mềm hơn: "I would use…".',
    match: "(?:would|(?:i|you|we|they)'d) " + ADVERB + '(?!(?:i|you|we|they|it|he|she|the|this|that)\\b|better\\b|been\\b)(?:be|have|use|say|want|need|like|\\w+)\\b',
  },
  {
    id: 'perfect-modal', titleVi: 'Đáng lẽ, có lẽ đã', form: 'should/could/would/might + have + V3',
    useVi: 'Nói về việc đã qua: đáng lẽ nên làm, hoặc đoán điều đã xảy ra.',
    match: `(?:should|could|would|might|must)(?:n't| not)?(?: have|'ve) ${PARTICIPLE}\\b`,
  },
  {
    id: 'past-continuous', titleVi: 'Quá khứ tiếp diễn', form: 'was/were + V-ing',
    useVi: 'Việc đang diễn ra ở một lúc trong quá khứ, thường khi có việc khác xen vào.',
    match: `(?:was|were) ${ADVERB}(?!going to\\b|nothing\\b|something\\b|anything\\b|everything\\b|interesting\\b|amazing\\b)\\w{2,}ing\\b`,
  },
  {
    id: 'used-to', titleVi: 'Trước đây thường: used to', form: 'used to + động từ',
    useVi: 'Việc trước đây đúng, giờ không còn. Khác với "is used to do": được dùng để làm gì.',
    match: '(?:i|you|we|they|he|she|people|it|that|there) used to \\w+',
  },
  {
    id: 'let-help', titleVi: 'Let / make / help + động từ', form: 'let/make/help + người, vật + động từ',
    useVi: 'Cho phép hay giúp ai làm gì. Động từ sau để nguyên, không thêm "to" sau "let" và "make".',
    match: '(?:lets?|makes?|helps?|helping) (?:you|us|me|them|it|him|her) (?!to\\b|a\\b|the\\b|in\\b|out\\b|up\\b|with\\b|so\\b|more\\b|very\\b|for\\b|and\\b|uh\\b|um\\b)[a-z]{2,}\\b',
  },
  {
    id: 'comparative', titleVi: 'So sánh hơn', form: 'tính từ-er / more + tính từ + than',
    useVi: 'So hai công cụ, hai cách làm.',
    match: '(?:(?:much |a lot |way |even |slightly )?(?:more|less) (?:\\w+ )?than|(?:much |a lot |way |even )?(?:bett|fast|slow|bigg|small|larg|cheap|eas|high|low|long|short|simpl|clean|old|new|strong|wors)(?:i?er|e) than)\\b',
  },
];
