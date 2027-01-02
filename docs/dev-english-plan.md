# Dev English: kế hoạch triển khai

Phần học tiếng Anh cho software engineer, tách khỏi phần TOEIC. Trạng thái: **giai đoạn 1 xong, đang chờ học thử một tuần**. Mở ở `/dev-english`.

Ưu tiên hiện tại: **nghe và chat (gõ chữ)**, trên nền từ vựng và ngữ pháp vững. Nói chuyển sang vòng 2.

## 1. Mục tiêu

Lộ trình 24 tuần chia hai vòng. Thời lượng đã chốt: **45 phút/buổi, 5 buổi/tuần**.

### Vòng 1, tuần 1–12: nghe và chat

| Mảng | Đích sau 12 tuần | Cách đo |
|---|---|---|
| Nghe | Theo được dev nói ở khoảng 170 từ/phút | % chép đúng trên đoạn chưa từng nghe |
| Chat | Trao đổi công việc 10–15 lượt mà không cần gợi ý hay dịch | Số lỗi trên 100 từ, số lần phải mở gợi ý |
| Từ vựng | Khoảng 600 từ và cụm, **nghe ra và gõ được** | Kiểm tra bằng tai và bằng cách gõ |
| Ngữ pháp | 6 nhóm cấu trúc dùng nhiều nhất khi trao đổi | Lỗi lặp lại trong tin nhắn của chính bạn |

### Vòng 2, tuần 13–24: thêm nói

Dùng lại những gì đã nghe và gõ ở vòng 1, chuyển thành lời nói. Thêm 600 từ và cụm, 6 nhóm cấu trúc còn lại.

Đo ở tuần 0, 6, 12, 18, 24 bằng cùng một dạng bài. Không có điểm TOEIC hay thang band.

## 2. Số liệu làm căn cứ

Tôi đếm thử trên transcript podcast của Changelog (Go Time, JS Party, The Changelog và 3 show khác): **1.244 tập, 13,8 triệu từ** do dev nói với nhau.

### Từ vựng

| Bộ từ | Độ phủ lời nói của dev |
|---|---|
| NGSL-Spoken, 721 từ | 86,5% |
| NGSL, 2.809 từ | 95,0% |
| 3.162 từ hay gặp nhất trong chính bộ podcast | 98% |

Độ phủ đã tính cả tên riêng (3,5%).

- **Nền chung quan trọng hơn thuật ngữ.** Phần lớn những gì dev nói là từ phổ thông. Nghiên cứu cũng cho rằng 2.000–3.000 họ từ là đủ 95% độ phủ khi nghe hội thoại.
- Ngoài NGSL, có **1.192 từ** xuất hiện ở ít nhất 5% số tập. App hiện chỉ có 257 từ trong đó.
- Nhóm đáng học nhất là 506 từ xuất hiện ở ít nhất 10% số tập. App còn thiếu 368.
- Từ thiếu không chỉ là thuật ngữ: `straightforward`, `tricky`, `tweak`, `downside`, `nuance`, `neat`, `accidentally`, `honestly`.

### Cụm từ

Cụm quyết định độ trôi chảy là cụm nối ý, không phải thuật ngữ:

| Cụm | % số tập | Cụm | % số tập |
|---|---|---|---|
| `in terms of` | 79% | `end up` | 63% |
| `figure out` | 77% | `come up with` | 41% |
| `I feel like` | 76% | `turns out` | 35% |
| `make sure` | 73% | `under the hood` | 14% |
| `or something like that` | 68% | `race condition` | 1% |

### Ngữ pháp, số lần trên 10.000 từ

| Cấu trúc | Tần suất | Cấu trúc | Tần suất |
|---|---|---|---|
| Nói giảm: `I think`, `kind of`, `probably` | 113 | Câu tường thuật | 11 |
| Hiện tại hoàn thành | 50 | `if` + `will / can` | 6 |
| Mệnh đề quan hệ | 37 | `if` + `would / could` | 4 |
| `be going to` | 28 | `would / should have` + V3 | 3 |
| Bị động | 28 | Quá khứ hoàn thành | 2 |
| Câu hỏi lồng: `I don't know why…` | 17 | `I wish` | 0,5 |
| Quá khứ tiếp diễn | 17 | | |

Thì hiện tại đơn và quá khứ đơn không đếm được bằng cách này, nhưng chắc chắn là nền tảng nên vẫn học đầu tiên.

Phần Grammar hiện có trong app có 2 bài về đảo ngữ và subjunctive, hợp cho văn viết và thi TOEIC. Lộ trình này bỏ qua hai bài đó.

### Tốc độ nói

Trung vị **174 từ/phút**, phần lớn nằm trong 138–200. App đang để giọng đọc mặc định ở 0.9x, nên luyện nghe bằng giọng máy hiện tại là chưa đủ.

### Dev thật chat thế nào

Đếm trên khoảng 990.000 tin nhắn Discord của cộng đồng Python và Go (bộ DISCO, 2019–2020):

| Đặc điểm | Số liệu | Ý nghĩa cho bài học |
|---|---|---|
| Độ dài một tin | Trung vị 6 từ, 75% không quá 11 từ | Luyện câu ngắn, nhanh. Không luyện viết đoạn văn |
| Gửi nhiều tin liên tiếp | 24% lượt | Cho phép tách ý thành nhiều tin |
| Viết thường chữ đầu | 57% | Không tính là lỗi |
| Không có dấu chấm cuối | 82% | Không tính là lỗi |

Những việc hay làm nhất khi chat: đề xuất (`you can`, `maybe`, `I'd`), nói giảm (`I think`, `probably`, `not sure`), xác nhận và cảm ơn (`makes sense`, `got it`, `that works`), nhờ giúp (`how do I`, `is there a way to`), hỏi lại (`what do you mean`, `are you using`).

Viết tắt nên nhận ra: `idk`, `btw`, `tbh`, `nvm`, `imo`, `iirc`, `wdym`, `np`, `thx`.

### Giới hạn của số liệu

- Podcast chủ yếu giọng Mỹ, không phải họp nội bộ. Transcript có thể đã được biên tập, và bộ tải về chưa đủ toàn bộ kho.
- Discord là cộng đồng mở, suồng sã hơn Slack công ty, có tiếng lóng thô và nhiều câu sai của người không phải bản xứ (`what you mean`, `how i can`). Chỉ dùng để biết cụm nào phổ biến, **không dùng làm câu mẫu**.
- Ngữ pháp và chức năng câu đếm bằng mẫu tìm kiếm nên chỉ đúng về thứ tự.

## 3. Cách học

### Một buổi: 45 phút

| Phút | Bước | Làm gì |
|---|---|---|
| 0–8 | Ôn | Tối đa 15 thẻ: đọc câu tiếng Việt, **gõ** cụm tiếng Anh, rồi nghe cả câu |
| 8–18 | Nghe | Một hội thoại ngắn, dễ, theo 4 bước bên dưới |
| 18–29 | Từ và ngữ pháp | 6 mục mới và 1 cấu trúc, luyện bằng cách gõ |
| 29–42 | Chat | 6 tin với đồng nghiệp AI, cùng chủ đề với đoạn nghe |
| 42–45 | Chốt | Gõ lại từ trí nhớ tối đa 3 câu vừa được sửa |

Buổi thứ 5 mỗi tuần không có mục mới.

Bảng này đã chỉnh sau tuần học thử (xem giai đoạn 1b). Bản đầu có 10 mục mới, chat 8–14 tin và nghe podcast thật ngay từ đầu.

### Nghe: từ dễ tới khó

Bậc 1 là hội thoại 8–9 câu ở tuần 3 và 12 câu từ tuần 4, mỗi câu tối đa 12 từ, giọng máy rõ, nghe ở 1x và nghỉ 1 giây giữa các câu. Bậc 2 là podcast thật cùng chủ đề, chỉ mời khi người học tự thấy hiểu gần hết bậc 1. Cả hai đi qua 4 bước:

1. Nghe không có chữ, chọn một trong ba câu tóm tắt. Chọn sai thì nghe lại ở 0.8x và chọn lần nữa.
2. Điền vài từ còn thiếu vào 4–6 câu. Chỗ trống hay rơi vào từ nhỏ như `was`, `the`, `is`. Sai lần đầu thì app báo thiếu mấy từ ngắn hay sai âm cuối, rồi người học nghe lại và sửa. Vẫn hụt thì app gạch chân đúng từ bị mất và giải thích âm đó bị đọc lướt ra sao. Chỉ khi hụt một từ khác thì mới hỏi **vì sao**: từ lạ, âm bị nuốt, hay nói quá nhanh. Sai chính tả nhẹ vẫn tính là nghe đúng.
3. Xem chữ, lặp từng câu hụt.
4. Nghe lại không có chữ ở 1x, nhịp nghỉ như thật, và tự chấm.

