import { VocabularyWord } from '@/types/vocabulary';
import {
  cleanInsightText,
  getCachedMindMapInsight,
  saveCachedMindMapInsight,
} from './nodeInsightShared';
import { MindMapGraph, MindMapNode } from './types';

export interface CoreMeaningFacet {
  title: string;
  patternHint: string;
  explanation: string;
  examples: string[];
}

export interface RootFamilyInsightData {
  rootKey: string;
  rootLabel: string;
  origin: string;
  rootMeaning: string;
  coreMentalModel: string;
  nativeMindset: string;
  coreFacets: CoreMeaningFacet[];
  learningTip: string;
  sampleWords: string[];
  provider?: 'gemini' | 'cloudflare' | 'vocabulary-data' | 'fallback';
  model?: string;
  generatedAt: string;
}

export interface RootFamilyTarget {
  rootKey: string;
  rootLabel: string;
  origin: string;
  rootMeaning: string;
  memberNodeWordIds: string[];
  memberWordLabels: string[];
}

export interface RawRootFamilyPayload {
  coreMentalModel?: unknown;
  nativeMindset?: unknown;
  coreFacets?: unknown;
  learningTip?: unknown;
}

interface CuratedStemProfile {
  coreMentalModel: string;
  nativeMindset: string;
  facets: Array<{
    title: string;
    patternHint: string;
    explanation: string;
    wordMatcher?: RegExp;
  }>;
  learningTip: string;
}

