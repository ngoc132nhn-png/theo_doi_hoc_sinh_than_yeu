/* ==========================================================================
   EduTrack KHTN - Dữ liệu mẫu, Chuyên đề gợi ý & Quản lý Lưu trữ
   ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'edutrack_khtn_store_v1';
  const AUTH_KEY = 'edutrack_khtn_auth_v1';
  const ACTIVE_SLUG_KEY = 'edutrack_khtn_active_slug_v2';
  const GH_PAT_KEY = 'edutrack_khtn_gh_pat_v1';
  const GH_CFG_KEY = 'edutrack_khtn_gh_cfg_v1';
  const SUPABASE_CONFIG = {
    url: 'https://ckgkizxfetpsehavqqhl.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNrZ2tpenhmZXRwc2VoYXZxcWhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg2MjEwNzMsImV4cCI6MjExNDE5NzA3M30.hHjZ1l7b77Ru-Sd1F_hstdP6HNYDcvVnsuSl_p_LN94'
  };
  const DEFAULT_GH_REPO = {
    owner: 'ngoc132nhn-png',
    repo: 'theo_doi_hoc_sinh_than_yeu',
    branch: 'main'
  };

  const DEFAULT_TUTOR_PROFILE = {
    showPublicProfile: true,
    avatarDataUrl: '',
    displayName: 'Thầy/Cô Gia sư Toán & KHTN',
    headline: 'Gia sư chuyên kèm Toán • Vật Lý • Hóa Học • KHTN (Lớp 6 – Lớp 12)',
    education: 'Tốt nghiệp / Chuyên ngành Sư phạm & Kỹ thuật Khoa học Tự nhiên',
    subjectsText: 'Toán, Vật Lý, Hóa Học, KHTN — Lấy gốc căn bản, Bồi dưỡng Khá/Giỏi & Ôn thi chuyển cấp',
    teachingMode: 'Dạy trực tiếp tại nhà & Online tương tác 1-1 qua bảng viết điện tử rõ nét',
    locationText: 'Linh hoạt khung giờ tối & cuối tuần',
    phone: '0901 234 567',
    zalo: '0901234567',
    facebookUrl: '',
    email: '',
    bio: 'Với tâm niệm mỗi học sinh đều có thể học tốt các môn Tự nhiên khi hiểu đúng bản chất thay vì học vẹt công thức, mình xây dựng hệ thống theo dõi học tập minh bạch này để Quý Phụ huynh luôn nắm rõ tiến độ từng buổi học, sự tiến bộ và những phần kiến thức con cần bù đắp qua từng tháng.',
    stats: [
      { value: '4+ năm', label: 'Kinh nghiệm kèm sát 1-1 & nhóm nhỏ' },
      { value: '50+ học sinh', label: 'THCS & THPT đã đồng hành tiến bộ' },
      { value: '92% tăng điểm', label: 'Tăng từ 1.5 – 3.0 điểm sau 2–3 tháng' },
      { value: '8.5 – 9.5+', label: 'Mức điểm nhiều học sinh đạt khi thi HK & vào 10' }
    ],
    achievements: [
      'Điểm thi khối Khoa học Tự nhiên (Toán – Lý – Hóa) đạt mức xuất sắc 9+ và nền tảng tư duy giải đề vững chắc.',
      'Giúp nhiều học sinh mất gốc, sợ môn Toán/Hóa lấy lại tự tin và nắm chắc kiến thức nền tảng chỉ sau 8–10 buổi đầu.',
      'Hơn 85% học sinh cuối cấp (Lớp 9 & Lớp 12) đỗ nguyện vọng 1 vào các trường THPT công lập và Đại học mục tiêu.',
      'Theo sát chuẩn chương trình GDPT mới, rèn kỹ năng trình bày tự luận chặt chẽ để không mất điểm thành phần đáng tiếc.'
    ],
    experiences: [
      'Gia sư 1 kèm 1 chuyên sâu Toán & KHTN (Lớp 6 – 12) | Thiết kế lộ trình cá nhân hóa theo đúng năng lực tiếp thu của từng học sinh, kiểm tra rà soát lỗ hổng định kỳ.',
      'Chuyên luyện thi Học kỳ & Tuyển sinh vào Lớp 10 | Hệ thống hóa sơ đồ tư duy từng chuyên đề, luyện phản xạ phân tích đề và kỹ năng phân bổ thời gian phòng thi.',
      'Đồng hành sát sao cùng Phụ huynh | Báo cáo minh bạch chuyên cần, thái độ, BTVN và kế hoạch khắc phục lỗi sai hàng tháng ngay trên hệ thống Web.'
    ],
    commitments: [
      'Minh bạch 100% sau từng buổi | Phụ huynh tra cứu được ngay lịch học thực tế, nhận xét buổi dạy, điểm kiểm tra và học phí bằng Mã học sinh riêng.',
      'Hiểu sâu bản chất – Không học vẹt | Giảng giải từ gốc rễ công thức và hiện tượng KHTN, rèn tính cẩn thận trong từng bước biến đổi tính toán.',
      'Kiểm tra & Đánh giá mỗi tháng | Tự động đối chiếu sự tiến bộ giữa các tháng và khoanh vùng chính xác các dạng bài con còn yếu để bù đắp kịp thời.',
      'Tận tâm & Trách nhiệm | Luôn chủ động dạy bù đầy đủ khi bận việc, hỗ trợ giải đáp bài tập khó cho học sinh ngoài giờ học qua Zalo.'
    ]
  };

  const VIETQR_BANKS = [
    { code: 'MB', name: 'MB Bank (Quân Đội)' },
    { code: 'VCB', name: 'Vietcombank' },
    { code: 'TCB', name: 'Techcombank' },
    { code: 'ICB', name: 'VietinBank' },
    { code: 'BIDV', name: 'BIDV' },
    { code: 'ACB', name: 'ACB (Á Châu)' },
    { code: 'VPB', name: 'VPBank' },
    { code: 'TPB', name: 'TPBank' },
    { code: 'VBA', name: 'Agribank' },
    { code: 'STB', name: 'Sacombank' },
    { code: 'VIB', name: 'VIB' },
    { code: 'HDB', name: 'HDBank' },
    { code: 'MSB', name: 'MSB' },
    { code: 'OCB', name: 'OCB' },
    { code: 'SHB', name: 'SHB' },
    { code: 'LPB', name: 'LPBank' }
  ];

  const STEM_GAP_PRESETS = {
    'Toán': [
      { topic: 'Biến đổi căn thức & quên điều kiện xác định (ĐKXĐ)', plan: 'Luyện 10 bài rút gọn phân thức/căn thức có bước đặt ĐKXĐ đầu tiên' },
      { topic: 'Nhầm dấu khi chuyển vế, phá ngoặc và nhân phân phối', plan: 'Rèn quy tắc kiểm tra dấu từng dòng biến đổi trước khi sang bước mới' },
      { topic: 'Hàm số, đồ thị & bài toán tương giao chứa tham số m', plan: 'Hệ thống lại sơ đồ tư duy điều kiện cắt nhau, tiếp xúc và định lý Vi-ét' },
      { topic: 'Chứng minh hình học (Đường tròn / Tam giác đồng dạng)', plan: 'Tập phân tích sơ đồ suy luận ngược từ kết luận lên giả thiết' },
      { topic: 'Trình bày lời giải tắt, thiếu lập luận chặt chẽ', plan: 'Áp dụng khung trình bày chuẩn 3 bước để tránh mất điểm thành phần' },
      { topic: 'Giải bài toán thực tế bằng cách lập phương trình / hệ PT', plan: 'Luyện kỹ năng kẻ bảng tóm tắt đại lượng và đơn vị trước khi đặt ẩn' }
    ],
    'Vật Lý': [
      { topic: 'Quên đổi đơn vị chuẩn SI (km/h → m/s, cm → m, g → kg)', plan: 'Bắt buộc ghi cột đổi đơn vị chuẩn ở phần Tóm tắt trước khi thay số' },
      { topic: 'Phân tích lực & chiếu phương trình vectơ lên trục tọa độ', plan: 'Vẽ hình to rõ, biểu diễn đủ các lực và chọn chiều dương trước khi chiếu' },
      { topic: 'Định luật Ôm & phân tích cấu trúc mạch điện nối tiếp / song song', plan: 'Luyện vẽ lại mạch điện tương đương và tính điện trở từng nhánh' },
      { topic: 'Dao động điều hòa & kỹ năng dùng vòng tròn lượng giác', plan: 'Ôn lại các góc đặc biệt trên đường tròn pha và bài toán thời gian ngắn nhất' },
      { topic: 'Nhầm công thức hoặc bỏ sót đơn vị ở đáp số cuối cùng', plan: 'Làm thẻ công thức trọng tâm theo chương và kiểm tra thứ nguyên cuối bài' }
    ],
    'Hóa Học': [
      { topic: 'Cân bằng phương trình hóa học & phản ứng Oxi hóa - Khử', plan: 'Luyện xác định số oxi hóa và thăng bằng electron qua 15 phương trình mẫu' },
      { topic: 'Áp dụng định luật Bảo toàn khối lượng & Bảo toàn nguyên tố', plan: 'Sơ đồ hóa hỗn hợp chất đầu - chất cuối thay vì viết tất cả PTHH dài' },
      { topic: 'Xác định chất dư - chất hết trong bài toán tính theo PTHH', plan: 'Rèn bước lập tỷ lệ số mol / hệ số cân bằng trước khi tính sản phẩm' },
      { topic: 'Nhầm hóa trị, công thức cấu tạo và danh pháp hợp chất', plan: 'Ôn bảng hóa trị & nhóm chức qua bài kiểm tra nhanh 5 phút đầu mỗi buổi' },
      { topic: 'Nhận biết chất & hoàn thành chuỗi sơ đồ phản ứng', plan: 'Tổng hợp bảng thuốc thử đặc trưng (kết tủa, khí, đổi màu) theo từng nhóm chất' }
    ],
    'KHTN': [
      { topic: 'Vận dụng công thức Khối lượng riêng, Áp suất & Lực đẩy Ác-si-mét', plan: 'Phân biệt rõ thể tích phần chìm với thể tích vật qua bài tập minh họa' },
      { topic: 'Cấu tạo nguyên tử, Bảng tuần hoàn & Liên kết hóa học', plan: 'Ôn quy tắc viết cấu hình/lớp electron và xác định hóa trị từ nhóm nguyên tố' },
      { topic: 'Đọc hiểu câu hỏi thực tiễn & xử lý bảng số liệu / đồ thị', plan: 'Luyện kỹ năng gạch chân từ khóa đại lượng và đọc trục đơn vị trên đồ thị' },
      { topic: 'Tính toán sai số thập phân và làm tròn kết quả quá sớm', plan: 'Giữ phân số tối giản ở bước trung gian, chỉ làm tròn ở kết quả cuối cùng' }
    ]
  };

  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    var mathPow = Math.pow;
    var maxWord = mathPow(2, 32);
    var lengthProperty = 'length';
    var i, j;
    var result = '';
    var words = [];
    var asciiBitLength = ascii[lengthProperty] * 8;
    var hash = (sha256.h = sha256.h || []);
    var k = (sha256.k = sha256.k || []);
    var primeCounter = k[lengthProperty];
    var isComposite = {};

    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) {
          isComposite[i] = candidate;
        }
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }

    ascii = unescape(encodeURIComponent(ascii));
    asciiBitLength = ascii[lengthProperty] * 8;
    ascii += '\x80';
    while ((ascii[lengthProperty] % 64) - 56) ascii += '\x00';
    for (i = 0; i < ascii[lengthProperty]; i++) {
      j = ascii.charCodeAt(i);
      if (j >> 8) return '';
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0;
    words[words[lengthProperty]] = asciiBitLength;

    for (j = 0; j < words[lengthProperty]; ) {
      var w = words.slice(j, (j += 16));
      var oldHash = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15],
          w2 = w[i - 2];
        var a = hash[0],
          e = hash[4];
        var temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        var temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (i = 0; i < 8; i++) {
        hash[i] = (hash[i] + oldHash[i]) | 0;
      }
    }

    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? 0 : '') + b.toString(16);
      }
    }
    return result;
  }

  function createDefaultData() {
    return {
      meta: {
        tutorName: 'Thầy/Cô Gia sư KHTN',
        centerTitle: 'Hệ Thống Theo Dõi Tiến Độ Học Tập KHTN',
        tutorPhone: '',
        showDemoCodesOnLanding: true,
        cloudSyncUrl: '',
        bankInfo: {
          bankCode: 'MB',
          bankName: 'MB Bank (Quân Đội)',
          accountNo: '',
          accountName: '',
          qrMode: 'auto',
          customQrDataUrl: ''
        },
        tutorProfile: JSON.parse(JSON.stringify(DEFAULT_TUTOR_PROFILE)),
        updatedAt: '2026-12-23T20:35:00+07:00'
      },
      students: [
        {
          id: 'stu_1',
          code: 'TOAN9-KHOI',
          name: 'Nguyễn Minh Khôi',
          grade: 'Lớp 9',
          subject: 'Toán',
          feePerSession: 250000,
          schedule: 'Thứ 3 & Thứ 6 (19:30 - 21:00)',
          parentName: 'Chị Lan (Phụ huynh Minh Khôi)',
          goal: 'Ôn thi tuyển sinh vào lớp 10 THPT công lập — Mục tiêu đạt 8.5+ môn Toán',
          startDate: '2026-09-15',
          curriculum: [
            { id: 'c1', title: 'Chương 1: Căn bậc hai & Biến đổi biểu thức chứa căn', progress: 95, status: 'mastered' },
            { id: 'c2', title: 'Chương 2: Hàm số bậc nhất y = ax + b & Đồ thị', progress: 88, status: 'mastered' },
            { id: 'c3', title: 'Chương 3: Hệ hai phương trình bậc nhất hai ẩn & Giải toán lập hệ', progress: 75, status: 'learning' },
            { id: 'c4', title: 'Hình học: Hệ thức lượng & Tiếp tuyến của đường tròn', progress: 65, status: 'reinforce' }
          ]
        },
        {
          id: 'stu_2',
          code: 'LY11-BAOANH',
          name: 'Trần Ngọc Bảo Anh',
          grade: 'Lớp 11',
          subject: 'Vật Lý',
          feePerSession: 300000,
          schedule: 'Thứ 4 & Chủ nhật (18:00 - 19:30)',
          parentName: 'Anh Tuấn (Phụ huynh Bảo Anh)',
          goal: 'Nắm chắc bản chất Dao động cơ - Sóng cơ & đạt 8.5+ thi Học kỳ I',
          startDate: '2026-10-01',
          curriculum: [
            { id: 'c5', title: 'Chuyên đề 1: Đại cương Dao động điều hòa & Vòng tròn lượng giác', progress: 92, status: 'mastered' },
            { id: 'c6', title: 'Chuyên đề 2: Con lắc lò xo, Con lắc đơn & Năng lượng dao động', progress: 85, status: 'mastered' },
            { id: 'c7', title: 'Chuyên đề 3: Sóng cơ học & Giao thoa sóng hai nguồn kết hợp', progress: 72, status: 'learning' },
            { id: 'c8', title: 'Chuyên đề 4: Sóng dừng trên dây & Bài toán thực nghiệm', progress: 55, status: 'reinforce' }
          ]
        },
        {
          id: 'stu_3',
          code: 'HOA10-NAM',
          name: 'Lê Hoàng Nam',
          grade: 'Lớp 10',
          subject: 'Hóa Học',
          feePerSession: 250000,
          schedule: 'Thứ 2 & Thứ 5 (19:00 - 20:30)',
          parentName: 'Chị Hương (Phụ huynh Hoàng Nam)',
          goal: 'Lấy lại gốc Hóa 10, thành thạo cân bằng Oxi hóa - Khử & bài toán bảo toàn',
          startDate: '2026-10-05',
          curriculum: [
            { id: 'c9', title: 'Chương 1: Cấu tạo nguyên tử & Cấu hình electron', progress: 85, status: 'mastered' },
            { id: 'c10', title: 'Chương 2: Bảng tuần hoàn & Xu hướng biến đổi tính chất', progress: 78, status: 'learning' },
            { id: 'c11', title: 'Chương 3: Liên kết hóa học (Ion, Cộng hóa trị)', progress: 70, status: 'learning' },
            { id: 'c12', title: 'Chương 4: Phản ứng Oxi hóa - Khử & Định luật bảo toàn electron', progress: 50, status: 'reinforce' }
          ]
        }
      ],
      sessions: [
        {
          id: 'ses_101', studentId: 'stu_1', date: '2026-10-06',
          topic: 'Hằng đẳng thức căn thức √(A²) = |A| và tìm ĐKXĐ',
          attendance: 'present', homeworkPct: 70, understanding: 7.0,
          focus: 7.5, carefulness: 6.0, thinking: 7.5,
          gaps: ['Biến đổi căn thức & quên điều kiện xác định (ĐKXĐ)', 'Nhầm dấu khi chuyển vế, phá ngoặc và nhân phân phối'],
          note: 'Khôi hiểu nhanh hướng làm nhưng khi phá trị tuyệt đối còn vội, quên đối chiếu ĐKXĐ.'
        },
        {
          id: 'ses_102', studentId: 'stu_1', date: '2026-10-13',
          topic: 'Trục căn thức ở mẫu & Rút gọn biểu thức tổng hợp',
          attendance: 'present', homeworkPct: 70, understanding: 7.2,
          focus: 7.5, carefulness: 6.5, thinking: 7.5,
          gaps: ['Nhầm dấu khi chuyển vế, phá ngoặc và nhân phân phối'],
          note: 'Làm BTVN được 7/10 bài. Vẫn còn 2 bài sai dấu trừ trước phân thức.'
        },
        {
          id: 'ses_103', studentId: 'stu_1', date: '2026-10-20',
          topic: 'Hệ thức lượng trong tam giác vuông & Tỉ số lượng giác',
          attendance: 'late', homeworkPct: 100, understanding: 7.5,
          focus: 8.0, carefulness: 7.0, thinking: 8.0,
          gaps: ['Trình bày lời giải tắt, thiếu lập luận chặt chẽ'],
          note: 'Đi muộn 10 phút do mưa, nhưng đã làm đủ 100% BTVN. Áp dụng hệ thức lượng khá nhạy.'
        },
        {
          id: 'ses_104', studentId: 'stu_1', date: '2026-10-27',
          topic: 'Ôn tập tổng hợp Chương 1 Đại số & Hình học',
          attendance: 'present', homeworkPct: 100, understanding: 7.8,
          focus: 8.0, carefulness: 7.0, thinking: 8.0,
          gaps: ['Biến đổi căn thức & quên điều kiện xác định (ĐKXĐ)'],
          note: 'Tốc độ biến đổi rút gọn cải thiện rõ, cần giữ thói quen kết luận kèm ĐKXĐ.'
        },
        {
          id: 'ses_105', studentId: 'stu_1', date: '2026-11-06',
          topic: 'Hàm số bậc nhất y = ax + b, tính đồng biến - nghịch biến',
          attendance: 'present', homeworkPct: 100, understanding: 8.0,
          focus: 8.5, carefulness: 7.5, thinking: 8.0,
          gaps: [],
          note: 'Nắm bài rất tốt, chủ động hỏi thêm dạng tìm tham số m để hàm số đồng biến.'
        },
        {
          id: 'ses_106', studentId: 'stu_1', date: '2026-11-13',
          topic: 'Đồ thị hàm số, hai đường thẳng song song và cắt nhau',
          attendance: 'present', homeworkPct: 100, understanding: 8.2,
          focus: 8.5, carefulness: 7.5, thinking: 8.2,
          gaps: ['Hàm số, đồ thị & bài toán tương giao chứa tham số m'],
          note: 'Vẽ đồ thị sạch đẹp, riêng câu tìm m cắt nhau trên trục tung còn quên điều kiện a ≠ a\'.'
        },
        {
          id: 'ses_107', studentId: 'stu_1', date: '2026-11-20',
          topic: 'Sự xác định đường tròn, liên hệ dây và khoảng cách đến tâm',
          attendance: 'present', homeworkPct: 70, understanding: 7.8,
          focus: 8.0, carefulness: 7.8, thinking: 8.0,
          gaps: ['Chứng minh hình học (Đường tròn / Tam giác đồng dạng)'],
          note: 'Phần kẻ thêm đường phụ từ tâm vuông góc với dây cung cần luyện thêm để nhìn hình nhanh hơn.'
        },
        {
          id: 'ses_108', studentId: 'stu_1', date: '2026-11-27',
          topic: 'Vị trí tương đối của đường thẳng và đường tròn - Tiếp tuyến',
          attendance: 'present', homeworkPct: 100, understanding: 8.3,
          focus: 8.8, carefulness: 8.0, thinking: 8.5,
          gaps: ['Chứng minh hình học (Đường tròn / Tam giác đồng dạng)'],
          note: 'Trình bày hình học đã bớt viết tắt, biết nêu rõ tính chất hai tiếp tuyến cắt nhau.'
        },
        {
          id: 'ses_109', studentId: 'stu_1', date: '2026-12-04',
          topic: 'Hệ hai phương trình bậc nhất hai ẩn - Phương pháp thế & cộng đại số',
          attendance: 'present', homeworkPct: 100, understanding: 8.8,
          focus: 9.0, carefulness: 8.5, thinking: 8.8,
          gaps: [],
          note: 'Giải hệ phương trình rất chắc tay, tự thử lại nghiệm vào đề bài nên không còn sai dấu.'
        },
        {
          id: 'ses_110', studentId: 'stu_1', date: '2026-12-08',
          topic: 'Giải bài toán bằng cách lập hệ phương trình (Chuyển động & Năng suất)',
          attendance: 'present', homeworkPct: 100, understanding: 8.5,
          focus: 9.0, carefulness: 8.2, thinking: 8.8,
          gaps: ['Giải bài toán thực tế bằng cách lập phương trình / hệ PT'],
          note: 'Lập bảng tóm tắt dạng chuyển động tốt, dạng toán vòi nước/năng suất cần đọc kỹ đơn vị thời gian.'
        },
        {
          id: 'ses_111', studentId: 'stu_1', date: '2026-12-15',
          topic: 'Tính chất hai tiếp tuyến cắt nhau & Chứng minh 4 điểm cùng thuộc đường tròn',
          attendance: 'present', homeworkPct: 100, understanding: 8.5,
          focus: 9.2, carefulness: 8.5, thinking: 8.8,
          gaps: ['Chứng minh hình học (Đường tròn / Tam giác đồng dạng)'],
          note: 'Làm trọn vẹn câu a, b hình học; câu c chứng minh đồng dạng nâng cao đã tự định hướng được 70%.'
        },
        {
          id: 'ses_112', studentId: 'stu_1', date: '2026-12-22',
          topic: 'Luyện đề tổng hợp Học kỳ I theo cấu trúc thi vào 10',
          attendance: 'present', homeworkPct: 100, understanding: 9.0,
          focus: 9.2, carefulness: 8.8, thinking: 9.0,
          gaps: ['Hàm số, đồ thị & bài toán tương giao chứa tham số m'],
          note: 'Phong độ ổn định, trình bày sạch sẽ, kiểm soát thời gian làm đề 90 phút rất tốt.'
        },
        {
          id: 'ses_201', studentId: 'stu_2', date: '2026-11-08',
          topic: 'Phương trình dao động điều hòa x = A.cos(ωt + φ) & Vận tốc, Gia tốc',
          attendance: 'present', homeworkPct: 100, understanding: 8.0,
          focus: 8.5, carefulness: 7.5, thinking: 8.0,
          gaps: ['Quên đổi đơn vị chuẩn SI (km/h → m/s, cm → m, g → kg)'],
          note: 'Nắm lý thuyết nhanh, nhưng khi tính cơ năng con lắc còn quên đổi biên độ cm sang mét.'
        },
        {
          id: 'ses_202', studentId: 'stu_2', date: '2026-11-18',
          topic: 'Bài toán thời gian & Quãng đường bằng Vòng tròn lượng giác',
          attendance: 'present', homeworkPct: 100, understanding: 8.2,
          focus: 8.8, carefulness: 7.8, thinking: 8.2,
          gaps: ['Dao động điều hòa & kỹ năng dùng vòng tròn lượng giác'],
          note: 'Chăm chỉ, ghi chép khoa học. Cần luyện thêm xác định chiều chuyển động âm/dương trên vòng tròn pha.'
        },
        {
          id: 'ses_203', studentId: 'stu_2', date: '2026-12-06',
          topic: 'Sóng cơ học, bước sóng λ và độ lệch pha giữa hai điểm',
          attendance: 'present', homeworkPct: 100, understanding: 8.6,
          focus: 9.0, carefulness: 8.5, thinking: 8.5,
          gaps: [],
          note: 'Đã khắc phục triệt để lỗi đổi đơn vị cm/m! Tư duy giải bài sóng cơ rất mạch lạc.'
        },
        {
          id: 'ses_204', studentId: 'stu_2', date: '2026-12-16',
          topic: 'Giao thoa sóng cơ & Sóng dừng trên sợi dây hai đầu cố định',
          attendance: 'present', homeworkPct: 100, understanding: 8.5,
          focus: 9.0, carefulness: 8.5, thinking: 8.6,
          gaps: ['Đọc hiểu câu hỏi thực tiễn & xử lý bảng số liệu / đồ thị'],
          note: 'Giải tốt các bài đếm cực đại - cực tiểu giao thoa. Luyện thêm dạng đọc đồ thị sóng hình sin.'
        },
        {
          id: 'ses_301', studentId: 'stu_3', date: '2026-11-09',
          topic: 'Bảng tuần hoàn & Quy luật biến đổi tính kim loại - phi kim',
          attendance: 'present', homeworkPct: 40, understanding: 6.5,
          focus: 6.8, carefulness: 6.0, thinking: 6.8,
          gaps: ['Nhầm hóa trị, công thức cấu tạo và danh pháp hợp chất'],
          note: 'Nam thông minh nhưng về nhà chưa dành đủ thời gian làm BTVN nên quên công thức oxit cao nhất.'
        },
        {
          id: 'ses_302', studentId: 'stu_3', date: '2026-11-23',
          topic: 'Liên kết Ion & Liên kết Cộng hóa trị',
          attendance: 'present', homeworkPct: 70, understanding: 7.0,
          focus: 7.2, carefulness: 6.5, thinking: 7.0,
          gaps: ['Nhầm hóa trị, công thức cấu tạo và danh pháp hợp chất'],
          note: 'Có tiến bộ làm BTVN (70%), viết công thức Lewis đã hiểu bản chất góp chung electron.'
        },
        {
          id: 'ses_303', studentId: 'stu_3', date: '2026-12-07',
          topic: 'Số oxi hóa & Cân bằng phản ứng Oxi hóa - Khử bằng thăng bằng electron',
          attendance: 'present', homeworkPct: 70, understanding: 7.2,
          focus: 7.8, carefulness: 7.0, thinking: 7.5,
          gaps: ['Cân bằng phương trình hóa học & phản ứng Oxi hóa - Khử'],
          note: 'Thái độ học tập trung hơn hẳn tháng 11. Xác định số oxi hóa của N, S, Mn cần rèn thêm cho quen.'
        },
        {
          id: 'ses_304', studentId: 'stu_3', date: '2026-12-17',
          topic: 'Áp dụng Định luật Bảo toàn electron giải toán Kim loại tác dụng Axit',
          attendance: 'present', homeworkPct: 100, understanding: 7.6,
          focus: 8.0, carefulness: 7.2, thinking: 7.8,
          gaps: ['Áp dụng định luật Bảo toàn khối lượng & Bảo toàn nguyên tố', 'Cân bằng phương trình hóa học & phản ứng Oxi hóa - Khử'],
          note: 'Lần đầu hoàn thành 100% BTVN! Bắt đầu thấy hứng thú khi giải nhanh bài toán bằng bảo toàn e.'
        }
      ],
      tests: [
        {
          id: 'tst_101', studentId: 'stu_1', date: '2026-10-18',
          type: 'Kiểm tra 15 phút', weight: 1,
          title: 'Rút gọn biểu thức chứa căn bậc hai',
          score: 6.8, maxScore: 10,
          errorTopics: ['Biến đổi căn thức & quên điều kiện xác định (ĐKXĐ)', 'Nhầm dấu khi chuyển vế, phá ngoặc và nhân phân phối'],
          comment: 'Hướng biến đổi đúng nhưng mất 1.25đ do thiếu ĐKXĐ và nhầm dấu ở dòng quy đồng.'
        },
        {
          id: 'tst_102', studentId: 'stu_1', date: '2026-10-29',
          type: 'Kiểm tra chuyên đề', weight: 1.5,
          title: 'Đề tổng hợp Chương 1 Đại số & Hệ thức lượng',
          score: 7.3, maxScore: 10,
          errorTopics: ['Trình bày lời giải tắt, thiếu lập luận chặt chẽ'],
          comment: 'Đã nhớ đặt ĐKXĐ, điểm số cải thiện lên 7.3. Cần viết rõ căn cứ góc vuông khi dùng hệ thức lượng.'
        },
        {
          id: 'tst_103', studentId: 'stu_1', date: '2026-11-16',
          type: 'Kiểm tra Giữa kỳ', weight: 2,
          title: 'Đề kiểm tra Giữa Học kỳ I trên trường',
          score: 7.8, maxScore: 10,
          errorTopics: ['Chứng minh hình học (Đường tròn / Tam giác đồng dạng)'],
          comment: 'Điểm Đại số đạt tối đa! Mất điểm ở ý cuối câu Hình học chứng minh đường thẳng cố định.'
        },
        {
          id: 'tst_104', studentId: 'stu_1', date: '2026-11-28',
          type: 'Kiểm tra chuyên đề', weight: 1.5,
          title: 'Hàm số bậc nhất & Tiếp tuyến đường tròn',
          score: 8.0, maxScore: 10,
          errorTopics: ['Hàm số, đồ thị & bài toán tương giao chứa tham số m'],
          comment: 'Chạm mốc 8.0! Kỹ năng tính toán rất chắc chắn, chỉ sót 1 trường hợp tham số m.'
        },
        {
          id: 'tst_105', studentId: 'stu_1', date: '2026-12-11',
          type: 'Kiểm tra 15 phút', weight: 1,
          title: 'Giải hệ phương trình & Bài toán thực tế',
          score: 8.5, maxScore: 10,
          errorTopics: ['Giải bài toán thực tế bằng cách lập phương trình / hệ PT'],
          comment: 'Trình bày mạch lạc, lập hệ chính xác, tiến bộ vượt bậc về tính cẩn thận.'
        },
        {
          id: 'tst_106', studentId: 'stu_1', date: '2026-12-22',
          type: 'Thi Học kỳ / Thi thử', weight: 2,
          title: 'Đề thi thử Học kỳ I chuẩn cấu trúc vào 10',
          score: 8.8, maxScore: 10,
          errorTopics: ['Chứng minh hình học (Đường tròn / Tam giác đồng dạng)'],
          comment: 'Đạt 8.8/10 — vượt mục tiêu học kỳ I! Chỉ còn câu hình phân loại điểm 9.5-10 cần rèn thêm.'
        },
        {
          id: 'tst_201', studentId: 'stu_2', date: '2026-11-22',
          type: 'Kiểm tra chuyên đề', weight: 1.5,
          title: 'Chuyên đề Dao động điều hòa & Năng lượng',
          score: 7.8, maxScore: 10,
          errorTopics: ['Quên đổi đơn vị chuẩn SI (km/h → m/s, cm → m, g → kg)', 'Dao động điều hòa & kỹ năng dùng vòng tròn lượng giác'],
          comment: 'Hiểu hiện tượng tốt, tiếc 2 câu trắc nghiệm tính cơ năng quên đổi cm ra m.'
        },
        {
          id: 'tst_202', studentId: 'stu_2', date: '2026-12-20',
          type: 'Thi Học kỳ / Thi thử', weight: 2,
          title: 'Đề tổng ôn Học kỳ I Vật Lý 11 (Dao động & Sóng)',
          score: 8.8, maxScore: 10,
          errorTopics: ['Đọc hiểu câu hỏi thực tiễn & xử lý bảng số liệu / đồ thị'],
          comment: 'Tăng +1.0 điểm so với tháng 11! Không còn mắc lỗi đơn vị, xử lý vòng tròn pha rất nhanh.'
        },
        {
          id: 'tst_301', studentId: 'stu_3', date: '2026-11-25',
          type: 'Kiểm tra chuyên đề', weight: 1.5,
          title: 'Bảng tuần hoàn & Liên kết hóa học',
          score: 6.3, maxScore: 10,
          errorTopics: ['Nhầm hóa trị, công thức cấu tạo và danh pháp hợp chất'],
          comment: 'Nắm được phần cấu hình electron nhưng còn nhầm hóa trị S và N trong hợp chất với oxi.'
        },
        {
          id: 'tst_302', studentId: 'stu_3', date: '2026-12-19',
          type: 'Kiểm tra chuyên đề', weight: 1.5,
          title: 'Phản ứng Oxi hóa - Khử & Bảo toàn electron',
          score: 7.5, maxScore: 10,
          errorTopics: ['Cân bằng phương trình hóa học & phản ứng Oxi hóa - Khử', 'Áp dụng định luật Bảo toàn khối lượng & Bảo toàn nguyên tố'],
          comment: 'Tiến bộ rõ rệt (+1.2 điểm)! Khi làm đủ BTVN, Nam cân bằng đúng 4/5 phương trình khó.'
        }
      ],
      monthlyReviews: {
        'stu_1_2026-12': {
          approved: true,
          highlights: 'Tháng 12 Minh Khôi bứt phá rất ấn tượng: hoàn thành 100% BTVN ở cả 4 buổi, điểm kiểm tra trung bình tăng lên 8.7/10 (đề thi thử Học kỳ I đạt 8.8/10). Đặc biệt lỗi nhầm dấu và quên ĐKXĐ từ tháng 10 đã được khắc phục gần như triệt để.',
          concerns: 'Ở câu c Hình học đường tròn (mức độ vận dụng cao lấy điểm 9-10) và bài toán tương giao chứa tham số m vẫn cần rèn thêm phản xạ nhìn hình và xét đủ điều kiện.',
          nextPlan: 'Tháng 01 sẽ bước sang Góc với đường tròn, Tứ giác nội tiếp và Phương trình bậc hai - Định lý Vi-ét để tạo đà vững chắc cho mục tiêu 8.5+ thi vào lớp 10.',
          gapStatuses: {
            'Chứng minh hình học (Đường tròn / Tam giác đồng dạng)': {
              status: 'improving',
              plan: 'Mỗi tuần luyện 2 bài hình tổng hợp có câu chứng minh tứ giác nội tiếp & tam giác đồng dạng'
            },
            'Giải bài toán thực tế bằng cách lập phương trình / hệ PT': {
              status: 'improving',
              plan: 'Rèn thêm nhóm bài toán năng suất / vòi nước chảy chung - chảy riêng'
            },
            'Hàm số, đồ thị & bài toán tương giao chứa tham số m': {
              status: 'high',
              plan: 'Hệ thống bảng điều kiện nghiệm và điều kiện giao điểm nằm ở góc phần tư'
            }
          },
          customGaps: [
            {
              topic: 'Biến đổi căn thức & quên điều kiện xác định (ĐKXĐ)',
              status: 'resolved',
              plan: 'Đã hình thành thói quen đặt ĐKXĐ đầu bài và kết luận đối chiếu chuẩn xác'
            }
          ],
          updatedAt: '2026-12-23T19:00:00+07:00'
        }
      },
      calendarMarks: {
        'stu_1_2026-12-01': { status: 'taught', note: 'Ôn tập hệ phương trình cơ bản' },
        'stu_1_2026-12-04': { status: 'taught', note: '' },
        'stu_1_2026-12-08': { status: 'taught', note: '' },
        'stu_1_2026-12-11': { status: 'off', note: 'Gia sư bận việc — dời sang học bù CN 13/12' },
        'stu_1_2026-12-13': { status: 'makeup', note: 'Học bù buổi Thứ 6 (11/12)' },
        'stu_1_2026-12-15': { status: 'taught', note: '' },
        'stu_1_2026-12-18': { status: 'taught', note: 'Luyện tập chuyên đề tiếp tuyến đường tròn' },
        'stu_1_2026-12-22': { status: 'taught', note: '' },
        'stu_2_2026-12-02': { status: 'taught', note: 'Ôn tập phương trình sóng cơ' },
        'stu_2_2026-12-06': { status: 'taught', note: '' },
        'stu_2_2026-12-09': { status: 'off', note: 'Học sinh bận thi trên trường — học bù T7 12/12' },
        'stu_2_2026-12-12': { status: 'makeup', note: 'Học bù buổi Thứ 4 (09/12)' },
        'stu_2_2026-12-16': { status: 'taught', note: '' },
        'stu_2_2026-12-20': { status: 'taught', note: 'Chữa đề thi thử Học kỳ I' }
      },
      tuitionPayments: {
        'stu_1_2026-10': { paid: true, note: 'Đã nhận chuyển khoản ngày 02/11' },
        'stu_1_2026-11': { paid: true, note: 'Đã nhận chuyển khoản ngày 01/12' },
        'stu_1_2026-12': { paid: false, note: '' }
      }
    };
  }

  function migrateStore(parsed) {
    const defaults = createDefaultData();
    parsed.meta = Object.assign({}, defaults.meta, parsed.meta || {});
    parsed.meta.bankInfo = Object.assign({}, defaults.meta.bankInfo, (parsed.meta && parsed.meta.bankInfo) || {});
    const defaultProf = JSON.parse(JSON.stringify(DEFAULT_TUTOR_PROFILE));
    const mergedProf = Object.assign({}, defaultProf, (parsed.meta && parsed.meta.tutorProfile) || {});
    ['stats', 'achievements', 'experiences', 'commitments'].forEach(function (arrKey) {
      if (!Array.isArray(mergedProf[arrKey]) || mergedProf[arrKey].length === 0) {
        mergedProf[arrKey] = defaultProf[arrKey];
      }
    });
    if (parsed.meta.tutorName && (!mergedProf.displayName || mergedProf.displayName === DEFAULT_TUTOR_PROFILE.displayName)) {
      mergedProf.displayName = parsed.meta.tutorName;
    }
    if (parsed.meta.tutorPhone && !mergedProf.phone) {
      mergedProf.phone = parsed.meta.tutorPhone;
    }
    parsed.meta.tutorProfile = mergedProf;
    parsed.sessions = parsed.sessions || [];
    parsed.tests = parsed.tests || [];
    parsed.monthlyReviews = parsed.monthlyReviews || {};

    (parsed.students || []).forEach(function (st) {
      if (st.feePerSession === undefined || st.feePerSession === null) {
        st.feePerSession = st.id === 'stu_2' ? 300000 : 250000;
      }
    });

    if (!parsed.calendarMarks) {
      const hasSampleStu1 = (parsed.students || []).some(function (s) { return s.id === 'stu_1'; });
      parsed.calendarMarks = hasSampleStu1 ? Object.assign({}, defaults.calendarMarks) : {};
    }
    if (!parsed.tuitionPayments) {
      parsed.tuitionPayments = Object.assign({}, defaults.tuitionPayments);
    }
    return parsed;
  }

  function normalizeTutorSlug(raw) {
    let s = String(raw || '').trim().toLowerCase();
    try {
      if (typeof s.normalize === 'function') {
        s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      }
    } catch (e) {}
    s = s.replace(/đ/g, 'd');
    s = s.replace(/\s+/g, '-');
    s = s.replace(/[^a-z0-9_-]/g, '');
    s = s.replace(/-{2,}/g, '-').replace(/_{2,}/g, '_');
    s = s.replace(/^[-_]+|[-_]+$/g, '');
    return s.slice(0, 40);
  }

  function getActiveTutorSlug() {
    try {
      return normalizeTutorSlug(localStorage.getItem(ACTIVE_SLUG_KEY) || '');
    } catch (e) {
      return '';
    }
  }

  function setActiveTutorSlug(slug) {
    const clean = normalizeTutorSlug(slug);
    try {
      if (clean) {
        localStorage.setItem(ACTIVE_SLUG_KEY, clean);
      } else {
        localStorage.removeItem(ACTIVE_SLUG_KEY);
      }
    } catch (e) {}
    return clean;
  }

  function storeKeyForSlug(optionalSlug) {
    const slug = optionalSlug !== undefined ? normalizeTutorSlug(optionalSlug) : getActiveTutorSlug();
    return slug ? 'edutrack_khtn_store_v2_' + slug : STORAGE_KEY;
  }

  function authKeyForSlug(optionalSlug) {
    const slug = optionalSlug !== undefined ? normalizeTutorSlug(optionalSlug) : getActiveTutorSlug();
    return slug ? 'edutrack_khtn_auth_v2_' + slug : AUTH_KEY;
  }

  function hasLegacyLocalStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return Boolean(parsed && Array.isArray(parsed.students));
    } catch (e) {
      return false;
    }
  }

  function readLegacyLocalStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.students)) return null;
      return migrateStore(parsed);
    } catch (e) {
      return null;
    }
  }

  function createBlankTutorStore(displayName, centerTitle, includeSampleStudents) {
    const base = createDefaultData();
    const cleanName = String(displayName || '').trim() || 'Gia sư Toán & KHTN';
    const cleanCenter = String(centerTitle || '').trim() || ('Lớp Gia sư ' + cleanName);
    base.meta = Object.assign({}, base.meta || {}, {
      centerTitle: cleanCenter,
      tutorName: cleanName,
      tutorPhone: '',
      showDemoCodesOnLanding: Boolean(includeSampleStudents),
      updatedAt: new Date().toISOString(),
      bankInfo: {
        bankCode: 'MB',
        bankName: 'MB Bank (Quân Đội)',
        accountNo: '',
        accountName: '',
        qrMode: 'auto',
        customQrDataUrl: ''
      }
    });
    base.meta.tutorProfile = Object.assign({}, JSON.parse(JSON.stringify(DEFAULT_TUTOR_PROFILE)), {
      displayName: cleanName,
      phone: '',
      zalo: '',
      facebookUrl: '',
      email: ''
    });
    if (!includeSampleStudents) {
      base.students = [];
      base.sessions = [];
      base.tests = [];
      base.monthlyReviews = {};
      base.calendarMarks = {};
      base.tuitionPayments = {};
      base.meta.showDemoCodesOnLanding = false;
    }
    return base;
  }

  function loadStore(optionalSlug) {
    if (global.__EDUTRACK_EMBEDDED_DATA__) {
      return migrateStore(JSON.parse(JSON.stringify(global.__EDUTRACK_EMBEDDED_DATA__)));
    }
    try {
      const key = storeKeyForSlug(optionalSlug);
      const raw = localStorage.getItem(key);
      if (!raw) {
        if (optionalSlug || getActiveTutorSlug()) {
          return createBlankTutorStore('Gia sư Toán & KHTN', 'Hệ Thống Theo Dõi Tiến Độ Học Tập', false);
        }
        const initial = createDefaultData();
        saveStore(initial, '');
        return initial;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.students)) {
        const fallback = createDefaultData();
        saveStore(fallback, optionalSlug);
        return fallback;
      }
      return migrateStore(parsed);
    } catch (e) {
      return createDefaultData();
    }
  }

  function saveStore(store, optionalSlug) {
    store.meta = store.meta || {};
    store.meta.updatedAt = new Date().toISOString();
    try {
      const key = storeKeyForSlug(optionalSlug);
      localStorage.setItem(key, JSON.stringify(store));
    } catch (e) {
      console.error('Không thể lưu dữ liệu vào trình duyệt:', e);
    }
    if (global.EduTrackData && typeof global.EduTrackData.onAfterSave === 'function') {
      try {
        global.EduTrackData.onAfterSave(store);
      } catch (e) {}
    }
  }

  function resetToSampleData() {
    const fresh = createDefaultData();
    saveStore(fresh);
    return fresh;
  }

  const AUTH_RESET_NONCE_KEY = 'edutrack_khtn_reset_nonce_v1';
  const CURRENT_RESET_NONCE = 'reset_20261228_1';

  function getAuthConfig(optionalSlug) {
    const slug = optionalSlug !== undefined ? normalizeTutorSlug(optionalSlug) : getActiveTutorSlug();
    const key = authKeyForSlug(slug);
    try {
      if (!slug) {
        const appliedNonce = localStorage.getItem(AUTH_RESET_NONCE_KEY);
        if (appliedNonce !== CURRENT_RESET_NONCE) {
          localStorage.removeItem(AUTH_KEY);
          localStorage.setItem(AUTH_RESET_NONCE_KEY, CURRENT_RESET_NONCE);
        }
      }
      const raw = localStorage.getItem(key);
      if (!raw) {
        const initAuth = {
          passwordHash: sha256('123456'),
          isDefault: true,
          hint: slug ? '' : 'Mật khẩu mặc định ban đầu là 123456 (vui lòng đổi mật khẩu riêng trong mục Bảo mật)',
          updatedAt: new Date().toISOString()
        };
        if (!slug) localStorage.setItem(key, JSON.stringify(initAuth));
        return initAuth;
      }
      return JSON.parse(raw);
    } catch (e) {
      return {
        passwordHash: sha256('123456'),
        isDefault: true,
        hint: ''
      };
    }
  }

  function saveAuthConfig(cfg, optionalSlug) {
    const key = authKeyForSlug(optionalSlug);
    try {
      localStorage.setItem(key, JSON.stringify(cfg));
    } catch (e) {}
  }

  function verifyTutorPassword(plainPassword, optionalSlug) {
    const cfg = getAuthConfig(optionalSlug);
    return sha256(String(plainPassword || '')) === cfg.passwordHash;
  }

  function updateTutorPassword(currentPassword, newPassword, newHint, optionalSlug) {
    if (!verifyTutorPassword(currentPassword, optionalSlug)) {
      return { ok: false, error: 'Mật khẩu hiện tại không chính xác.' };
    }
    const cleanNew = String(newPassword || '').trim();
    if (cleanNew.length < 4) {
      return { ok: false, error: 'Mật khẩu mới cần có ít nhất 4 ký tự.' };
    }
    const nextAuth = {
      passwordHash: sha256(cleanNew),
      isDefault: false,
      hint: String(newHint || '').trim(),
      updatedAt: new Date().toISOString()
    };
    saveAuthConfig(nextAuth, optionalSlug);
    return { ok: true, auth: nextAuth };
  }

  function setCustomPasswordDirectly(newPassword, newHint) {
    const cfg = getAuthConfig();
    if (!cfg.isDefault) {
      return { ok: false, error: 'Mật khẩu riêng đã được thiết lập, vui lòng nhập mật khẩu hiện tại để đổi.' };
    }
    return updateTutorPassword('123456', newPassword, newHint);
  }

  // ==================== MÃ HÓA & ĐỒNG BỘ ĐÁM MÂY GITHUB ====================
  function detectGitHubRepo() {
    try {
      const savedRaw = localStorage.getItem(GH_CFG_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        if (parsed && parsed.owner && parsed.repo) {
          return {
            owner: String(parsed.owner),
            repo: String(parsed.repo),
            branch: String(parsed.branch || DEFAULT_GH_REPO.branch),
            autoSync: parsed.autoSync !== false,
            lastSyncedAt: parsed.lastSyncedAt || ''
          };
        }
      }
    } catch (e) {}

    let owner = DEFAULT_GH_REPO.owner;
    let repo = DEFAULT_GH_REPO.repo;
    try {
      const host = String(global.location.hostname || '').toLowerCase();
      if (host.endsWith('.github.io')) {
        owner = host.split('.')[0];
        const parts = String(global.location.pathname || '').split('/').filter(Boolean);
        if (parts.length > 0 && parts[0].indexOf('.') === -1) {
          repo = parts[0];
        }
      }
    } catch (e) {}

    return {
      owner: owner,
      repo: repo,
      branch: DEFAULT_GH_REPO.branch,
      autoSync: true,
      lastSyncedAt: ''
    };
  }

  function getCloudConfig() {
    return detectGitHubRepo();
  }

  function getCloudToken() {
    try {
      return String(localStorage.getItem(GH_PAT_KEY) || '').trim();
    } catch (e) {
      return '';
    }
  }

  function setCloudToken(pat, autoSync) {
    const clean = String(pat || '').trim();
    try {
      if (clean) {
        localStorage.setItem(GH_PAT_KEY, clean);
      } else {
        localStorage.removeItem(GH_PAT_KEY);
      }
      const cfg = detectGitHubRepo();
      cfg.autoSync = autoSync !== false;
      localStorage.setItem(GH_CFG_KEY, JSON.stringify(cfg));
    } catch (e) {}
  }

  function saveCloudAutoSync(autoSync, lastSyncedAt) {
    try {
      const cfg = detectGitHubRepo();
      if (autoSync !== undefined) cfg.autoSync = Boolean(autoSync);
      if (lastSyncedAt) cfg.lastSyncedAt = lastSyncedAt;
      localStorage.setItem(GH_CFG_KEY, JSON.stringify(cfg));
    } catch (e) {}
  }

  function utf8ToBytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(String(str));
    }
    const utf8 = unescape(encodeURIComponent(String(str)));
    const arr = new Uint8Array(utf8.length);
    for (let i = 0; i < utf8.length; i++) arr[i] = utf8.charCodeAt(i);
    return arr;
  }

  function bytesToUtf8(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder('utf-8').decode(bytes);
    }
    let s = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return decodeURIComponent(escape(s));
  }

  function bytesToBase64(bytes) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function base64ToBytes(b64) {
    const clean = String(b64 || '').replace(/\s+/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  function hexToBytes(hex) {
    const len = hex.length >> 1;
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      out[i] = parseInt(hex.substr(i * 2, 2), 16);
    }
    return out;
  }

  function randomHex16() {
    const bytes = new Uint8Array(16);
    if (global.crypto && typeof global.crypto.getRandomValues === 'function') {
      global.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    let hex = '';
    for (let i = 0; i < 16; i++) {
      hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex;
  }

  function constantTimeEq(a, b) {
    const sa = String(a || '');
    const sb = String(b || '');
    if (sa.length !== sb.length) return false;
    let diff = 0;
    for (let i = 0; i < sa.length; i++) {
      diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
    }
    return diff === 0;
  }

  function studentFileId(code) {
    const norm = String(code || '').trim().toUpperCase();
    return sha256('edutrack_stu_id_v1:' + norm).slice(0, 24);
  }

  function encryptJSON(obj, secretStr) {
    const saltHex = randomHex16();
    const keyHash = sha256('edutrack_enc_key_v1:' + String(secretStr || ''));
    const plainBytes = utf8ToBytes(JSON.stringify(obj));
    const cipherBytes = new Uint8Array(plainBytes.length);

    let blockIdx = 0;
    let offset = 0;
    while (offset < plainBytes.length) {
      const ks = hexToBytes(sha256(keyHash + ':' + saltHex + ':' + blockIdx));
      const take = Math.min(32, plainBytes.length - offset);
      for (let j = 0; j < take; j++) {
        cipherBytes[offset + j] = plainBytes[offset + j] ^ ks[j];
      }
      offset += take;
      blockIdx += 1;
    }

    const ct = bytesToBase64(cipherBytes);
    const mac = sha256('edutrack_enc_mac_v1:' + keyHash + ':' + saltHex + ':' + ct);
    return { v: 1, salt: saltHex, mac: mac, ct: ct };
  }

  function decryptJSON(env, secretStr) {
    if (!env || env.v !== 1 || !env.salt || !env.mac || typeof env.ct !== 'string') {
      return null;
    }
    try {
      const keyHash = sha256('edutrack_enc_key_v1:' + String(secretStr || ''));
      const expectedMac = sha256('edutrack_enc_mac_v1:' + keyHash + ':' + env.salt + ':' + env.ct);
      if (!constantTimeEq(expectedMac, env.mac)) {
        return null;
      }
      const cipherBytes = base64ToBytes(env.ct);
      const plainBytes = new Uint8Array(cipherBytes.length);
      let blockIdx = 0;
      let offset = 0;
      while (offset < cipherBytes.length) {
        const ks = hexToBytes(sha256(keyHash + ':' + env.salt + ':' + blockIdx));
        const take = Math.min(32, cipherBytes.length - offset);
        for (let j = 0; j < take; j++) {
          plainBytes[offset + j] = cipherBytes[offset + j] ^ ks[j];
        }
        offset += take;
        blockIdx += 1;
      }
      return JSON.parse(bytesToUtf8(plainBytes));
    } catch (e) {
      return null;
    }
  }

  function filterMapByStudentPrefix(mapObj, studentId) {
    const out = {};
    const prefix = studentId + '_';
    Object.keys(mapObj || {}).forEach(function (k) {
      if (k.indexOf(prefix) === 0) out[k] = mapObj[k];
    });
    return out;
  }

  function buildPublicMetaPayload(store) {
    const meta = store.meta || {};
    const showDemo = Boolean(meta.showDemoCodesOnLanding);
    return {
      centerTitle: meta.centerTitle || 'Hệ Thống Theo Dõi Tiến Độ Học Tập',
      tutorName: meta.tutorName || '',
      tutorPhone: meta.tutorPhone || '',
      showDemoCodesOnLanding: showDemo,
      demoChips: showDemo
        ? (store.students || []).slice(0, 6).map(function (s) {
            return { code: s.code, name: s.name, subject: s.subject };
          })
        : [],
      tutorProfile: meta.tutorProfile || DEFAULT_TUTOR_PROFILE,
      updatedAt: meta.updatedAt || new Date().toISOString()
    };
  }

  function buildStudentSlicePayload(store, student) {
    const meta = store.meta || {};
    return {
      meta: {
        centerTitle: meta.centerTitle || 'Hệ Thống Theo Dõi Tiến Độ Học Tập',
        tutorName: meta.tutorName || '',
        tutorPhone: meta.tutorPhone || '',
        bankInfo: meta.bankInfo || {},
        tutorProfile: meta.tutorProfile || DEFAULT_TUTOR_PROFILE,
        updatedAt: meta.updatedAt || new Date().toISOString()
      },
      student: student,
      sessions: (store.sessions || []).filter(function (s) { return s.studentId === student.id; }),
      tests: (store.tests || []).filter(function (t) { return t.studentId === student.id; }),
      monthlyReviews: filterMapByStudentPrefix(store.monthlyReviews, student.id),
      calendarMarks: filterMapByStudentPrefix(store.calendarMarks, student.id),
      tuitionPayments: filterMapByStudentPrefix(store.tuitionPayments, student.id)
    };
  }

  async function fetchCloudJsonFile(relPath) {
    const cfg = detectGitHubRepo();
    const pat = getCloudToken();
    const apiUrl =
      'https://api.github.com/repos/' +
      encodeURIComponent(cfg.owner) +
      '/' +
      encodeURIComponent(cfg.repo) +
      '/contents/' +
      relPath +
      '?ref=' +
      encodeURIComponent(cfg.branch) +
      '&_=' +
      Date.now();

    const headers = { Accept: 'application/vnd.github+json' };
    if (pat) headers.Authorization = 'Bearer ' + pat;

    try {
      const res = await fetch(apiUrl, { cache: 'no-store', headers: headers });
      if (res.status === 404) return null;
      if (res.ok) {
        const data = await res.json();
        if (data && data.content) {
          const text = bytesToUtf8(base64ToBytes(data.content));
          return JSON.parse(text);
        }
      }
    } catch (e) {}

    // Fallback sang đường dẫn tĩnh GitHub Pages CDN khi API bị giới hạn tốc độ
    if (global.location.protocol === 'http:' || global.location.protocol === 'https:') {
      try {
        const res2 = await fetch('./' + relPath + '?_=' + Date.now(), { cache: 'no-store' });
        if (res2.ok) {
          return await res2.json();
        }
      } catch (e2) {}
    }
    return null;
  }

  async function fetchStudentFromCloudByCode(rawCode) {
    const normCode = String(rawCode || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!normCode) return null;
    const fid = studentFileId(normCode);
    const env = await fetchCloudJsonFile('cloud-data/stu_' + fid + '.json');
    if (!env) return null;
    return decryptJSON(env, normCode);
  }

  async function fetchAndUnlockTutorVault(plainPassword) {
    const candHash = sha256(String(plainPassword || ''));
    const env = await fetchCloudJsonFile('cloud-data/tutor_vault.json');
    if (!env) return { ok: false, missing: true };
    const decoded = decryptJSON(env, candHash);
    if (!decoded || !decoded.store || !Array.isArray(decoded.store.students)) {
      return { ok: false };
    }
    const cleanStore = migrateStore(decoded.store);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanStore));
      localStorage.setItem(
        AUTH_KEY,
        JSON.stringify({
          passwordHash: candHash,
          isDefault: candHash === sha256('123456'),
          hint: (decoded.auth && decoded.auth.hint) || '',
          updatedAt: new Date().toISOString()
        })
      );
      localStorage.setItem(AUTH_RESET_NONCE_KEY, CURRENT_RESET_NONCE);
    } catch (e) {}
    return { ok: true, store: cleanStore };
  }

  async function refreshTutorVaultIfUnlocked(currentStore) {
    const cfg = getAuthConfig();
    if (!cfg || !cfg.passwordHash) return null;
    const env = await fetchCloudJsonFile('cloud-data/tutor_vault.json');
    if (!env) return null;
    const decoded = decryptJSON(env, cfg.passwordHash);
    if (!decoded || !decoded.store || !Array.isArray(decoded.store.students)) return null;
    const cloudStore = migrateStore(decoded.store);
    const cloudTs = String((cloudStore.meta && cloudStore.meta.updatedAt) || '');
    const localTs = String((currentStore && currentStore.meta && currentStore.meta.updatedAt) || '');
    if (cloudTs && (!localTs || cloudTs > localTs)) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cloudStore));
      } catch (e) {}
      return cloudStore;
    }
    return null;
  }

  async function pushStoreToGitHub(store) {
    const pat = getCloudToken();
    if (!pat) {
      return { ok: false, needToken: true, error: 'Chưa cấu hình GitHub Token trên trình duyệt này.' };
    }
    const cfg = detectGitHubRepo();
    const baseApi = 'https://api.github.com/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo);
    const headers = {
      Authorization: 'Bearer ' + pat,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json'
    };

    try {
      const authCfg = getAuthConfig();
      const filesMap = {};
      filesMap['cloud-data/public_meta.json'] = JSON.stringify(buildPublicMetaPayload(store), null, 2);
      filesMap['cloud-data/tutor_vault.json'] = JSON.stringify(
        encryptJSON({ store: store, auth: { hint: authCfg.hint || '' } }, authCfg.passwordHash)
      );

      (store.students || []).forEach(function (st) {
        const cleanCode = String(st.code || '').trim().toUpperCase();
        if (!cleanCode) return;
        const fid = studentFileId(cleanCode);
        filesMap['cloud-data/stu_' + fid + '.json'] = JSON.stringify(
          encryptJSON(buildStudentSlicePayload(store, st), cleanCode)
        );
      });

      // Liệt kê file cloud-data hiện có để dọn các học sinh đã xóa
      let existingPaths = [];
      try {
        const listRes = await fetch(baseApi + '/contents/cloud-data?ref=' + encodeURIComponent(cfg.branch) + '&_=' + Date.now(), {
          headers: headers,
          cache: 'no-store'
        });
        if (listRes.ok) {
          const listArr = await listRes.json();
          if (Array.isArray(listArr)) {
            existingPaths = listArr
              .filter(function (it) { return it && it.type === 'file' && it.path && it.path.indexOf('cloud-data/stu_') === 0; })
              .map(function (it) { return it.path; });
          }
        }
      } catch (e) {}

      // Lấy HEAD commit & base tree
      const refRes = await fetch(baseApi + '/git/ref/heads/' + encodeURIComponent(cfg.branch) + '?_=' + Date.now(), {
        headers: headers,
        cache: 'no-store'
      });
      if (!refRes.ok) {
        const errTxt = refRes.status === 401 ? 'GitHub Token không hợp lệ hoặc đã hết hạn.' : 'Lỗi kết nối GitHub (' + refRes.status + ').';
        return { ok: false, error: errTxt };
      }
      const refJson = await refRes.json();
      const headSha = refJson.object.sha;

      const commitRes = await fetch(baseApi + '/git/commits/' + headSha, { headers: headers, cache: 'no-store' });
      const commitJson = await commitRes.json();
      const baseTreeSha = commitJson.tree.sha;

      // Dựng tree mới (thêm/cập nhật file + xóa các stu_*.json không còn tồn tại)
      const treeEntries = [];
      Object.keys(filesMap).forEach(function (path) {
        treeEntries.push({
          path: path,
          mode: '100644',
          type: 'blob',
          content: filesMap[path]
        });
      });
      existingPaths.forEach(function (oldPath) {
        if (!Object.prototype.hasOwnProperty.call(filesMap, oldPath)) {
          treeEntries.push({
            path: oldPath,
            mode: '100644',
            type: 'blob',
            sha: null
          });
        }
      });

      const treeRes = await fetch(baseApi + '/git/trees', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries })
      });
      if (!treeRes.ok) {
        return { ok: false, error: 'Không thể tạo cây dữ liệu GitHub (' + treeRes.status + ').' };
      }
      const treeJson = await treeRes.json();

      const newCommitRes = await fetch(baseApi + '/git/commits', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({
          message: 'chore: sync encrypted student data ' + new Date().toISOString(),
          tree: treeJson.sha,
          parents: [headSha]
        })
      });
      if (!newCommitRes.ok) {
        return { ok: false, error: 'Không thể lưu commit dữ liệu (' + newCommitRes.status + ').' };
      }
      const newCommitJson = await newCommitRes.json();

      const patchRes = await fetch(baseApi + '/git/refs/heads/' + encodeURIComponent(cfg.branch), {
        method: 'PATCH',
        headers: headers,
        body: JSON.stringify({ sha: newCommitJson.sha, force: false })
      });
      if (!patchRes.ok) {
        return { ok: false, error: 'Không thể cập nhật nhánh chính (' + patchRes.status + ').' };
      }

      const syncedIso = new Date().toISOString();
      saveCloudAutoSync(undefined, syncedIso);
      return { ok: true, commitSha: newCommitJson.sha, syncedAt: syncedIso };
    } catch (err) {
      return { ok: false, error: 'Mất kết nối mạng hoặc lỗi đồng bộ GitHub.' };
    }
  }

  // ==================== SUPABASE ĐA NGƯỜI DÙNG (MULTI-TENANT RPC) ====================
  function isSupabaseConfigured() {
    return Boolean(SUPABASE_CONFIG && SUPABASE_CONFIG.url && SUPABASE_CONFIG.anonKey);
  }

  async function callSupabaseRpc(fnName, payload) {
    if (!isSupabaseConfigured()) {
      return { ok: false, error: 'Chưa cấu hình máy chủ đám mây Supabase.' };
    }
    const url = SUPABASE_CONFIG.url.replace(/\/+$/, '') + '/rest/v1/rpc/' + fnName;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_CONFIG.anonKey,
          Authorization: 'Bearer ' + SUPABASE_CONFIG.anonKey
        },
        body: JSON.stringify(payload || {})
      });
      if (!res.ok) {
        let errDetail = '';
        try {
          const errJson = await res.json();
          errDetail = errJson.message || errJson.hint || '';
        } catch (e2) {}
        return { ok: false, error: errDetail || ('Lỗi kết nối máy chủ (' + res.status + ').') };
      }
      return await res.json();
    } catch (err) {
      return { ok: false, error: 'Không thể kết nối máy chủ đám mây. Vui lòng kiểm tra Internet.' };
    }
  }

  function buildCloudSlicesArray(store) {
    const meta = (store && store.meta) || {};
    const displayName = (meta.tutorProfile && meta.tutorProfile.displayName) || meta.tutorName || 'Gia sư Toán & KHTN';
    const centerTitle = meta.centerTitle || 'Hệ Thống Theo Dõi Tiến Độ Học Tập';
    const out = [];
    (store.students || []).forEach(function (st) {
      const cleanCode = String(st.code || '').trim().toUpperCase().replace(/\s+/g, '');
      if (!cleanCode) return;
      out.push({
        code_id: studentFileId(cleanCode),
        tutor_display_name: displayName,
        center_title: centerTitle,
        slice_envelope: encryptJSON(buildStudentSlicePayload(store, st), cleanCode)
      });
    });
    return out;
  }

  async function registerTutorAccount(opts) {
    const cleanSlug = normalizeTutorSlug(opts && opts.slug);
    if (!/^[a-z0-9][a-z0-9_-]{1,38}[a-z0-9]$/.test(cleanSlug)) {
      return {
        ok: false,
        error: 'Mã lớp / Tên đăng nhập cần từ 3–40 ký tự chữ thường không dấu, số, gạch ngang (-) hoặc gạch dưới (_).'
      };
    }
    const cleanPwd = String((opts && opts.password) || '').trim();
    if (cleanPwd.length < 4) {
      return { ok: false, error: 'Mật khẩu cần có ít nhất 4 ký tự.' };
    }
    const displayName = String((opts && opts.displayName) || '').trim() || cleanSlug;
    const centerTitle = String((opts && opts.centerTitle) || '').trim() || ('Lớp Gia sư ' + displayName);
    const hint = String((opts && opts.hint) || '').trim();
    const includeSample = Boolean(opts && opts.includeSample);

    const initialStore = createBlankTutorStore(displayName, centerTitle, includeSample);
    const pwdHash = sha256(cleanPwd);
    const vaultEnv = encryptJSON({ store: initialStore, auth: { hint: hint } }, pwdHash);
    const pubMeta = buildPublicMetaPayload(initialStore);
    const slices = buildCloudSlicesArray(initialStore);

    const res = await callSupabaseRpc('et_register_tutor', {
      p_slug: cleanSlug,
      p_display_name: displayName,
      p_pwd_hash: pwdHash,
      p_pwd_hint: hint,
      p_public_meta: pubMeta,
      p_vault_envelope: vaultEnv,
      p_slices: slices
    });

    if (!res || !res.ok) {
      return { ok: false, error: (res && res.error) || 'Không thể đăng ký tài khoản. Vui lòng thử lại.' };
    }

    setActiveTutorSlug(cleanSlug);
    try {
      localStorage.setItem(storeKeyForSlug(cleanSlug), JSON.stringify(initialStore));
    } catch (e) {}
    saveAuthConfig(
      {
        passwordHash: pwdHash,
        isDefault: false,
        hint: hint,
        updatedAt: new Date().toISOString()
      },
      cleanSlug
    );
    saveCloudAutoSync(true, res.synced_at || new Date().toISOString());
    return { ok: true, slug: cleanSlug, store: initialStore, syncedAt: res.synced_at || new Date().toISOString() };
  }

  async function loginTutorAccount(rawSlug, plainPassword) {
    const cleanSlug = normalizeTutorSlug(rawSlug);
    if (!cleanSlug) {
      return { ok: false, error: 'Vui lòng nhập Tên đăng nhập / Mã lớp Gia sư.' };
    }
    const cleanPwd = String(plainPassword || '');
    const pwdHash = sha256(cleanPwd);

    const res = await callSupabaseRpc('et_login_tutor', {
      p_slug: cleanSlug,
      p_pwd_hash: pwdHash
    });

    if (!res || !res.ok) {
      return {
        ok: false,
        code: (res && res.code) || '',
        hint: (res && res.hint) || '',
        error: (res && res.error) || 'Đăng nhập thất bại.'
      };
    }

    const decoded = decryptJSON(res.vault_envelope, pwdHash);
    if (!decoded || !decoded.store || !Array.isArray(decoded.store.students)) {
      return { ok: false, error: 'Không thể giải mã dữ liệu tài khoản. Vui lòng kiểm tra lại mật khẩu.' };
    }

    const cleanStore = migrateStore(decoded.store);
    setActiveTutorSlug(cleanSlug);
    try {
      localStorage.setItem(storeKeyForSlug(cleanSlug), JSON.stringify(cleanStore));
    } catch (e) {}
    saveAuthConfig(
      {
        passwordHash: pwdHash,
        isDefault: pwdHash === sha256('123456'),
        hint: res.pwd_hint || (decoded.auth && decoded.auth.hint) || '',
        updatedAt: res.updated_at || new Date().toISOString()
      },
      cleanSlug
    );
    saveCloudAutoSync(undefined, res.updated_at || new Date().toISOString());
    return { ok: true, slug: cleanSlug, store: cleanStore, hint: res.pwd_hint || '' };
  }

  async function pushStoreToCloud(store) {
    const activeSlug = getActiveTutorSlug();
    if (isSupabaseConfigured() && activeSlug) {
      const authCfg = getAuthConfig(activeSlug);
      if (!authCfg || !authCfg.passwordHash) {
        return { ok: false, error: 'Phiên đăng nhập chưa hợp lệ. Vui lòng đăng nhập lại.' };
      }
      const meta = (store && store.meta) || {};
      const displayName = (meta.tutorProfile && meta.tutorProfile.displayName) || meta.tutorName || activeSlug;
      const pubMeta = buildPublicMetaPayload(store);
      const vaultEnv = encryptJSON({ store: store, auth: { hint: authCfg.hint || '' } }, authCfg.passwordHash);
      const slices = buildCloudSlicesArray(store);

      const res = await callSupabaseRpc('et_sync_tutor_data', {
        p_slug: activeSlug,
        p_pwd_hash: authCfg.passwordHash,
        p_display_name: displayName,
        p_pwd_hint: authCfg.hint || '',
        p_public_meta: pubMeta,
        p_vault_envelope: vaultEnv,
        p_slices: slices
      });
      if (!res || !res.ok) {
        return { ok: false, error: (res && res.error) || 'Lỗi đồng bộ dữ liệu lên đám mây.' };
      }
      const syncedIso = res.synced_at || new Date().toISOString();
      saveCloudAutoSync(undefined, syncedIso);
      return { ok: true, syncedAt: syncedIso, slug: activeSlug };
    }
    return pushStoreToGitHub(store);
  }

  async function changeTutorPasswordCloud(currentPassword, newPassword, newHint, currentStore) {
    const activeSlug = getActiveTutorSlug();
    if (!isSupabaseConfigured() || !activeSlug) {
      return updateTutorPassword(currentPassword, newPassword, newHint, activeSlug);
    }
    const cleanNew = String(newPassword || '').trim();
    if (cleanNew.length < 4) {
      return { ok: false, error: 'Mật khẩu mới cần có ít nhất 4 ký tự.' };
    }
    const oldHash = sha256(String(currentPassword || ''));
    const newHash = sha256(cleanNew);
    const cleanHint = String(newHint || '').trim();
    const newVaultEnv = encryptJSON({ store: currentStore, auth: { hint: cleanHint } }, newHash);

    const res = await callSupabaseRpc('et_change_tutor_password', {
      p_slug: activeSlug,
      p_old_pwd_hash: oldHash,
      p_new_pwd_hash: newHash,
      p_new_hint: cleanHint,
      p_new_vault_envelope: newVaultEnv
    });
    if (!res || !res.ok) {
      return { ok: false, error: (res && res.error) || 'Không thể đổi mật khẩu trên đám mây.' };
    }
    saveAuthConfig(
      {
        passwordHash: newHash,
        isDefault: false,
        hint: cleanHint,
        updatedAt: res.updated_at || new Date().toISOString()
      },
      activeSlug
    );
    return { ok: true };
  }

  async function fetchPublicClassroom(rawSlug) {
    const cleanSlug = normalizeTutorSlug(rawSlug);
    if (!cleanSlug || !isSupabaseConfigured()) return null;
    const res = await callSupabaseRpc('et_get_public_classroom', { p_slug: cleanSlug });
    if (!res || !res.ok) return null;
    return res;
  }

  async function lookupStudentMultiTenant(rawCode, optionalTutorSlug) {
    const normCode = String(rawCode || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!normCode) return { ok: true, matches: [] };
    const fid = studentFileId(normCode);
    const cleanSlug = optionalTutorSlug ? normalizeTutorSlug(optionalTutorSlug) : '';

    if (isSupabaseConfigured()) {
      const res = await callSupabaseRpc('et_lookup_student', {
        p_code_id: fid,
        p_tutor_slug: cleanSlug || null
      });
      if (res && res.ok && Array.isArray(res.matches) && res.matches.length > 0) {
        const decrypted = [];
        res.matches.forEach(function (m) {
          const slice = decryptJSON(m.slice_envelope, normCode);
          if (slice && slice.student) {
            decrypted.push({
              tutorSlug: m.tutor_slug,
              tutorDisplayName: m.tutor_display_name || (m.public_meta && m.public_meta.tutorName) || m.tutor_slug,
              centerTitle: m.center_title || (m.public_meta && m.public_meta.centerTitle) || 'Lớp Gia sư',
              publicMeta: m.public_meta || null,
              slice: slice
            });
          }
        });
        if (decrypted.length > 0) {
          return { ok: true, matches: decrypted };
        }
      }
    }

    // Fallback đọc kho GitHub cloud-data cũ nếu phụ huynh mở link cũ hoặc chưa chuyển dữ liệu
    if (!cleanSlug || cleanSlug === 'ngoc132') {
      const legacySlice = await fetchStudentFromCloudByCode(normCode);
      if (legacySlice && legacySlice.student) {
        return {
          ok: true,
          matches: [
            {
              tutorSlug: 'ngoc132',
              tutorDisplayName: (legacySlice.meta && legacySlice.meta.tutorName) || 'Gia sư Toán & KHTN',
              centerTitle: (legacySlice.meta && legacySlice.meta.centerTitle) || 'Hệ Thống Theo Dõi Tiến Độ Học Tập',
              publicMeta: legacySlice.meta || null,
              slice: legacySlice
            }
          ]
        };
      }
    }

    return { ok: true, matches: [] };
  }

  async function refreshActiveTutorFromCloud(currentStore) {
    const activeSlug = getActiveTutorSlug();
    if (!activeSlug || !isSupabaseConfigured()) return null;
    const authCfg = getAuthConfig(activeSlug);
    if (!authCfg || !authCfg.passwordHash) return null;

    const res = await callSupabaseRpc('et_login_tutor', {
      p_slug: activeSlug,
      p_pwd_hash: authCfg.passwordHash
    });
    if (!res || !res.ok || !res.vault_envelope) return null;
    const decoded = decryptJSON(res.vault_envelope, authCfg.passwordHash);
    if (!decoded || !decoded.store || !Array.isArray(decoded.store.students)) return null;
    const cloudStore = migrateStore(decoded.store);
    const cloudTs = String((cloudStore.meta && cloudStore.meta.updatedAt) || '');
    const localTs = String((currentStore && currentStore.meta && currentStore.meta.updatedAt) || '');
    if (cloudTs && (!localTs || cloudTs > localTs)) {
      try {
        localStorage.setItem(storeKeyForSlug(activeSlug), JSON.stringify(cloudStore));
      } catch (e) {}
      return cloudStore;
    }
    return null;
  }

  global.EduTrackData = {
    STORAGE_KEY,
    SUPABASE_CONFIG,
    STEM_GAP_PRESETS,
    VIETQR_BANKS,
    DEFAULT_GH_REPO,
    DEFAULT_TUTOR_PROFILE,
    sha256,
    normalizeTutorSlug,
    getActiveTutorSlug,
    setActiveTutorSlug,
    hasLegacyLocalStore,
    readLegacyLocalStore,
    createBlankTutorStore,
    createDefaultData,
    loadStore,
    saveStore,
    resetToSampleData,
    getAuthConfig,
    saveAuthConfig,
    verifyTutorPassword,
    updateTutorPassword,
    setCustomPasswordDirectly,
    onAfterSave: null,
    isSupabaseConfigured,
    getCloudConfig,
    getCloudToken,
    setCloudToken,
    saveCloudAutoSync,
    studentFileId,
    encryptJSON,
    decryptJSON,
    buildPublicMetaPayload,
    buildStudentSlicePayload,
    registerTutorAccount,
    loginTutorAccount,
    pushStoreToCloud,
    changeTutorPasswordCloud,
    fetchPublicClassroom,
    lookupStudentMultiTenant,
    refreshActiveTutorFromCloud,
    fetchCloudJsonFile,
    fetchStudentFromCloudByCode,
    fetchAndUnlockTutorVault,
    refreshTutorVaultIfUnlocked,
    pushStoreToGitHub
  };
})(window);