**Vì sao không bắt đầu ở 0.8x.** Giọng máy ở 1x chỉ 123–162 từ/phút, đã chậm hơn podcast dev (trung vị 174). Ở 0.8x chỉ còn 99–129. Theo phần tóm tắt của hai nghiên cứu ([Nhật Bản, 2016](https://www.jstage.jst.go.jp/article/arele/27/0/27_97/_article/-char/en), [ISCA, 2019](https://www.isca-archive.org/interspeech_2019/novak19_interspeech.html)), khoảng nghỉ dài giúp người học trình độ thấp hiểu tốt hơn, còn giảm tốc độ thì chưa chắc. App lưu lại câu nào phải nghe chậm mới ra, để biết khi nào nên lên podcast.

Bước 3 quyết định bài sau. Hụt vì từ lạ thì từ đó vào bộ ôn. Hụt vì nuốt âm thì app mở bài tương ứng trong phần Pronunciation đã có.

### Chat: ba chế độ

| Chế độ | Cách chơi | Dùng từ |
|---|---|---|
| **Chat thường** | Đồng nghiệp AI nhắn chữ, bạn gõ trả lời | Tuần 1 |
| **Chat nghe** | AI gửi **tin nhắn thoại**, chữ bị che. Bạn phải nghe rồi mới gõ trả lời được | Tuần 2 |
| **Kênh nhóm** | Hai đồng nghiệp AI nói chuyện với nhau và với bạn, tin đến dồn dập | Tuần 9 |

Chat nghe là cầu nối giữa hai mục tiêu: mỗi lượt vừa luyện tai vừa luyện phản xạ. Mở chữ ra xem vẫn được, nhưng app ghi lại để biết bạn cần trợ giúp bao nhiêu.

Độ khó tăng dần: tuần 1–4 có nút gợi ý, tuần 5–8 bỏ gợi ý, tuần 9–12 có giới hạn thời gian trả lời.

### Sửa câu khi chat

1. Dưới tin của bạn hiện tối đa **một** chỗ sửa, kèm một dòng giải thích. Câu đúng thì không hiện gì.
2. Văn phong chat không bị coi là lỗi: viết thường, thiếu dấu chấm, viết tắt, lược chủ ngữ.
3. AI vẫn trả lời bình thường theo vai, không dừng cuộc chat để giảng bài.
4. Lỗi lặp lại vào **sổ lỗi cá nhân**. Ba lỗi nhiều nhất quay lại trong bước ôn cho đến khi biến mất ở 3 cuộc chat liên tiếp.

### Chat có giúp nói không?

Có, nhưng không thay được việc nói. Một phân tích tổng hợp cho thấy luyện giao tiếp qua máy tính có tác động tích cực mức vừa lên khả năng nói, nhưng có thể không giúp độ trôi chảy và chính xác. Vì vậy vòng 2 vẫn cần thiết.

### Ngữ pháp

Mỗi cấu trúc đi qua 4 bước, không có bài lý thuyết dài:

1. Nghe 5 câu thật có cấu trúc đó.
2. Một quy tắc ngắn, kèm lỗi người Việt hay mắc.
3. 10 câu phản xạ: đọc hoặc nghe tình huống, gõ câu trả lời.
4. Dùng trong cuộc chat hôm đó.

### Từ vựng: 6 mục mới mỗi buổi

| Nhóm | Vòng 1 | Cả 24 tuần | Nguồn |
|---|---|---|---|
| Từ dev hay nói, ngoài NGSL | 250 | 500 | Podcast, từ xuất hiện ở ít nhất 10% số tập |
| Cụm nối ý và khung câu | 250 | 500 | Podcast và chat, cộng phần chọn thủ công |
| Lỗ hổng nền NGSL và từ bạn tự thêm | 100 | 200 | Bài kiểm tra tuần 0 và quá trình học |

- Mỗi buổi thứ 5 không có mục mới, nên mỗi tuần có 4 buổi × 6 mục. Số mục trong bảng trên tính theo 10 mục mỗi buổi, nên cần giảm còn khoảng 60% khi soạn nội dung.
- Bài kiểm tra tuần 0 phát từ **bằng âm thanh**. Đọc hiểu được nhưng nghe không ra vẫn tính là chưa biết.
- Mỗi mục có một thẻ: gõ được, gõ xong thì nghe cả câu. Vòng 2 thêm thẻ nói.
- Khi còn hơn 30 thẻ đến hạn, app tạm dừng mục mới. Ngữ pháp và chat vẫn học bình thường.

## 4. Lộ trình

### Vòng 1: nghe và chat

| Tuần | Tình huống | Ngữ pháp | Bài chốt khối |
|---|---|---|---|
| 0 | Bài đầu vào | Không | Chép chính tả, nghe từ, một cuộc chat 10 lượt |
| 1–2 | Hỏi và nhờ giúp | Đặt câu hỏi, hiện tại đơn và tiếp diễn | Nhờ đồng nghiệp gỡ một lỗi cài đặt |
| 3–4 | Báo việc đã làm, standup trên Slack | Quá khứ đơn và tiếp diễn | Standup và trả lời câu hỏi của team |
| 5–6 | Báo tiến độ, bàn giao | Hiện tại hoàn thành | Bàn giao một việc đang dở |
| 7–8 | Đề xuất, đồng ý, phản đối | Nói giảm, `might`, `could` | Thuyết phục đồng nghiệp đổi cách làm |
| 9–10 | Debug qua chat | Câu hỏi lồng: `not sure why it…`, `if` + `will / can` | Cùng hai người tìm nguyên nhân sự cố |
| 11–12 | Làm rõ yêu cầu, hẹn việc | `be going to`, `will`, `if` + `would` | Hỏi PM đến khi đủ rõ, đo lại so với tuần 0 |

### Vòng 2: thêm nói

| Tuần | Tình huống | Ngữ pháp | Bài nói chốt khối |
|---|---|---|---|
| 13–14 | Nói lại standup và tiến độ | Ôn các thì | Standup 60 giây không nhìn giấy |
| 15–16 | Giải thích hệ thống | Mệnh đề quan hệ, bị động | Giải thích kiến trúc trong 3 phút |
| 17–18 | So sánh giải pháp | So sánh, đối lập | Chọn giữa hai phương án và bảo vệ |
| 19–20 | Thuật lại cuộc họp | Câu tường thuật | Nghe họp 5 phút, tóm tắt trong 1 phút |
| 21–22 | Sự cố và postmortem | Quá khứ hoàn thành, `should have` | Kể lại một sự cố |
| 23–24 | Phỏng vấn | Ôn cả 12 nhóm | Phỏng vấn thử 20 phút |

Bước Chat được thay bằng nói 3 vòng cùng một đề: 90, 60 rồi 45 giây, **sửa lỗi sau vòng đầu**. Nghiên cứu về kỹ thuật 4/3/2 cho thấy nói lặp lại giúp trôi chảy hơn, nhưng chỉ tăng độ chính xác khi có sửa lỗi.

Mạo từ, số nhiều, `-s` và `-ed` không có tuần riêng. Đây là lỗi dai dẳng nên theo dõi suốt lộ trình qua sổ lỗi.

## 5. Nguồn

### Nghe

| Nguồn | Dùng cho | License và cách dùng |
|---|---|---|
| Changelog podcasts | Nguồn chính, dev nói tự nhiên | Transcript CC BY-SA 4.0: ghi nguồn, bản phái sinh giữ cùng license. Audio phát từ máy chủ của họ, không tải về lưu lại |
| Kubernetes SIG meetings | Họp kỹ thuật thật, nhiều giọng | Nhúng YouTube |
| GitLab Unfiltered | Họp nhóm thật của công ty phần mềm | Nhúng YouTube |
| AMI Meeting Corpus | Họp nhóm có transcript chi tiết, chủ đề thiết kế sản phẩm | CC BY 4.0 |
| YouGlish (đã có trong app) | Nghe một cụm qua nhiều giọng | Widget có sẵn |

Đã thử với 2 tập Go Time: máy chủ cho tải từng phần của file và cho phép phát từ trang khác. Gần như tập nào cũng có timestamp, nhưng thưa, cách nhau 1–4 phút, nên cần script căn lại cho từng đoạn 40–60 giây.

### Chat

| Nguồn | Dùng cho | License và cách dùng |
|---|---|---|
| DISCO, chat Discord của lập trình viên | Đếm cụm, độ dài tin, việc hay làm khi chat | Ghi là "Other (Open)", không nêu license cụ thể. Chỉ đếm, không chép tin nhắn vào app |
| Kịch bản tự viết | Tình huống, câu mẫu | Của dự án. Văn phong Slack công ty, duyệt thủ công |

### Từ vựng và ngữ pháp

| Nguồn | Dùng cho | License |
|---|---|---|
| NGSL và NGSL-Spoken | Nền từ phổ thông, bài kiểm tra đầu vào | NGSL-Spoken: CC BY-SA 4.0. NGSL: Creative Commons, cần xem bản cụ thể |
| Transcript Changelog | Chọn từ, cụm và câu mẫu | CC BY-SA 4.0 |
| PagerDuty Incident Response | Tuần 21–22 | Apache 2.0 |
| Microsoft Engineering Playbook | Từ vựng quy trình | CC BY 4.0 |

Quy trình: đếm bằng script, AI soạn nháp nghĩa và gợi ý, **người duyệt từng mục** rồi mới đưa vào app. Câu mẫu ưu tiên lấy từ audio thật để học luôn cách phát âm.

## 6. Bài mẫu: tuần 3, buổi 2 "Lỗi chỉ có trên production"

**Nghe.** Đoạn thật 44 giây trong JS Party 270, tốc độ 159 từ/phút. Một dev kể về lỗi animation mất cả tuần mới tìm ra:

> …it was not something that you could test locally. Because it worked every time locally. It was only out in production.

Chép câu trên, nghe lại, rồi gõ ý chính: `It took them a week to fix a bug that only happened in production.`

**Cụm mới:** `it took me a while to`, `only happens in production`, `works fine locally`, `turns out`, `I was trying to`, `ended up …-ing`.

**Ngữ pháp: quá khứ đơn và tiếp diễn.** Việc đang làm dở dùng `was …-ing`. Việc xen vào hoặc đã xong dùng quá khứ đơn.

> I **was testing** the fix when the build **failed**.

**Chat nghe.** Sam gửi tin nhắn thoại: *"Hey, I saw you reopened the animation bug. What happened?"*

| Bạn gõ | App phản hồi |
|---|---|
| `it works fine locally but yesterday i deploy and it broke` | Sửa: `i deploy` → `i deployed`. Việc xảy ra hôm qua nên dùng quá khứ |
| `turns out the config was different on prod` | Không có gì để sửa |

Sam trả lời tiếp như đồng nghiệp bình thường: *"Ah, classic. Did you end up fixing it?"*

**Chốt.** Gõ lại câu đã sửa từ trí nhớ. App báo: 2/6 cụm mới đã dùng, 1 lỗi thì quá khứ, mở chữ 0 lần.

## 7. Thiết kế kỹ thuật

### Trang

| Route | Nội dung |
|---|---|
| `/dev-english` | Nút "Học tiếp", bản đồ lộ trình, các chỉ số ở mục 1 |
| `/dev-english/session/[id]` | Trình chạy buổi học 5 bước |
| `/dev-english/review` | Ôn bằng tai và bằng cách gõ |
| `/dev-english/phrases` | Tất cả cụm theo buổi, có nút nghe, lọc theo chưa học, đang học, đã thuộc. Có chế độ lật thẻ để luyện thêm, không lưu và không đổi lịch ôn |
| `/dev-english/mistakes` | Ba nhóm lỗi hay gặp, xếp theo số lần mắc khi chat, mỗi nhóm 10 câu luyện |
| `/dev-english/chat` | Chat tự do với đồng nghiệp AI, có sửa câu, ngoài giờ học |
| `/dev-english/videos` | Mở video YouTube bất kỳ bằng link, video mới của 6 kênh, video đã tải, video đang xem |
| `/dev-english/videos/watch?v=…` | Xem và luyện nghe một video (giai đoạn 1e) |
| `/dev-english/notes` | Từ, cụm và ngữ pháp đã lưu từ video |
| `/dev-english/blogs` | Bài mới nhất của mọi engineering blog, hoặc chọn theo từng blog (giai đoạn 1f) |
| `/dev-english/blogs/read?u=…` | Đọc một bài: bản gốc, bản dịch, tóm tắt, hỏi AI |
| `/dev-english/lexicon` | Từ vựng, cụm từ, cấu trúc câu và ngữ pháp hay gặp trong mọi video và blog, kèm câu thật (giai đoạn 1g) |
| `/dev-english/phrasebook` | Tra cụm theo tình huống, có nút copy, dùng ngay khi làm việc |

### Chat

Làm thành phần chat mới, gọn, thay vì sửa phòng chat hiện có (`RoleplayChatRoom.tsx`, 2.260 dòng). Lý do:

- Phòng chat hiện có không sửa từng tin. Trường `feedback` đã khai báo trong `src/types/roleplay.ts` nhưng chưa dùng.
- Phần tổng kết của nó không phân tích nội dung: chỉ đếm số tin, cộng 15 điểm mỗi tin, và liệt kê từ gợi ý của kịch bản như thể đã dùng.
- Prompt gắn cứng TOEIC.

Route mới `/api/dev-english/chat` trả về câu trả lời và chỗ sửa trong **một** lượt gọi Gemini:

```ts
interface ChatTurn {
  reply: string;
  correction: null | { fixed: string; why: string; errorType: ErrorType };
}
```

Một buổi tốn khoảng 10–12 lượt, trong hạn mức mặc định 50 lượt/ngày. Khi hết lượt hoặc mất mạng, buổi học chuyển sang kịch bản cố định có câu mẫu.

### Âm thanh

| Việc | Giải pháp | Ghi chú |
|---|---|---|
| Phát đoạn nghe | Chỉ tải đúng phần byte của đoạn (khoảng 1 MB) rồi phát, có lặp câu và chỉnh tốc độ | Tải từ nguồn gốc, không lưu lại. Không tua trong file đầy đủ, vì Chrome phát lệch 0,2–6,6 giây |
| Tin nhắn thoại, đọc cụm | `/api/tts` hiện có, đổi giọng theo nhân vật (Mỹ, Anh, Úc) | Endpoint Google Translate không chính thức, có thể ngừng bất ngờ. Dự phòng bằng giọng của trình duyệt |
| Ghi âm và nhận giọng nói | Whisper trên Cloudflare | Chỉ cần ở vòng 2 |

### Phím tắt

Thêm ngày 21/12/2026. Mỗi màn hình có một dòng gợi ý phím, ẩn trên màn hình cảm ứng.

| Phím | Tác dụng |
|---|---|
| Chạm Ctrl rồi nhả | Nghe, hoặc dừng. Dùng được cả khi đang gõ, để nghe lại câu mà không rời chỗ trống hay ô chat |
| Space | Như Ctrl, khi không ở trong ô gõ |
| Enter | Bước tiếp: sang điền từ, câu tiếp, thẻ tiếp, che lại và gõ, bắt đầu chat |
| 1–9 | Chọn đáp án ý chính, lý do hụt, mức hiểu khi nghe lại. Ở phần cụm mới: nghe câu thứ n. Ở lật thẻ: 1 chưa nhớ, 2 nhớ rồi |
| ← → | Ở phần xem lại chữ: nghe câu trước, câu sau |
| L, T | Ở phần xem lại chữ: bật lặp câu, bật bản dịch |

Mỗi ô gõ có sẵn con trỏ khi hiện ra: chỗ trống khi nghe, câu ngữ pháp (cả câu đầu), thẻ ôn, câu gõ lại, ô chat. Bấm chuột vào nút nghe, tốc độ, gợi ý chữ đầu, nghe chậm hay nghe tin nhắn cũng không làm mất con trỏ khỏi ô. Vì vậy cả buổi có thể học bằng bàn phím: Ctrl để nghe, gõ, Enter để kiểm tra rồi sang câu tiếp.

Chọn chạm Ctrl vì nó không gõ ra chữ và không trùng phím nào của trình duyệt hay bộ gõ tiếng Việt. Ctrl dùng cùng phím khác (Ctrl+C, Ctrl+K) hoặc giữ quá 1 giây thì không tính. Phím số bị bỏ qua khi đang bôi đen chữ, vì menu tra từ dùng các phím này. Phím bấm trong menu hay khung chat AI không bị bắt. Luật nằm ở `src/lib/dev-english/shortcuts.ts`, có test.

### Dữ liệu

```ts
interface DevItem {
  id: string;                         // "dev:turns-out"
  text: string;
  kind: 'word' | 'chunk' | 'frame';
  meaningVi: string;
  useWhen: string;
  soundsLike?: string;                // cách nghe khi nói nhanh
  clips: ClipRef[];                   // url, start, end, câu đã chỉnh theo audio
}

interface Session {
  id: string;
  week: number;
  day: 1 | 2 | 3 | 4 | 5;
  clip: ListeningClip;
  itemIds: string[];
  grammar: { pointId: string; drills: { cueVi: string; answers: string[] }[] };
  chat: {
    mode: 'text' | 'voice' | 'group';
    scenario: string;
    opening: string;
    targetItemIds: string[];
    fallbackTurns: { partner: string; sampleReply: string }[];
  };
}

interface DevEnglishProgress {
  version: 1;
  cards: Record<string, SRSCard>;     // "dev:turns-out#type"
  sessions: Record<string, { status: 'started' | 'done'; updatedAt: string }>;
  chats: ChatResult[];                // số lượt, lỗi, cụm đã dùng, số lần mở chữ
  errors: Record<string, { count: number; cleanStreak: number; lastSeen: string }>;
  checkpoints: Checkpoint[];
  updatedAt: string;
}
```

### Vì sao tách khỏi phần TOEIC

- `recordReview` cập nhật `estimatedToeicScore` (`src/contexts/ProgressContext.tsx:332`), nên dùng chung thẻ sẽ làm sai điểm TOEIC.
- `mergeUserProgress` trả về danh sách field cố định (`src/lib/sync.ts:306`), nên field mới thêm vào sẽ mất khi đồng bộ.
- Từ vựng hiện có là 23 MB mã nguồn và được Navbar import ở client, nên không gộp thêm vào `allVocabularyWords`.

Tiến độ lưu ở key `dev_english_v1`. Khi đăng nhập, các trang Dev English đồng bộ nó với bảng Supabase riêng `dev_english_progress` (có RLS, mỗi người một dòng):

- Ghép từng mục (thẻ, buổi, ghi chú, video) thay vì chép đè cả bản. App giữ bản đồng bộ lần trước ở `dev_english_sync_v1` để phân biệt mục đã xóa với mục mới. Cả hai bên cùng sửa một mục thì lấy bên mới hơn.
- Cột `revision` tăng mỗi lần ghi. Máy khác vừa ghi thì đọc lại, ghép rồi thử lại.
- Trình duyệt trống hoặc dòng trên server bị mất được coi là mất dữ liệu, không phải đã xóa hết.
- Đổi tài khoản trên cùng trình duyệt thì tiến độ của tài khoản trước được cất riêng.
- Gửi tối đa mỗi 20 giây, khi rời trang và khi có mạng lại. Phụ đề tự dán và video đã tải không đồng bộ.

Code: `src/lib/dev-english/sync.ts`, `sync-client.ts`, `SyncProgress.tsx`.

### Dùng lại

`calculateSM2`, `useSpeech`, `generateContentGemini`, cơ chế hạn mức AI, khung chép chính tả của `VideoListeningLabView`, bài Pronunciation, widget YouGlish.

## 8. Các giai đoạn

### Giai đoạn 0: thử các rủi ro lớn nhất (xong)

Chạy ngày 14/12/2026. Script căn audio nằm ở `scripts/dev-english/`.

**Căn đoạn nghe: đạt.** Thử 5 đoạn 31–50 giây của 5 người nói, từ 3 podcast. Whisper và Nova-3 đo độc lập, lệch nhau tối đa 0,34 giây (ngưỡng 0,5). Audio tải về máy ở khoảng 350–490 KB/s, trong khi phát chỉ cần khoảng 16 KB/s.

**AI sửa câu chat: đạt.** Gemini flash lite bắt đúng 13/14 câu sai và không sửa oan câu nào trong 14 câu chat tự nhiên. Trung bình 3,4 giây một lượt. Bỏ sót `how to fix this error?`. Mẫu thử nhỏ và do tôi tự soạn.

Những điều đưa vào thiết kế:

- **Lời giải thích của AI đôi khi lủng củng dù câu sửa đúng.** Với lỗi đã biết loại, app hiện lời giải thích soạn sẵn thay vì lời của AI.
- **Lỗi quen thuộc thì kiểm tra bằng quy tắc trước**, ví dụ câu hỏi bắt đầu bằng `how to`, vì AI có thể bỏ sót.
- **Transcript podcast đã được biên tập**, chỉ khớp 94–99%. Câu dùng để chép chính tả phải sửa lại theo audio.
- **Phải đo tốc độ từng đoạn.** 2 trong 5 đoạn vượt 220 từ/phút, quá nhanh cho các tuần đầu.
- **Nova-3 tốn 473 neuron/phút, gấp 10 lần Whisper.** Chỉ dùng kiểm tra chéo vài đoạn.

**Nhận giọng nói: để dành cho vòng 2.** Với giọng máy, Whisper giữ đúng 7/8 câu sai và không báo oan. Nó không phân biệt được `fix the` và `fixed the`, nhưng phân biệt được `fix it` và `fixed it`, nên bài luyện `-ed` phải đặt trước nguyên âm. Trước khi làm vòng 2, chạy `node scripts/dev-english/speak-check.mjs` bằng giọng thật.

### Giai đoạn 1: một tuần học hoàn chỉnh (xong)

Trọn **tuần 3 (standup trên Slack)**: 5 buổi, 40 cụm, 30 câu ngữ pháp, 5 đoạn nghe từ 129 đến 211 từ/phút, 5 cuộc chat (2 chat thường, 3 chat nghe). Tiến độ lưu trên trình duyệt ở key `dev_english_v1`.

Kết quả kiểm tra ngày 14/12/2026:

| Điều kiện | Kết quả |
|---|---|
| Học hết buổi, tải lại không mất tiến độ | Đạt trên Chromium. Buổi 1 và 5 chạy ở cỡ máy tính, buổi 2, 3, 4 ở cỡ điện thoại, chat rút gọn 5–8 tin. Bước nghe và bước ôn được thử riêng, không nằm trong lượt chạy trọn |
| 28 câu thử trên route thật | Bắt 14/14 lỗi, không sửa oan. Một câu sai do quy tắc cố định bắt, vì lúc đó AI bận |
| 30 câu mới, chưa dùng khi chỉnh prompt | Bắt 10/10 lỗi, không sửa oan trong 20 câu đúng. 2 lượt AI bận |
| 83 câu trong hội thoại dài, đã dùng để chỉnh prompt | Bắt 23/25 lỗi, sửa oan 2/58 |
| Số liệu TOEIC | Không đổi |
| Âm thanh | Chromium đúng câu 15/16, câu còn lại dài 1,4 giây và máy nhận giọng nói nghe nhầm. Firefox mới thử buổi 2 và 3 |

Chưa kiểm tra: **Safari và iPhone**, vì máy này thiếu thư viện để chạy WebKit.

Những điều học được:

- **AI hay sửa văn phong chat dù đã dặn không sửa**, như thêm chủ ngữ vào `should be done by friday`. Phải lọc bằng code: chỗ sửa nào chỉ thêm từ thường được lược, đổi hoa thường hoặc viết đầy đủ từ viết tắt thì bỏ.
- **Trong hội thoại dài, AI đôi khi sửa nhầm tin cũ.** Chỗ sửa khác quá nửa so với tin vừa gửi thì bỏ.
- **Gemini có lúc quá tải.** Bình thường mất 1–4 giây, lúc bận lên tới 17 giây. Quá 20 giây thì chuyển sang kịch bản soạn sẵn.
- **Khách chỉ có 5 lượt AI một ngày**, không đủ cho một cuộc chat 8–14 tin. Cần đăng nhập để có 50 lượt.
- **Whisper chạy được ngay trên máy**, không tốn hạn mức Cloudflare. Dùng cách này khi căn audio cho các tuần sau.

**Dừng ở đây để học thử một tuần** rồi mới nhân rộng nội dung. Sau tuần đó cần trả lời:

1. Một buổi thực tế mất bao nhiêu phút?
2. Tốc độ đoạn nghe quá dễ, vừa hay quá khó?
3. Chỗ sửa khi chat có đúng và có ích không?

### Giai đoạn 1b: chỉnh theo tuần học thử (xong)

Người học đi hết 5 buổi từ 16 đến 19/12/2026. Số liệu từ file tiến độ:

| Phần | Kết quả | Cách chỉnh |
|---|---|---|
| Nghe podcast | Chép đúng 22% ở buổi 1, bỏ trống từ buổi 2. Không lần nào nêu được ý chính | Thêm bậc hội thoại dễ, podcast thành phần không bắt buộc, chép cả câu đổi thành điền từ |
| Chat | 8 tin ở buổi 1 và 2, còn 4 tin ở các buổi sau. Trung vị 136 giây một tin | Mục tiêu 6 tin |
| Cụm mới | Gõ đúng ngay 14/30. Khi ôn: nghe ra 10/10, gõ đúng 12/17 | 6 cụm mỗi buổi, học theo lượt 3 cụm |
| Ôn | Khoảng 30 giây một thẻ | Mỗi lượt 15 thẻ |
| Lỗi khi chat | 20/28 tin có lỗi, nhiều nhất là thiếu a/the và thiếu am/is/are | Trang `/dev-english/mistakes`, 3 nhóm lỗi, mỗi nhóm 10 câu |

**Vì sao AI bỏ sót lỗi.** Chạy lại đúng 28 tin đó, AI bắt 11/20. Trong 9 lỗi sót có 7 lỗi AI đã nhìn ra nhưng tự gắn nhãn "không bắt buộc" nên bị bộ lọc bỏ đi. Cách sửa:

- Nêu rõ lỗi nào là lỗi thật, và chỉ dùng nhãn "không bắt buộc" cho câu vốn đã đúng.
- Thêm quy tắc cố định cho lỗi thiếu am/is/are (`I still working`, `when everything ready`).
- Thêm câu "Dev bản xứ hay viết", tách khỏi câu sửa tối thiểu.
- Với lỗi quen thuộc, code tự viết lời giải thích bằng cách so hai câu, vì AI có lúc giải thích sai (`seem` thành `seemes`).
- Đếm lỗi cũng bằng cách so hai câu: AI xếp lỗi thiếu "be" vào nhiều loại khác nhau nên đếm theo nhãn của AI sẽ không thấy.

Kết quả ngày 20/12/2026:

| Bộ câu | Trước: bắt lỗi | Sau: bắt lỗi | Sau: sửa oan |
|---|---|---|---|
| 28 tin thật của người học (dùng để chỉnh) | 11/20 | 18/20 | 1/8 |
| 30 câu mới, soạn trước khi chỉnh | Chưa đo | 15/15 | 0/15 |
| 83 câu cũ | 23/25 | 25/25 | 1/58 |

Câu "sửa oan" trong 28 tin là `It was pretty much done`, sửa thành `It is`, và chỗ sửa này cũng hợp lý. Câu sửa oan trong bộ 83 câu là sai thật: `no luck` bị sửa thành `on luck`. Sau khi đo hai bộ 30 và 83 câu, prompt còn đổi một câu hướng dẫn cho phần "Dev bản xứ hay viết"; chỉ bộ 28 tin được đo lại sau thay đổi đó. Còn hạn chế: câu sửa đôi khi chỉ chữa một trong hai lỗi, và `I made a few changes to configure` vẫn bị bỏ sót.

Đã chạy trên Chromium (máy tính và điện thoại, sáng và tối) bằng chính file tiến độ của người học; Firefox thử phần nghe hội thoại. Chưa thử Safari và iPhone.

### Giai đoạn 1c: sửa phần điền từ, thêm tuần 4 (xong)

Người học làm lại phần nghe của tuần 3 ngày 20/12/2026, lần này nghe ở 1x trước:

| Phần | Kết quả | Cách chỉnh |
|---|---|---|
| Ý chính | Đúng 5/5 ngay lần đầu ở 1x | Hội thoại tuần 4 dài 12 câu, vẫn ở 1x |
| Điền từ | Đúng 14/24 | 2 chỗ chỉ sai chính tả (`familier`, `issus`), nay tính là đúng: 16/24 |
| Chỗ hụt | 7/10 là rơi từ nhỏ hoặc âm cuối: `the`, `of`, `is`, `'s`, `-ed` | Chỗ trống tuần 4 nhắm vào các từ này, và app giải thích từng từ bị mất |
| Nghe chậm lại | Chỉ cứu được 2/11 câu | Không dựa vào tốc độ chậm, thêm gợi ý "thiếu 1 từ ngắn bị đọc lướt" |
| Ôn | 45 thẻ quá hạn | Chưa chỉnh |

**Chấm điền từ** (`src/lib/dev-english/gaps.ts`): so từng từ, mỗi từ là nghe đúng, sai chính tả, sai âm cuối hoặc hụt. Lỗi chính tả chỉ được bỏ qua với từ từ 5 chữ cái, lệch 1 chữ, và không phải một từ có thật khác (`words` cho `works` vẫn là sai). Đổi đuôi ngữ pháp (`finish` cho `finished`) luôn là sai. Điểm được tính lại từ chữ đã gõ, nên kết quả cũ cũng theo luật mới. Khi thêm chỗ trống mới, cần bổ sung danh sách từ dễ nhầm trong file này.

**Tuần 4:** 5 buổi, 24 cụm mới chọn theo số tập podcast có dùng (đếm trên 1.461 tập), 30 câu ngữ pháp. Chủ đề: standup buổi sáng, nhờ gỡ chỗ kẹt, kể sự cố, trả lời góp ý PR, trước giờ ra bản mới. Ngữ pháp nhắm vào lỗi thật khi chat: am/is/are, a/an/the, quá khứ bất quy tắc, was/were.

**Podcast tuần 4 chỉ có 3 đoạn** (buổi 1, 4, 5; 121–160 từ/phút). Với buổi 2 và 3, các đoạn đúng chủ đề mà tôi đo đều trên 200 từ/phút, nên để trống thay vì ghép một đoạn quá nhanh. Khác với mục tiêu ban đầu là mỗi buổi một đoạn.

### Giai đoạn 1d: chặn thẻ dồn và sửa số đo (xong)

Làm ngày 21/12/2026, trước khi người học bắt đầu tuần 4.

| Vấn đề | Cách sửa |
|---|---|
| Mỗi cụm có hai thẻ, thẻ nghe quá dễ (đúng 10/10) | Mỗi cụm một thẻ gõ, gõ xong thì nghe cả câu. Thẻ nghe cũ bị bỏ khi đọc tiến độ |
| Cụm mới vào nhiều hơn khả năng ôn | Còn hơn 30 thẻ đến hạn thì tạm dừng cụm mới (`MAX_DUE_FOR_NEW`) |
| Độ dễ của thẻ chỉ giảm | Sau một lần quên, mỗi lần nhớ lại cộng 0,1 cho tới mức ban đầu 2,5. Gõ sai ngay lúc mới học không còn bị trừ |
| Một tin có 3 lỗi chỉ tính là 1 | Đếm số chỗ phải sửa (`countErrors`) |
| Không biết khi nào người học cần trợ giúp | Lưu `hinted` khi xem chữ đầu. Trong chat nghe, tin được đọc bằng chữ tính là đã mở |
| Phiên âm kiểu Việt ("đờ", "đờm") | Đổi sang IPA |
| Tiến độ chỉ nằm trong một trình duyệt | Đăng nhập để đồng bộ, hoặc tải file sao lưu ở trang Tiến độ |

**Số lỗi khi chat không so được với số cũ.** Cùng 28 tin của tuần 3, cách đếm mới cho 8,5 lỗi trên 100 từ. Dùng số này làm mốc khi so với tuần 4.

**Mô phỏng 12 tuần** bằng code thật, từ tiến độ ngày 20/12, 5 buổi mỗi tuần, nhớ đúng 71% như khi ôn tuần 3:

| | Thẻ đến hạn cuối tuần 12 | Trễ trung bình | Cụm đã học |
|---|---|---|---|
| 1 lượt 15 thẻ mỗi buổi | 48 | 3,2 ngày | 130 |
| 2 lượt 15 thẻ mỗi buổi | 61 | 1,3 ngày | 225 |

Luật cũ dồn tới khoảng 540 thẻ, trễ khoảng 17 ngày. Đổi lại, số cụm học được giờ phụ thuộc vào việc ôn, nên mục tiêu 600 cụm ở mục 1 không đạt được với nhịp này.

### Giai đoạn 1e: học nghe bằng video YouTube (xong)

Làm ngày 27/12/2026. Kênh có sẵn: ByteByteGo, Dan Vega, Java Brains, Amigoscode, Syntax, Fireship. Thêm kênh trong `src/data/dev-english/video-channels.ts`.

| Tính năng | Cách làm | Căn cứ |
|---|---|---|
| Phụ đề theo từng câu, ẩn hiện được | Ghép phụ đề thành câu tối đa 16 từ, chạm để nghe lại, lặp câu, dừng sau mỗi câu | Phân tích tổng hợp: phụ đề cùng ngôn ngữ giúp hiểu và học từ (Montero Perez và cộng sự, 2013) |
| Luyện đoạn, mỗi đoạn khoảng 1 phút | Nghe không chữ, điền từ, xem chữ, nghe lại, tự chấm trước và sau | Dùng lại 4 bước đã hợp với người học ở tuần 3 |
| Nhại lại (shadowing) | Ghi âm rồi nghe lần lượt câu gốc và câu của mình. Bản ghi không gửi đi đâu | Hamada 2016: điểm điền từ khi nghe tăng sau một tháng, rõ nhất ở trình độ thấp. Chưa chắc giúp hiểu cả bài |
| Lưu cụm và ôn lại | Vào chung bộ thẻ gõ của `/dev-english/review`, cũng bị chặn khi còn hơn 30 thẻ | Kim và Webb 2022: ôn giãn cách có tác động từ vừa tới lớn |
| Tab "Đáng học" | Đếm cụm hay dùng, 13 nhóm ngữ pháp và từ lặp lại từ 3 lần, kèm số video khác đã xem có cùng mục | Cụm và ngữ pháp chọn theo mục 2 |

**Tải về máy** chỉ có khi mở app trên chính máy mình (`localhost`). Chạy `npm run setup:videos` một lần để cài yt-dlp, ffmpeg và Deno vào `.videos/bin` (git bỏ qua). Video 720p nằm ở `.videos/<id>/`, kèm phụ đề nên xem và luyện được khi không có mạng. Bản trên web không tải được: máy chủ không có ổ đĩa riêng của người học.

Những điều học được:

- yt-dlp không nhận Node 20. Không có Deno thì YouTube lúc cho tải, lúc trả lỗi 403.
- Nhiều video không còn bản gộp sẵn hình và tiếng, nên bắt buộc có ffmpeg.
- Tốc độ nói đo trên một video mỗi kênh: ByteByteGo 155 từ/phút, Amigoscode 168, Syntax 170, Java Brains 174, Dan Vega 194, Fireship 206. Nên bắt đầu từ ByteByteGo.

Hạn chế:

- **YouTube không trả phụ đề cho máy chủ Vercel** (thử 3 video ngày 27/12/2026, không video nào có). Vì vậy app trên máy lưu phụ đề vào bảng Supabase `dev_english_transcripts`, bản web đọc từ đó. Video chưa từng mở trên máy thì bấm **Tạo phụ đề bằng AI** (cần đăng nhập, video tối đa 1 giờ), hoặc dán phụ đề, mở file .srt, .vtt.
- **Phụ đề AI**: Gemini đọc thẳng link YouTube, chép từng phần tối đa 2 phút (video trên 40 phút: tối đa 3 phút). Phần dài hơn thì mốc thời gian lệch: phần 9 phút lệch tới hàng phút, phần 4,6 phút có lúc chậm dần tới hơn 10 giây (1/1/2027). Bản chép có nhiều câu bị dồn vào một lúc thì bỏ, chép lại. Các bản khớp nhau dưới 50% thì báo lỗi, không lưu. Mỗi phần chép ít nhất hai lần và so giờ với nhau, vì thỉnh thoảng cả một phần lệch khoảng 8 giây. Đo với phụ đề gốc của 4 video khi còn chép từng phần 4 phút (27/12/2026): khớp 96–99% số từ, lệch trung vị 0,3–0,5 giây; một video còn 3,6% số câu lệch hơn 3 giây, ở đoạn cuối. Tài khoản Gemini miễn phí chỉ cho 15 yêu cầu mỗi phút nên video gần 1 giờ mất vài phút. Mở video đó trên máy thì phụ đề gốc thay phụ đề AI.
- **Job lấy phụ đề mỗi giờ** (30/12/2026): Vercel Schedules gọi `/api/dev-english/videos/captions/run` mỗi giờ một lần (gói Hobby có thể chạy trễ khoảng 15 phút). Không dùng `crons` trong `vercel.json`, vì gói Hobby chỉ cho Cron Jobs chạy một lần mỗi ngày, đặt dày hơn thì deploy lỗi. Job đọc nguồn cấp của 6 kênh có sẵn và các kênh người dùng đã thêm (khi họ đăng nhập), chỉ lấy video đăng trong 30 ngày gần nhất, mới nhất trước. Mỗi lượt dừng trước 300 giây rồi tự gọi lượt sau. AI chép tối đa 2 giờ video trong 20 giờ gần nhất, bỏ qua video dài hơn 1 giờ, video lỗi được thử lại sau 20 giờ, tối đa 3 lần. Kết quả từng video nằm ở bảng `dev_english_caption_jobs`. Cần `CRON_SECRET` trên Vercel.
- Chạy job đó ở `localhost` thì lấy được phụ đề gốc của YouTube, không tốn lượt AI: `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/dev-english/videos/captions/run`.
- **Video cũ hơn 30 ngày** thì job không lấy. Chạy `npm run captions:fill` trên máy mình để lưu phụ đề gốc của YouTube cho mọi video trong danh sách còn thiếu và thay phụ đề do AI viết, không dùng AI, không cần mở app (thêm `-- --dry-run` để chỉ xem danh sách). Ngày 29/12/2026 đã lấy đủ 18 video còn thiếu.
- **Điện thoại gửi phụ đề** (1/1/2027): YouTube trả lời điện thoại, nên app Android lấy phụ đề gốc và gửi lên bằng `PUT /api/dev-english/videos/[id]/transcript`. Danh sách video còn thiếu hoặc mới có phụ đề AI nằm ở `GET /api/dev-english/videos/captions/wanted`. Cả hai chỉ nhận tài khoản quản trị (`ADMIN_EMAIL`), vì mọi người học dùng chung kho phụ đề. Phụ đề gửi lên chỉ thay bản AI, không thay bản gốc đã có. Trình duyệt không làm được việc này: YouTube trả lỗi 403 cho yêu cầu đến từ trang khác.
- Độ dài video lấy từ `countTokens` của Gemini (32 token âm thanh mỗi giây), vì YouTube không trả cho Vercel.
- **Kênh tự thêm** (tối đa 10) và **dấu "Đang học"** nằm trong tiến độ, nên được đồng bộ và sao lưu cùng.
- **Xoá kênh** (29/12/2026): xoá được cả kênh có sẵn, có hỏi lại trước khi xoá và nút Hoàn tác, và thêm lại được từ nút dấu cộng. Kênh có sẵn đã xoá được ghi bằng một mục trong `channels` với id của kênh đó, vì app Android bỏ mất trường lạ khi lưu. App Android hiểu mục này từ bản build ngày 29/12/2026; bản cũ hơn vẫn hiện kênh, và hiện hai lần.
- **Trang danh sách chia tab** (29/12/2026): Mới nhất (mở sẵn), Theo kênh (chọn kênh bằng một ô chọn), Đang học, Gần đây, và Đã tải (chỉ trên `localhost`). Quay lại từ một video thì vẫn ở tab đang chọn, tải lại trang thì về tab đầu. Sổ ghi nằm trong nút Menu.
- **Danh sách video trong database** (2/1/2027, `videos-db.ts`): mỗi lần đọc danh sách của một kênh (khi mở trang, hoặc job phụ đề mỗi giờ), video được ghi vào bảng Supabase `dev_english_videos` gồm link YouTube, tiêu đề, kênh và ngày đăng. Danh sách đọc từ bảng đó, 12 video một trang, nên video đã rời khỏi feed (YouTube chỉ đưa ra khoảng 15 video) vẫn còn, và vẫn có danh sách khi YouTube báo lỗi. Chưa có bảng thì chia trang ngay trên feed. Đang học, Gần đây và Đã tải chia 10 video một trang. Quay lại từ một video thì vẫn ở kênh và trang đang xem. App Android đọc thẳng feed của YouTube nên chưa dùng bảng này.
- **Tải thêm video cũ hơn** (2/1/2027, `older-videos.ts`): nút cuối danh sách của tab Theo kênh gọi `POST /api/dev-english/videos/feed/older`. Server đọc playlist `UULF…` của kênh (mọi video trừ Shorts và livestream), lấy tối đa 24 video mới nhất chưa có trong bảng `dev_english_videos`, hỏi YouTube ngày đăng của từng video rồi lưu vào bảng, nên mọi người học đều thấy. Trang mở ngay chỗ các video vừa thêm. Các video này cũng hiện trong tab Mới nhất theo ngày đăng. Job phụ đề không lấy phụ đề cho chúng; điện thoại thì có.
- **Tab Mới nhất** (1/1/2027): video của mọi kênh đang có trong danh sách của người học, gộp lại, mới nhất trước. Dùng chung `/api/dev-english/videos/feed`, với nhiều id kênh cách nhau bằng dấu phẩy. CDN chỉ giữ danh sách này 15 phút. Kênh nào YouTube không trả lời thì trang ghi tên kênh đó và vẫn hiện các kênh còn lại. Đầu trang 1 có một hàng nhỏ gồm video mới nhất của từng kênh, để kênh đăng thưa không bị chìm; kênh không có video này trong danh sách bên dưới đứng trước.
- **Một nút Menu cho cả phần Dev English** (29/12/2026, `SectionBar.tsx`): trang chính chỉ còn buổi học tiếp theo và các tuần, tuần đang học mở sẵn. Số liệu, lộ trình và sao lưu nằm ở trang Tiến độ (`/dev-english/progress`). Trang Cụm từ gấp theo từng buổi.
- **Chỉ nghe (khi tắt màn hình)**: điện thoại dừng khung YouTube khi khóa màn hình và trang web không can thiệp được. Nút "Chỉ nghe" phát file bằng thẻ `<audio>`, chỉ có với video đã tải trên máy. Việc thêm file âm thanh vào trình duyệt đã bỏ ngày 28/12/2026; nghe khi tắt màn hình trên điện thoại dùng app Android.
- **Lặp lại video** (28/12/2026): hết video thì phát lại từ đầu. Nghe riêng một câu hay một đoạn vẫn dừng ở cuối câu, cuối đoạn đó.
- **Đoạn tự chọn** (28/12/2026): trong "Luyện đoạn", người học chọn chỗ bắt đầu và kết thúc theo từng câu, rồi luyện đủ 4 bước. Lưu chung với các đoạn chia sẵn trong `parts`, khóa là thời gian ("65.3-130.25"), nên được đồng bộ cùng tiến độ.
- **Tóm tắt bằng AI** (28/12/2026): ý chính cả video và từng đoạn chia sẵn, bằng tiếng Anh dễ và tiếng Việt, trong một lượt AI (`/api/dev-english/videos/summary`). Đoạn tự chọn tóm tắt riêng. Phần tóm tắt đóng sẵn để người học nghe trước. Lưu trong `localStorage` của từng trình duyệt, không đồng bộ. Viết từ phụ đề, nên phụ đề sai thì tóm tắt có thể sai theo.
- **Ẩn, hiện danh sách câu** (29/12/2026): nút "Danh sách câu" dưới video (phím S) ẩn cả danh sách phụ đề, câu đang nghe vẫn hiện dưới video. Trên màn hình rộng, video khi đó rộng ra và các tab nằm bên dưới. Lựa chọn được nhớ trong `localStorage` của trình duyệt.
- **Từ nhấn** (28/12/2026): từ mang nội dung được in đậm, từ chính của mỗi cụm ý, số và từ phủ định có thêm màu và gạch chân. Đây là suy từ chữ theo quy tắc trọng âm câu (`src/lib/dev-english/video/stress.ts`), không đo từ âm thanh, nên không biết người nói cố ý nhấn khác thường ở đâu.
- Phụ đề tự động có thể sai vài từ. Khi điền từ có nút bỏ câu có phụ đề sai.
- Ngữ pháp tìm bằng mẫu câu nên đôi khi nhận nhầm.
- Tiến độ trên `localhost` và trên web là hai nơi khác nhau. Đăng nhập cùng tài khoản ở cả hai nơi thì được gộp. Khôi phục từ file sẽ thay toàn bộ chứ không gộp.
- Tải video không được điều khoản của YouTube cho phép nếu YouTube không cung cấp nút tải. Chỉ dùng để tự học, không chia sẻ file.

### Giai đoạn 1f: đọc engineering blog (xong)

Làm ngày 30/12/2026. Blog có sẵn: Netflix, Uber, Spotify, Grab, Anthropic, OpenAI, nằm trong `src/data/dev-english/blogs.ts`.

- **Danh sách bài** (`/api/dev-english/blogs/posts`): đọc RSS hoặc Atom, mới nhất trước. Uber và Anthropic không có feed nên đọc thẳng trang danh sách. OpenAI lọc theo mục Engineering trong feed chung. Mỗi lần lấy, bài mới được ghi vào bảng Supabase `dev_english_blog_posts` (xem bên dưới) và danh sách đọc từ bảng đó, 10 bài một trang, nên bài đã rời khỏi feed vẫn còn. Chưa có bảng hoặc database lỗi thì chia trang ngay trên danh sách của trang gốc. Bài cũ hơn lần lấy đầu tiên mở bằng link. Danh sách được lấy khi mở trang, dùng lại tối đa khoảng 30 phút (CDN 15 phút, máy chủ 15 phút), và lâu hơn khi trang đó từ chối. Nút làm mới hỏi thẳng trang gốc, tối đa mỗi phút một lần.
- **Mục Mới nhất** (1/1/2027, mở sẵn, `/api/dev-english/blogs/latest`): bài của mọi blog đang có trong danh sách của người học, gộp lại, mới nhất trước. Đầu trang 1 có một hàng nhỏ gồm bài mới nhất của từng blog; blog không có bài này trong danh sách bên dưới đứng trước. Blog nào từ chối hoặc trả lời quá 8 giây thì trang ghi tên blog đó và vẫn hiện bài đã lưu. Hỏi hết các blog mất vài giây, nên trang hiện ngay bài đã có trong database (`stored=1`), rồi cập nhật khi có trả lời. Mục "Bài mới" cũ đổi tên thành "Theo blog".
- **Thêm, xoá blog**: tối đa 30 blog tự thêm. Dán link trang blog hoặc link RSS, app tự tìm feed. Xoá được cả blog có sẵn, có Hoàn tác và thêm lại từ nút dấu cộng. Nằm trong `blogs` của tiến độ nên được đồng bộ và sao lưu cùng.
- **App Android chưa biết `blogs`** và bỏ mất trường này khi lưu. `sync.ts` coi việc thiếu cả trường là "không biết" chứ không phải "đã xoá", nên trình duyệt đã từng đồng bộ sẽ ghi lại.
- **Đọc bài** (`/api/dev-english/blogs/article`): Readability tìm phần bài, rồi đổi thành các khối Markdown, code và ảnh. HTML của trang không được giữ lại, nên không có gì trong đó chạy được. Trang bài của Netflix từ chối máy chủ, nên nội dung lấy từ feed.
- **Trang từ chối máy chủ**: Uber và Netflix thỉnh thoảng trả lỗi 429. App không tìm cách vượt qua; người học bấm nút dán, chép bài từ trang gốc rồi dán vào. Heading, code và ảnh được giữ lại, dịch, tóm tắt và hỏi AI vẫn dùng được.
- **Dịch** (`…/translate`): chia bài thành phần khoảng 5.000 chữ cái, dịch 4 phần một lúc, phần nào xong hiện ngay. Cả bài tính một lượt AI. Code và ảnh không gửi đi dịch. Đoạn nào lỗi thì bấm "Dịch tiếp", chỉ gửi đoạn còn thiếu.
- **Tóm tắt** (`…/summary`): tiếng Anh và tiếng Việt trong một lượt AI, theo khung vấn đề, kiến trúc, trade-off, kết quả, điểm áp dụng được.
- **Cần học** (31/12/2026, `…/study`): từ vựng, cụm từ, cấu trúc câu và ngữ pháp trong bài, một lượt AI. AI chỉ được chọn thứ người bản xứ dùng thường xuyên, bỏ từ hiếm và thuật ngữ; từ vựng chọn từ danh sách từ lặp lại do app đếm sẵn. App tự tìm từng mục trong bài (`study.ts`) để đếm số lần và lấy câu ví dụ, nên ví dụ luôn là câu thật. Mục không có trong bài bị bỏ; từ vựng và ngữ pháp phải có ít nhất 2 chỗ. Số lần của cấu trúc và ngữ pháp chỉ tính các chỗ AI chỉ ra, nên app ghi là "ví dụ".
- **Hỏi AI** (`…/ask`): gửi cả bài cùng 20 tin gần nhất, mỗi câu một lượt AI.
- **Nghe bài** (31/12/2026, `…/voice`): đọc bản gốc, bản dịch hoặc tóm tắt, bắt đầu từ đoạn đang xem, tô sáng đoạn đang đọc. Bỏ qua code và ảnh. Ba giọng, giọng trước lỗi hoặc hết lượt thì giọng sau đọc tiếp từ chỗ đó:
  1. Gemini 3.8 Flash TTS, rồi 3.8 Flash-Lite TTS, rồi 3.1 Flash TTS Preview (đời cũ, không có giọng bản địa Anh, Úc, Ấn). Gói miễn phí tính theo số request (10 lượt/ngày cho mỗi model, tính cho cả dự án), nên mỗi request đọc khoảng 3.500 chữ cái và phát ngay khi đang tạo. Cả bài tính một lượt AI trong hạn mức của app.
  2. Giọng Google Translate qua `/api/tts` (thêm `accent=vi-VN`).
  3. Giọng của trình duyệt.
- **Chọn giọng** trên thanh nghe, nhớ riêng cho từng tiếng: Bắc, Trung (thử nghiệm), Nam; Mỹ, Anh, Úc, Ấn; mỗi vùng có nam và nữ. Anh, Úc, Ấn dùng giọng bản địa trong Voice Library của Gemini. Vùng miền tiếng Việt là lời yêu cầu trong `style` nên có thể lệch, vì thư viện không ghi vùng của giọng Việt. Giọng Google chỉ theo được vùng của tiếng Anh. Đổi giọng là tạo lại âm thanh, tốn thêm request.
- Âm thanh Gemini của 25 phần gần nhất giữ trong Cache Storage của trình duyệt, nghe lại không tốn lượt. Đoạn đang đọc của giọng Gemini là ước lượng theo thời gian, có thể lệch vài giây.
- Quy tắc văn phong chung cho cả ba nằm ở `VOICE` trong `src/lib/dev-english/blog/ai-server.ts`: không đơn giản hoá, không dịch từng từ, giữ nguyên thuật ngữ tiếng Anh.
- Bài đã mở, bản dịch, tóm tắt, phần cần học và hỏi đáp lưu trong IndexedDB của từng trình duyệt, không đồng bộ, trừ bài người học chọn lưu.
- **Bài dùng chung trong database** (1/1/2027, `shared.ts`, `shared-db.ts`): mỗi bài một dòng gồm link gốc, tiêu đề, ngày, đoạn giới thiệu ngắn, bản dịch, tóm tắt và phần cần học (kèm tối đa 3 câu ví dụ mỗi mục). Không lưu chữ của bài gốc, chỉ lưu mã băm SHA-256 của từng đoạn để ghép bản dịch; code và link ảnh được giữ vì không dịch. AI chỉ chạy khi có người mở mục đó lần đầu, sau đó ai mở cũng dùng lại và không tốn lượt. Server chỉ ghi khi mã băm khớp với bài chính nó đã đọc, nên trình duyệt không ghi được nội dung khác. Khi trang gốc không trả lời, app hiện phần đã có trong bảng. Bài dán tay và bài mở bằng link ngoài danh sách không vào bảng này.
- **Lưu bài** (31/12/2026, `saved.ts`): nút "Lưu bài" khi đọc, danh sách "Đã lưu" ở trang blog, xoá được và có Hoàn tác. Khi đăng nhập, bài nằm trong bảng Supabase `dev_english_articles` (RLS, mỗi bài một dòng) cùng mọi thứ AI đã viết. Chưa đăng nhập thì chỉ lưu trên trình duyệt, được gửi lên khi mở danh sách sau khi đăng nhập. Bài đã lưu không tải lại từ trang gốc, nên vẫn đọc được khi trang gốc gỡ bài.
- Địa chỉ do người dùng nhập được kiểm tra lúc kết nối (`safe-fetch.ts`): chỉ https, không vào mạng nội bộ của máy chủ.

### Giai đoạn 1g: tổng hợp từ video và blog (xong phần code)

Làm ngày 1/1/2027. Trang "Hay gặp trong video, blog" trong nút Menu, code ở `src/lib/dev-english/lexicon/`.

- **Bộ mục ban đầu** (`src/data/dev-english/lexicon.ts`): 246 mục, chọn từ kết quả đếm trên 70 video và 50 bài blog. Dùng lại các cụm và ngữ pháp của tab "Đáng học".
- **Điều kiện được hiện**: có trong ít nhất 4% số nguồn (tối thiểu 3) và của ít nhất 2 kênh hoặc blog khác nhau. App đếm bằng mẫu câu, AI không đếm. Ngữ pháp và cấu trúc đôi khi nhận nhầm.
- **Câu ví dụ** luôn là câu thật, kèm link tới đúng giây trong video hoặc tới bài blog. Mỗi bài blog chỉ lưu tối đa 12 câu, không lưu bài gốc.
- **Tự làm mới** (`job.ts`, Vercel Schedules gọi `/api/dev-english/lexicon/run` vào phút 30 mỗi giờ): đọc video vừa có phụ đề và bài blog mới. Mỗi 6 giờ xem lại danh sách bài của các blog có sẵn. Blog nào từ chối thì nghỉ tới lượt sau; bài lỗi thử lại sau 20 giờ, tối đa 5 lần.
- **Mục mới, mỗi ngày một lần**: lấy phần "Cần học" của các bài blog đã mở, và đưa cho AI tối đa 140 cụm lặp lại nhiều trong video để chọn nhiều nhất 10 (một lượt Gemini, không tính vào hạn mức của người học). Cụm đã đưa thì không đưa lại. Mục mới cũng phải đủ điều kiện trên mới hiện, có chữ "Mới" trong 14 ngày.
- Khi có thêm mục, video được đếm lại ngay; bài blog đọc lại tối đa mỗi tuần một lần, nên số blog của mục mới tăng dần.
- Chạy tay trên máy: `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/dev-english/lexicon/run`.
- Cần ba bảng trong `supabase/migrations/20270103_dev_english_lexicon.sql`.

### Giai đoạn 1h: podcast (xong phần code)

Làm ngày 2/1/2027. Mục "Podcast" trong nút Menu, code ở `src/lib/dev-english/podcast/` và `src/components/dev-english/podcast/`.

- **Nguồn**: softskills.audio và changelog.com, đọc từ RSS của từng chương trình (`src/data/dev-english/podcasts.ts`). Chương trình đã dừng nằm ở nhóm riêng và không vào danh sách "Mới nhất". Practical AI đã rời Changelog nên không có. Feed chứa đủ mọi tập, nên không cần bảng riêng cho danh sách.
- **Âm thanh** phát thẳng từ hai trang, app không lưu bản sao. Là thẻ `<audio>` nên khoá màn hình vẫn nghe được.
- **Dùng lại trang video**: nghe từng câu, luyện đoạn, đáng học, lưu cụm, tóm tắt, nhại lại. Mã tập có dạng `news/185`; có dấu gạch chéo nên không lẫn với mã YouTube. Ghi chú dùng chung trường `videoId`.
- **Phụ đề** do Whisper (Cloudflare) chép, vì Soft Skills không có transcript và transcript của Changelog không có mốc thời gian. Mỗi request chép 3 phút, mất 15–40 giây, có phần nào học được phần đó. Câu bị cắt ở cuối phần được để lại cho phần sau.
- Gọi Whisper kèm lời mồi có tên chương trình và tên tập, và cho nhớ ngữ cảnh. Không có hai thứ này thì nhiều phút liền không có dấu câu. Nhớ ngữ cảnh đôi khi làm Whisper lặp chữ mãi; app phát hiện thì chép lại phần đó không nhớ ngữ cảnh.
- **Mốc thời gian** tính bằng cách đếm frame MP3 (`mp3.ts`), không cần ffmpeg. Đo bằng âm thanh thật trong Chrome: lệch 0,03 giây ở phút 88 của tập dài 1 giờ 44.
- **Chi phí**: khoảng 47 neuron mỗi phút, tức 12% hạn mức 10.000 neuron/ngày cho tập 26 phút và 49% cho tập 1 giờ 44. Hạn mức dùng chung với phần ảnh và chat, nên phụ đề chỉ chạy khi người học bấm, không có việc chạy nền. Cần đăng nhập, mỗi tập tính một lượt AI khi bắt đầu.
- **Lưu chung** trong bảng `dev_english_podcast_transcripts` (`supabase/migrations/20270104_dev_english_podcasts.sql`). Chưa có bảng thì vẫn nghe được nhưng không tạo được phụ đề.
- **Tiến độ** nằm trong `podcasts`. App Android chưa biết trường này; `sync.ts` ghi lại như với `blogs`.
- **Tóm tắt dùng chung** cho cả video và podcast (bảng `dev_english_summaries`, mỗi đoạn một dòng): ai tạo trước thì người sau và máy khác dùng lại, không tốn lượt AI. Server chỉ lưu khi lời trình duyệt gửi lên khớp với phụ đề server đang giữ, nên phụ đề dán tay thì tóm tắt chỉ nằm trong trình duyệt đó.
- **Âm thanh của Soft Skills đi qua `/api/dev-english/podcasts/sound`**: nhiều tập từ 540 trở về trước nén với tốc độ thay đổi, mục lục trong MP3 lệch tới 11 giây nên tua xong tiếng không khớp phụ đề. Route bọc nguyên các khung MP3 vào MP4 có bảng vị trí từng khung (`podcast/mp4.ts`), không nén lại, không lưu file, khoảng 30 MB băng thông Vercel mỗi lần nghe hết một tập. Tập nén cố định thì được chuyển thẳng về file gốc.
- **Chỗ Whisper bỏ sót**: có lần Whisper nhảy qua 27 giây lời nói (tập softskills/538, 4:10–4:38). Mỗi phần chép xong mà có khoảng trống trên 5 giây thì app cho nghe lại riêng đoạn đó và chèn lời vào (`podcast/gaps.ts`). Nhạc hoặc im lặng thì để trống.
- **Job phụ đề lúc 22:00 giờ Việt Nam** (`podcast/caption-job.ts`, Vercel Schedules gọi `/api/dev-english/podcasts/captions/run`): mỗi tối tối đa 90 phút audio, chỉ Soft Skills Engineering và Changelog News. Tập đang chép dở làm trước, rồi đến tập mới trong 30 ngày. Mỗi lượt làm khoảng 2 phút rồi tự gọi lượt sau. Không trừ lượt AI của tài khoản nào. Các tập khác vẫn bấm tay.
- Chưa có: lưu để nghe khi không có mạng (chỉ có nút mở file MP3), và podcast trong trang "Hay gặp".

### Giai đoạn 2: đo lường và đồng bộ

Bài đầu vào tuần 0, sổ lỗi, chat tự do, bảng Supabase và hàm merge.

Xong khi: chạy được một lần đo đầy đủ, học trên hai thiết bị không mất dữ liệu.

### Giai đoạn 3: nội dung tuần 1–12

Đưa script đếm cụm vào `scripts/`, duyệt khoảng 600 mục, kênh nhóm, phrasebook.

### Giai đoạn 4: vòng 2, thêm nói

Ghi âm, nhận giọng nói, nói 3 vòng, nội dung tuần 13–24.

### Kiểm thử

Theo kiểu `node:test` có sẵn: merge tiến độ, nhận ra cụm đã dùng kể cả khi chia thì, bỏ qua văn phong chat khi chấm, chấm chính tả, kiểm tra dữ liệu (id trùng, đoạn nghe thiếu nguồn).

Trước khi viết code cần đọc hướng dẫn trong `node_modules/next/dist/docs/` như `AGENTS.md` yêu cầu.

## 9. Rủi ro

| Rủi ro | Cách xử lý |
|---|---|
| AI sửa oan hoặc bỏ sót lỗi | Bộ câu thử chạy lại mỗi khi đổi prompt hoặc model. Quy tắc cố định cho lỗi quen thuộc. Nút "Câu của tôi đúng" để bỏ một chỗ sửa |
| Chờ AI trả lời hơn 3 giây | Hiện "Sam đang nhập…", giống chat thật |
| Giọng đọc máy dễ nghe hơn người thật | Chỉ là bậc đầu. Khi người học hiểu gần hết thì mời nghe podcast thật |
| Đoạn nghe quá khó lúc đầu | Đã xảy ra ở tuần thử, kể cả đoạn 129 từ/phút. Bắt đầu bằng hội thoại soạn sẵn |
| Link audio gốc bị đổi | Script kiểm tra link định kỳ, mỗi buổi có một đoạn dự phòng |
| Nội dung chat gửi tới Gemini | Nhắc không dán code hay thông tin mật của công ty |
| Thẻ ôn dồn lại | Tạm dừng mục mới khi còn hơn 30 thẻ đến hạn, mỗi mục chỉ có một thẻ |
| Mất tiến độ khi xóa dữ liệu web hoặc đổi máy | Đăng nhập để đồng bộ qua Supabase; vẫn có file sao lưu ở trang Tiến độ |

## 10. Nguồn tham khảo

- Độ phủ từ vựng khi nghe: [Schmitt và cộng sự, Language Teaching](https://www.cambridge.org/core/journals/language-teaching/article/how-much-vocabulary-is-needed-to-use-english-replication-of-van-zeeland-schmitt-2012-nation-2006-and-cobb-2007/1D217A56A2E0056E67802A6A8360FDDE)
- Chat và khả năng nói: [Lin 2014, phân tích tổng hợp, ReCALL](https://cambridge.org/core/journals/recall/article/computermediated-communication-cmc-in-l2-oral-proficiency-development-a-metaanalysis/638CE918F42429104E2E582D5AD771B0)
- Chat của lập trình viên: [DISCO, Zenodo](https://zenodo.org/record/5909202)
- Kỹ thuật 4/3/2: [Tran và Saito 2021, bản tóm tắt](https://discovery.ucl.ac.uk/10156231/1/OASIS_Summary_Tran_and_Saito_2021.pdf), [bài tổng quan, American English](https://americanenglish.state.gov/files/ae/resource_files/63_3_p02-08.pdf)
- [Transcript Changelog](https://github.com/thechangelog/transcripts), [NGSL-Spoken](https://www.newgeneralservicelist.com/ngsl-spoken), [AMI Corpus](https://groups.inf.ed.ac.uk/ami/corpus/)
- [Bảng giá Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- Phụ đề khi xem video: Montero Perez, Van den Noortgate và Desmet 2013, *System* 41, 720–739. Mới đọc phần trích trong các bài tổng quan
- Shadowing: [Hamada, bài tổng quan](https://journals.sagepub.com/doi/10.1177/0033688218771380)
- Ôn giãn cách: [Kim và Webb 2022, bản tóm tắt](https://eld.bl.uk/catalog/100152978253_0x000001)