const CURATED_STEM_PROFILES: Record<string, CuratedStemProfile> = {
  'fac / fact / fect': {
    coreMentalModel:
      'Gốc Latin "facere" (làm, tạo tác) trong tư duy bản xứ không chỉ là "làm tay chân" như "do/make", mà là tác động có chủ đích để tạo ra sản phẩm, hiệu quả, tiêu chuẩn hoặc biến đổi trạng thái của sự vật.',
    nativeMindset:
      'Người bản xứ dùng họ từ fac/fact/fect chủ yếu trong bối cảnh công việc, quản trị, kỹ thuật, tài chính và pháp lý — nơi hành động gắn liền với đầu ra đo lường được (hiệu suất, lợi nhuận, chứng thực, hay lỗi/thiếu hụt chuẩn).',
    facets: [
      {
        title: 'Biến đổi trạng thái ("Làm cho trở thành X")',
        patternHint: '-fy / -fic- (clarify, verify, certify, facilitate)',
        explanation:
          'Lấy một tính chất rồi làm cho sự vật đạt trạng thái đó: rõ ràng hơn (clarify), đúng sự thật (verify), chắc chắn hợp lệ (certify) hay dễ thực hiện hơn (facilitate).',
        wordMatcher: /(clarif|verif|certif|facilit|identif|amplif|ratif|nullif|indemnif)/i,
      },
      {
        title: 'Tạo ra kết quả, hiệu suất & giá trị',
        patternHint: 'ef- / pro- / bene- + fect/fic/fit (efficiency, profit, benefits)',
        explanation:
          'Nhấn mạnh mối quan hệ đầu vào → đầu ra: làm ra kết quả tối ưu ít lãng phí (efficiency), tiến tới sinh lời/thành thạo (profit, proficient), hay tạo phúc lợi cộng thêm (benefits).',
        wordMatcher: /(efficien|effect|profit|proficien|benefit)/i,
      },
      {
        title: 'Làm thiếu hụt hoặc lệch chuẩn',
        patternHint: 'de- + fect/fic (defect, deficit, deficiency)',
        explanation:
          'Tiền tố "de-" (rời khỏi, sụt xuống) biến nghĩa "làm" thành "làm chưa tới chuẩn": lỗi sản phẩm (defect) hoặc thiếu hụt ngân sách/nguồn lực (deficit, deficiency).',
        wordMatcher: /(defect|deficit|deficien)/i,
      },
      {
        title: 'Chế tác, cấu trúc & quy trình chuẩn hóa',
        patternHint: 'fact- / fac- (factory, manufacturing, facsimile, specification)',
        explanation:
          'Gắn với hoạt động sản xuất công nghiệp, quy cách kỹ thuật hoặc tạo bản sao chính xác theo mẫu.',
        wordMatcher: /(factor|manufactur|facsimil|specif|refact|feature)/i,
      },
    ],
    learningTip:
      'Thấy fac / fact / fect / fic / fit / fy → nghĩ ngay "làm / tạo ra", rồi ghép với tiền tố: pro- (tiến tới), ef- (ra kết quả), de- (hụt/lệch), bene- (tốt), hoặc tính từ trước -fy.',
  },
  port: {
    coreMentalModel:
      'Gốc Latin "portare" (mang, vác, chuyển đi) và "portus" (cửa ngõ, bến cảng) tạo nên hình ảnh trung tâm trong đầu người bản xứ: sự dịch chuyển người, hàng hóa hoặc thông tin đi xuyên qua một ranh giới hay điểm trung chuyển.',
    nativeMindset:
      'Người bản xứ cảm nhận họ "port" rất trực quan theo hướng di chuyển: mang vào (import), mang ra (export), mang xuyên qua (transport), mang quay lại thành báo cáo (report), hoặc nâng đỡ từ bên dưới (support).',
    facets: [
      {
        title: 'Vận chuyển & giao thương xuyên biên giới',
        patternHint: 'ex- / im- / trans- + port (export, import, transport)',
        explanation:
          'Chỉ hướng dịch chuyển hàng hóa hoặc hành khách: ra ngoài biên giới (export), vào trong nước (import), hoặc đi xuyên qua khoảng cách (transport).',
        wordMatcher: /(export|import|transport)/i,
      },
      {
        title: 'Mang thông tin quay lại ("Báo cáo")',
        patternHint: 're- + port (report, reporter, reporting)',
        explanation:
          'Trong tư duy bản xứ, "report" là "mang dữ liệu/sự việc quay trở lại" (re- + portare) cho cấp trên hoặc công chúng nắm tình hình.',
        wordMatcher: /report/i,
      },
      {
        title: 'Cửa ngõ, giấy thông hành & điểm trung chuyển',
        patternHint: 'port / airport / seaport / passport / portal',
        explanation:
          'Mở rộng sang không gian giao thông và số hóa: cảng biển (seaport), sân bay (airport), giấy phép qua cửa (passport) hay cổng thông tin (portal).',
        wordMatcher: /(airport|seaport|passport|portal|\bport\b)/i,
      },
    ],
    learningTip:
      'Nhớ "port = mang/cổng", rồi nhìn tiền tố chỉ hướng: im- (vào), ex- (ra), trans- (xuyên qua), re- (quay lại), sup- (nâng đỡ).',
  },
  'duc / duct': {
    coreMentalModel:
      'Gốc Latin "ducere" (dẫn dắt, kéo đi theo hướng) mang hình ảnh một người dẫn đường hoặc một đường ống/quy trình định hướng dòng chảy con người, thông tin hay sản phẩm.',
    nativeMindset:
      'Với người bản xứ, họ "duc/duct" luôn hàm ý có sự dẫn dắt có trật tự từ điểm đầu đến kết quả: dẫn ra sản phẩm (produce), dẫn xuống/cắt giảm (reduce, deduct), dẫn dắt hành vi (conduct), hay dẫn dắt người mới (induct).',
    facets: [
      {
        title: 'Dẫn ra thành quả & sản xuất',
        patternHint: 'pro- + duc/duct (produce, product, productivity)',
        explanation:
          'Tiền tố "pro-" (ra phía trước) + dẫn → đưa cái gì đó ra trước mắt hoặc ra thị trường thành sản phẩm và năng suất.',
        wordMatcher: /(produc|productivity)/i,
      },
      {
        title: 'Kéo xuống, khấu trừ & thu hẹp',
        patternHint: 'de- / re- + duc/duct (deduct, deduction, reduction)',
        explanation:
          'Dẫn lùi lại hoặc kéo tách ra khỏi tổng ban đầu — dùng rất phổ biến trong kế toán/thuế (deduct) và tối ưu vận hành (downtime reduction).',
        wordMatcher: /(deduct|reduc)/i,
      },
      {
        title: 'Dẫn dắt con người, quy tắc & dòng truyền dẫn',
        patternHint: 'con- / in- / intro- + duct (conduct, induction, conduit)',
        explanation:
          'Chỉ cách điều hành, chuẩn mực ứng xử (code of conduct), hướng dẫn nhập môn (induction) hoặc đường ống/kênh dẫn vật lý (conduit, viaduct).',
        wordMatcher: /(conduct|induct|introduc|conduit|viaduct|educat)/i,
      },
    ],
    learningTip:
      'Hình dung một sợi dây dẫn hướng: pro- (đưa ra), re-/de- (kéo bớt xuống), con- (dẫn cùng nhau/hành xử), intro- (dẫn vào trong).',
  },
  'mit / miss': {
    coreMentalModel:
      'Gốc Latin "mittere" (gửi đi, thả đi, trao tay) gợi lên hành động phóng một thông điệp, hồ sơ, khoản tiền hoặc quyền hạn từ người gửi tới đích nhận.',
    nativeMindset:
      'Trong văn phong công sở và pháp lý, người bản xứ dùng "mit/miss" cho những giao dịch trang trọng có tính bàn giao hoặc ủy thác: nộp hồ sơ lên (submit), chuyển tiền đi (remit), giao phó nhiệm vụ (commit, commission), hay cấp phép đi qua (permit).',
    facets: [
      {
        title: 'Nộp, gửi đi & truyền phát',
        patternHint: 'sub- / trans- / re- / e- + mit/miss (submit, transmit, remit, emission)',
        explanation:
          'Thể hiện hướng gửi: đẩy xuống dưới quyền xét duyệt (submit), truyền qua khoảng cách (transmit), gửi tiền thanh toán lại (remit), hay phát thải ra ngoài (emission).',
        wordMatcher: /(submit|submiss|transmit|transmiss|remit|emiss|messag)/i,
      },
      {
        title: 'Giao phó, cam kết & ủy quyền',
        patternHint: 'com- + mit/miss (commit, commitment, committee, commission)',
        explanation:
          'Gửi gắm trách nhiệm cùng nhau: hội đồng được ủy thác (committee), sự cam kết (commitment), hay tiền hoa hồng/ủy nhiệm (commission).',
        wordMatcher: /(commit|commiss)/i,
      },
      {
        title: 'Cho phép thông qua / tiếp nhận',
        patternHint: 'per- / ad- + mit/miss (permit, admissible)',
        explanation:
          '"Cho đi qua" (per- + mittere) thành giấy phép (permit), hoặc "cho đi vào" (ad- + mittere) thành chứng cứ hợp lệ trước tòa (admissible).',
        wordMatcher: /(permit|admiss)/i,
      },
    ],
    learningTip:
      'Nhớ "mit/miss = gửi/thả đi": sub- (gửi lên cấp trên), re- (gửi tiền lại), trans- (truyền đi xa), com- (gửi gắm trách nhiệm), per- (cho đi qua).',
  },
  sign: {
    coreMentalModel:
      'Gốc Latin "signum" (dấu hiệu, ấn tín) gắn với tư duy bản xứ về việc "đóng dấu xác nhận, chỉ định rõ ràng hoặc đánh dấu chủ quyền/trách nhiệm".',
    nativeMindset:
      'Người bản xứ không chỉ hiểu "sign" là ký tên trên giấy; họ nhìn đó là hành vi tạo dấu mốc pháp lý hoặc phân công rành mạch: chỉ định vai trò (designate), giao nhiệm vụ (assign), rút khỏi vị trí (resign), hay ký gửi hàng (consign).',
    facets: [
      {
        title: 'Ký xác thực & dấu hiệu nhận diện',
        patternHint: 'sign / signature / signal (digital signature, door sign, signal)',
        explanation:
          'Mang nghĩa trực tiếp của dấu ấn và chữ ký: xác thực danh tính (signature), biển báo chỉ dẫn (door sign) hoặc tín hiệu truyền tin (signal).',
        wordMatcher: /(signature|\bsign\b|signs|sign-up|signal|signer)/i,
      },
      {
        title: 'Chỉ định, phân công & bàn giao',
        patternHint: 'as- / de- / con- + sign (assign, designate, consign)',
        explanation:
          '"Đóng dấu gắn cho ai": phân công công việc/tài sản (assign), chỉ định chức danh (designate), hoặc giao hàng ký gửi (consignment).',
        wordMatcher: /(assign|design|consign)/i,
      },
      {
        title: 'Từ bỏ dấu ấn / rút lui',
        patternHint: 're- + sign (resign)',
        explanation:
          '"Ký trả lại" ấn tín chức vụ → từ chức, rút lui khỏi vị trí đang nắm giữ.',
        wordMatcher: /resign/i,
      },
    ],
    learningTip:
      'Gốc sign = "dấu ấn/ký xác nhận": as- (gắn việc cho ai), de- (đánh dấu chọn riêng), con- (giao ký gửi chung), re- (ký trả lại → từ chức).',
  },
  'spect / spic': {
    coreMentalModel:
      'Gốc Latin "specere" (nhìn kỹ, quan sát) trong tư duy bản xứ luôn gắn với ánh nhìn có chủ đích: soi xét chi tiết, nhìn về phía trước hoặc nhìn nhận từ một góc độ.',
    nativeMindset:
      'Người bản xứ dùng họ từ này khi nói đến kiểm tra chất lượng, đánh giá rủi ro và tầm nhìn chiến lược — không phải cái nhìn thoáng qua, mà là quan sát có phân tích.',
    facets: [
      {
        title: 'Soi xét & kiểm tra kỹ lưỡng',
        patternHint: 'in- + spect (inspect, inspector, inspection)',
        explanation:
          '"Nhìn sâu vào bên trong" để đối chiếu tiêu chuẩn an toàn, chất lượng hàng hóa hoặc hồ sơ.',
        wordMatcher: /inspect/i,
      },
      {
        title: 'Nhìn về phía trước & triển vọng',
        patternHint: 'pro- + spect (prospect, prospective, prospectus)',
        explanation:
          '"Nhìn ra phía trước" để đánh giá khách hàng tiềm năng (prospect), cơ hội tương lai hay bản cáo bạch đầu tư (prospectus).',
        wordMatcher: /prospect/i,
      },
    ],
    learningTip:
      'Nhớ "spect/spic = nhìn": in- (nhìn vào trong → thanh tra), pro- (nhìn về trước → triển vọng/khách hàng tiềm năng), per- (nhìn xuyên suốt → góc nhìn).',
  },
  'vid / vis': {
    coreMentalModel:
      'Gốc Latin "videre" (nhìn thấy, nhận ra) liên kết chặt chẽ giữa thị giác vật lý và "nhìn thấy trước bằng trí tuệ" (dự liệu, giám sát, cung cấp).',
    nativeMindset:
      'Với người bản xứ, "thấy" đồng nghĩa với "nắm rõ và lường trước": nhìn từ trên cao xuống là giám sát (supervise), nhìn trước để chuẩn bị là cung ứng/thận trọng (provide, provision, prudence), nhìn lại để chỉnh sửa là kiểm duyệt (revise, review).',
    facets: [
      {
        title: 'Nhìn trước & chu cấp / thận trọng',
        patternHint: 'pro- + vid/vis (provide, provision, prudence)',
        explanation:
          '"Nhìn trước tương lai" để chuẩn bị sẵn nguồn lực (provide, provision) hoặc cân nhắc kỹ rủi ro (prudence).',
        wordMatcher: /(provid|provis|prud)/i,
      },
      {
        title: 'Quan sát, giám sát & rà soát lại',
        patternHint: 'super- / re- / inter- + vis/vid (supervise, review, revision, interview)',
        explanation:
          'Nhìn từ trên xuống (supervise), nhìn lại để sửa đổi (review, revision), hay nhìn nhau trao đổi trực tiếp (interview).',
        wordMatcher: /(supervis|review|revis|interview|visit|survey)/i,
      },
      {
        title: 'Hình ảnh, bằng chứng & hiển thị',
        patternHint: 'vis- / evid- (video, television, evidence, visa)',
        explanation:
          'Những gì hiện rõ ra trước mắt để chứng minh (evidence) hoặc truyền tải qua màn hình (video, videoconference).',
        wordMatcher: /(video|televis|evid|visa|view)/i,
      },
    ],
    learningTip:
      'Nhớ "vid/vis = nhìn thấy": super- (nhìn từ trên → giám sát), pro- (nhìn trước → cung cấp/thận trọng), re- (nhìn lại → sửa đổi).',
  },
  'ced / cess': {
    coreMentalModel:
      'Gốc Latin "cedere" (đi, tiến bước, nhường bước) mô tả chuyển động tiến lên theo trình tự hoặc lùi lại nhường chỗ trong thương lượng và kinh tế.',
    nativeMindset:
      'Người bản xứ tư duy "ced/cess" theo dòng chảy quy trình và sự nhượng bộ: bước tiếp liên tục là quy trình (process, procedure), lùi lại là suy thoái (recession), nhường bớt là nhượng quyền/nhượng bộ (concession), đi trước làm mẫu là tiền lệ (precedent).',
    facets: [
      {
        title: 'Tiến bước theo quy trình tuần tự',
        patternHint: 'pro- + ced/cess (procedure, process, processor, proceedings)',
        explanation:
          'Diễn tả từng bước tiến lên có hệ thống trong sản xuất, phần mềm hoặc thủ tục pháp lý.',
        wordMatcher: /(proced|process)/i,
      },
      {
        title: 'Lùi lại, vượt quá hoặc nhường bước',
        patternHint: 're- / ex- / con- / suc- + cess (recession, excess, concession, succession)',
        explanation:
          'Đi giật lùi (recession), đi vượt ngưỡng (excess), nhường bước thỏa hiệp (concession) hay bước tiếp kế nhiệm (succession).',
        wordMatcher: /(recess|excess|concess|success|preced|access)/i,
      },
    ],
    learningTip:
      'Gốc ced/cess = "đi/nhường": pro- (đi tới → quy trình), re- (đi lùi → suy thoái), ex- (đi quá → dư thừa), ac- (đi tới → tiếp cận).',
  },
  'cap / cept / ceiv': {
    coreMentalModel:
      'Gốc Latin "capere" (nắm lấy, chứa đựng, tiếp nhận) tạo ra hai nhánh tư duy song song: "dung tích chứa được" và "hành động tiếp nhận/cầm giữ".',
    nativeMindset:
      'Trong kinh doanh và công nghệ, người bản xứ dùng họ này khi nói về sức chứa vận hành (capacity), tiếp nhận hàng hóa/khách hàng (receive, receipt, reception), nắm bắt ý niệm (concept) hoặc chiếm giữ vị trí (occupy).',
    facets: [
      {
        title: 'Tiếp nhận & xác nhận đã nhận',
        patternHint: 're- / ac- + ceiv/cept (receive, receipt, reception, acceptance)',
        explanation:
          'Đón nhận thông tin, khách hàng hoặc hàng hóa và lập chứng từ xác nhận (goods receipt note, acceptance certificate).',
        wordMatcher: /(receiv|receipt|recept|accept)/i,
      },
      {
        title: 'Sức chứa, nắm giữ & chiếm lĩnh',
        patternHint: 'cap- / oc-cup- (capacity, occupy, occupant, principal)',
        explanation:
          'Khả năng chứa đựng hoặc xử lý tối đa (capacity), nắm giữ không gian sử dụng (occupy), hay người nắm vai trò chính (principal).',
        wordMatcher: /(capac|occup|princip|cater|cable)/i,
      },
      {
        title: 'Nắm bắt ý tưởng & ngoại lệ',
        patternHint: 'con- / ex- / re- + cept/cup (concept, exceptional, recuperate)',
        explanation:
          'Nắm bắt khái niệm trong đầu (concept), tách ra khỏi số đông (exceptional) hoặc lấy lại sức/vốn (recovery, recuperate).',
        wordMatcher: /(concept|except|recov|recuper|recipe|caption)/i,
      },
    ],
    learningTip:
      'Nhớ "cap/cept/ceiv = nắm, nhận, chứa": re- (nhận lại → biên lai), ac- (nhận vào → chấp nhận), con- (nắm chung ý → khái niệm), ex- (lấy ra ngoài → ngoại lệ).',
  },
  'act / ag': {
    coreMentalModel:
      'Gốc Latin "agere" (thúc đẩy, hành động, điều phối) chỉ nguồn động lực khiến một sự việc hoặc giao dịch chuyển động và có hiệu lực.',
    nativeMindset:
      'Người bản xứ phân biệt rõ người/đơn vị thay mặt hành động (agent, agency), đầu việc cần xử lý (agenda, action item), và sự tác động qua lại/giao dịch (interaction, transaction, enact).',
    facets: [
      {
        title: 'Người đại diện & đơn vị thực thi',
        patternHint: 'ag- (agent, agency, actuary, navigator)',
        explanation:
          'Chủ thể được trao quyền đứng ra hành động, môi giới hoặc điều hướng thay cho bên khác.',
        wordMatcher: /(agent|agency|actuar|navigat)/i,
      },
      {
        title: 'Chương trình hành động & giao dịch',
        patternHint: 'agend- / act- (agenda, action, transaction, interaction)',
        explanation:
          'Danh mục việc phải làm (agenda), hành động cụ thể (action plan), trao đổi qua lại (interaction) hay giao dịch mua bán xuyên biên (transaction).',
        wordMatcher: /(agend|action|transact|interact|enact|litigat)/i,
      },
    ],
    learningTip:
      'Gốc act/ag = "hành động/thúc đẩy": agent là người làm thay, agenda là việc cần làm, trans-act là giao dịch qua lại, en-act là ban hành hiệu lực.',
  },
};

function summarizeMemberMindset(memberWords: VocabularyWord[]): string {
  const highlights: string[] = [];
  for (const w of memberWords.slice(0, 4)) {
    const think = cleanInsightText(w.nativeMindset?.howNativesThink);
    if (think) {
      highlights.push(`• "${w.word}": ${think}`);
    }
  }
  return highlights.join(' ');
}

function buildSynthesizedFacets(
  rootKey: string,
  rootMeaning: string,
  memberWords: VocabularyWord[]
): CoreMeaningFacet[] {
  const verbs = memberWords.filter((w) => w.partOfSpeech.includes('verb'));
  const nouns = memberWords.filter((w) => w.partOfSpeech.includes('noun'));
  const modifiers = memberWords.filter(
    (w) => w.partOfSpeech.includes('adjective') || w.partOfSpeech.includes('adverb')
  );

  const facets: CoreMeaningFacet[] = [];

  if (verbs.length > 0) {
    facets.push({
      title: 'Hành động & quá trình cốt lõi',
      patternHint: `Động từ thuộc gốc "${rootKey}"`,
      explanation: `Diễn tả trực tiếp hành động hoặc sự vận động mang nghĩa "${rootMeaning || rootKey}" trong ngữ cảnh công việc và giao tiếp.`,
      examples: verbs.slice(0, 5).map((w) => w.word),
    });
  }

  if (nouns.length > 0) {
    facets.push({
      title: 'Thực thể, kết quả & vai trò liên quan',
      patternHint: `Danh từ phát triển từ gốc "${rootKey}"`,
      explanation: `Chuyển hóa ý niệm "${rootMeaning || rootKey}" thành kết quả, chứng từ, đối tượng hoặc người thực hiện cụ thể.`,
      examples: nouns.slice(0, 5).map((w) => w.word),
    });
  }

  if (modifiers.length > 0) {
    facets.push({
      title: 'Tính chất & trạng thái mô tả',
      patternHint: `Tính từ / trạng từ gốc "${rootKey}"`,
      explanation: `Mô tả đặc tính, mức độ hoặc điều kiện gắn liền với khái niệm trung tâm của gốc "${rootKey}".`,
      examples: modifiers.slice(0, 5).map((w) => w.word),
    });
  }

  if (facets.length === 0 && memberWords.length > 0) {
    facets.push({
      title: `Nhánh nghĩa chính của "${rootKey}"`,
      patternHint: rootMeaning || rootKey,
      explanation: `Các từ cùng chia sẻ hạt nhân ngữ nghĩa "${rootMeaning || rootKey}", được phân biệt qua tiền tố và hậu tố đi kèm.`,
      examples: memberWords.slice(0, 6).map((w) => w.word),
    });
  }

  return facets;
}

/**
 * Resolves Root Family metadata and member word labels when the user selects
 * the center node of a Root Family Mind Map (`root:<key>`).
 */
export function resolveRootFamilyTarget(
  node: MindMapNode | null,
  graph: MindMapGraph | null
): RootFamilyTarget | null {
  if (!node || !graph) return null;
  if (node.type !== 'center' || !node.id.startsWith('root:') || node.id === 'root:empty') {
    return null;
  }

  const rootKey = node.id.slice('root:'.length).trim();
  const rootLabel = node.label.trim();
  const origin = cleanInsightText(node.meta?.origin) || 'Classical';
  const rootMeaning = cleanInsightText(node.meta?.rootMeaning) || rootKey;

  const memberNodes = graph.nodes.filter((n) => n.type === 'root-group');
  const memberNodeWordIds = memberNodes
    .map((n) => n.wordId)
    .filter((id): id is string => Boolean(id));
  const memberWordLabels = memberNodes.map((n) => n.label.trim()).filter(Boolean);

  return {
    rootKey,
    rootLabel,
    origin,
    rootMeaning,
    memberNodeWordIds,
    memberWordLabels,
  };
}

/**
 * Builds an instant local Vietnamese insight for a Root Family center node
 * using curated cognitive profiles (when available) and actual VocabularyWord entries.
 */
export function buildLocalRootFamilyInsight(params: {
  rootKey: string;
  rootLabel: string;
  origin: string;
  rootMeaning: string;
  memberWords: VocabularyWord[];
  fallbackLabels?: string[];
}): RootFamilyInsightData {
  const { rootKey, rootLabel, origin, rootMeaning, memberWords, fallbackLabels = [] } = params;
  const normalizedKey = rootKey.trim().toLowerCase();
  const curated = CURATED_STEM_PROFILES[normalizedKey];
  const sampleWords =
    memberWords.length > 0
      ? memberWords.slice(0, 8).map((w) => w.word)
      : fallbackLabels.slice(0, 8);

  if (curated) {
    const coreFacets: CoreMeaningFacet[] = curated.facets.map((facet) => {
      const matched = facet.wordMatcher
        ? memberWords.filter((w) => facet.wordMatcher!.test(w.word)).map((w) => w.word)
        : [];
      return {
        title: facet.title,
        patternHint: facet.patternHint,
        explanation: facet.explanation,
        examples: matched.slice(0, 5),
      };
    });

    return {
      rootKey,
      rootLabel,
      origin,
      rootMeaning,
      coreMentalModel: curated.coreMentalModel,
      nativeMindset: curated.nativeMindset,
      coreFacets,
      learningTip: curated.learningTip,
      sampleWords,
      provider: 'vocabulary-data',
      generatedAt: new Date().toISOString(),
    };
  }

  const formalityCounts = memberWords.reduce(
    (acc, w) => {
      const lvl = w.deepMeaning?.formalityLevel || 'neutral';
      acc[lvl] = (acc[lvl] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );
  const dominantFormality =
    (formalityCounts.formal || 0) >= (formalityCounts.neutral || 0)
      ? 'trang trọng / chuyên môn (formal)'
      : 'trung tính / ứng dụng rộng';

  const coreMentalModel = `Gốc ${origin} "${rootKey}" mang ý niệm cốt lõi là "${rootMeaning || rootKey}". Trong tư duy người bản xứ, mọi từ thuộc họ này đều xoay quanh hạt nhân ngữ nghĩa đó và được điều chỉnh hướng tác động bằng tiền tố hoặc chức năng từ loại bằng hậu tố.`;

  const mindsetFromWords = summarizeMemberMindset(memberWords);
  const nativeMindset = mindsetFromWords
    ? `Các từ trong họ "${rootKey}" thường xuất hiện ở văn phong ${dominantFormality}. Góc nhìn của người bản xứ qua từng từ tiêu biểu: ${mindsetFromWords}`
    : `Người bản xứ nhóm các từ gốc "${rootKey}" quanh cùng một hình ảnh trung tâm "${rootMeaning || rootKey}", dùng tiền tố để đổi hướng và hậu tố để chuyển đổi vai trò danh/động/tính từ.`;

  const coreFacets = buildSynthesizedFacets(rootKey, rootMeaning, memberWords);
  const learningTip = `Khi gặp từ mới chứa gốc "${rootKey}", hãy giữ nghĩa lõi "${rootMeaning || rootKey}" làm neo, rồi tách tiền tố phía trước (hướng/phủ định) và hậu tố phía sau (loại từ) để đoán nhanh nghĩa trong ngữ cảnh TOEIC.`;

  return {
    rootKey,
    rootLabel,
    origin,
    rootMeaning,
    coreMentalModel,
    nativeMindset,
    coreFacets,
    learningTip,
    sampleWords,
    provider: memberWords.length > 0 ? 'vocabulary-data' : 'fallback',
    generatedAt: new Date().toISOString(),
  };
}

function normalizeCoreFacets(
  rawFacets: unknown,
  fallbackFacets: CoreMeaningFacet[]
): CoreMeaningFacet[] {
  if (!Array.isArray(rawFacets) || rawFacets.length === 0) {
    return fallbackFacets;
  }

  const cleaned: CoreMeaningFacet[] = [];
  for (const item of rawFacets) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const title = cleanInsightText(obj.title);
    const explanation = cleanInsightText(obj.explanation);
    if (!title || !explanation) continue;

    const patternHint = cleanInsightText(obj.patternHint);
    const examples = Array.isArray(obj.examples)
      ? obj.examples
          .map((e) => cleanInsightText(e))
          .filter(Boolean)
          .slice(0, 6)
      : [];

    cleaned.push({
      title,
      patternHint,
      explanation,
      examples,
    });
  }

  return cleaned.length > 0 ? cleaned.slice(0, 5) : fallbackFacets;
}

/**
 * Normalizes AI/server root-family JSON into a guaranteed-safe RootFamilyInsightData object.
 */
export function normalizeRootFamilyPayload(
  raw: RawRootFamilyPayload,
  options: {
    fallback: RootFamilyInsightData;
    provider: 'gemini' | 'cloudflare' | 'vocabulary-data' | 'fallback';
    model?: string;
  }
): RootFamilyInsightData {
  const { fallback } = options;
  return {
    ...fallback,
    coreMentalModel: cleanInsightText(raw.coreMentalModel) || fallback.coreMentalModel,
    nativeMindset: cleanInsightText(raw.nativeMindset) || fallback.nativeMindset,
    coreFacets: normalizeCoreFacets(raw.coreFacets, fallback.coreFacets),
    learningTip: cleanInsightText(raw.learningTip) || fallback.learningTip,
    provider: options.provider,
    ...(options.model ? { model: options.model } : {}),
    generatedAt: new Date().toISOString(),
  };
}

const CACHE_STORAGE_KEY = 'toeic_mindmap_root_family_insight_v1';
const memoryRootFamilyCache = new Map<string, RootFamilyInsightData>();

function isValidRootFamilyInsight(value: unknown): value is RootFamilyInsightData {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<RootFamilyInsightData>;
  return Boolean(
    v.rootKey &&
      v.coreMentalModel &&
      v.nativeMindset &&
      Array.isArray(v.coreFacets) &&
      v.coreFacets.length > 0 &&
      v.learningTip
  );
}

export function getCachedRootFamilyInsight(
  rootKey: string,
  origin: string
): RootFamilyInsightData | null {
  return getCachedMindMapInsight(
    CACHE_STORAGE_KEY,
    memoryRootFamilyCache,
    rootKey,
    origin,
    isValidRootFamilyInsight
  );
}

export function saveCachedRootFamilyInsight(data: RootFamilyInsightData): void {
  saveCachedMindMapInsight(
    CACHE_STORAGE_KEY,
    memoryRootFamilyCache,
    data.rootKey,
    data.origin,
    data
  );
}
