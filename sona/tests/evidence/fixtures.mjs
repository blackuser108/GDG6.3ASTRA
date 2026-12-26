// DỮ LIỆU GIẢ LẬP (FIXTURE) — KHÔNG PHẢI SỐ ĐO THẬT.
// Nguồn tham chiếu đọc độc lập (không merge):
// - origin/son/ca-kiem-tra @ 5d259d8 (25 ca tần số gốc: 5 đếm + 6 đối chứng + 10 gợi ý phòng + 4 xử lý hòa)
// - origin/son/ca-kiem-tra @ 88505bd (bản 31 ca mức phát mới nhất, khác trục với domain.mjs tần số)
// - Hợp đồng khóa A-B-C đối chiếu: origin/feat/sona-api @ fde0e01 vs baseline hiện tại @ 4b74c7d

export const FIXTURE_NOTICE = 'DỮ LIỆU GIẢ LẬP (FIXTURE) — KHÔNG PHẢI SỐ ĐO THẬT'

export const FIXTURE_SOURCE = Object.freeze({
  branch: 'origin/son/ca-kiem-tra',
  frequencySuiteSha: '5d259d8',
  latestGainSuiteSha: '88505bd',
  lockedContractRef: 'origin/feat/sona-api@fde0e01',
  baselineHeadRef: '4b74c7d'
})

export const CATEGORIES = Object.freeze([
  'phù hợp V3',
  'khác chính sách',
  'V1 đối chứng',
  'chưa hỗ trợ'
])

// Bảng phân loại ĐỦ 25 ca từ 5d259d8:tests/chon-am/cases.mjs vào 4 nhóm chuẩn.
export const CASE_CLASSIFICATION = Object.freeze([
  // 5 ca đếm (3 tự nghe + 2 thử trong phòng)
  {
    id: 'Đ1',
    group: 'selfCounting',
    name: '15 lượt, 3 mẫu',
    category: 'chưa hỗ trợ',
    sourceExpected: '{ 800: 5, 1200: 5, 1800: 2 }',
    v3LockedExpected: '400 (profile yêu cầu đủ 22 lượt: 4×5 + 2×0)',
    note: 'Thiếu tần số 2400 Hz và thiếu 2 lượt im lặng hz:0 của giao thức V3.'
  },
  {
    id: 'Đ2',
    group: 'selfCounting',
    name: 'Không nghe thấy lượt nào (15 lượt)',
    category: 'chưa hỗ trợ',
    sourceExpected: '{ 800: 0, 1200: 0, 1800: 0 }',
    v3LockedExpected: '400 ở profile (15 lượt); ở 22 lượt profile trả [0,0,0,0] và server measure trả 422',
    note: 'Đầu vào 15 lượt không tương thích 22 lượt; bản 22 lượt toàn 0 được kiểm riêng.'
  },
  {
    id: 'Đ4',
    group: 'selfCounting',
    name: '20 lượt, 4 mẫu',
    category: 'chưa hỗ trợ',
    sourceExpected: '{ 800: 5, 1200: 4, 1800: 2, 2400: 3 }',
    v3LockedExpected: '400 (thiếu 2 lượt im lặng hz:0)',
    note: '20 lượt thiếu 2 lượt im lặng kiểm soát đoán mò bắt buộc của V3.'
  },
  {
    id: 'Đ3',
    group: 'roomCounting',
    name: '10 lượt thử trong phòng, 1 người',
    category: 'V1 đối chứng',
    sourceExpected: '{ F800: { P1: 1 }, NORMAL: { P1: 5 } }',
    v3LockedExpected: 'Không có computeCounts trong domain.mjs',
    note: 'Đếm 5 âm lưu + 5 chuông thường thuộc luồng đối chứng V1.'
  },
  {
    id: 'Đ5',
    group: 'roomCounting',
    name: '10 lượt thử trong phòng, 4 người',
    category: 'V1 đối chứng',
    sourceExpected: '{ F800: { P1: 5, P2: 1, P3: 0, P4: 0 }, NORMAL: { P1: 5, P2: 2, P3: 0, P4: 1 } }',
    v3LockedExpected: 'Không có computeCounts trong domain.mjs',
    note: 'Đếm nhiều người theo phiên đối chứng V1; V3 dùng trial phản hồi 1 lượt.'
  },

  // 6 ca so với chuông thường (5..10)
  {
    id: '5',
    group: 'normal',
    name: 'P1 nghe kém hơn chuông thường',
    category: 'V1 đối chứng',
    sourceExpected: 'false (chọn chuông thường)',
    v3LockedExpected: 'Ngoài phạm vi domain.mjs (không có verifyAgainstNormal)',
    note: 'Đối chứng trực tiếp với chuông thường (V1).'
  },
  {
    id: '6',
    group: 'normal',
    name: 'Các bạn không nghe ít hơn',
    category: 'V1 đối chứng',
    sourceExpected: 'false (tổng bằng nhau 5 vs 5)',
    v3LockedExpected: 'Ngoài phạm vi domain.mjs',
    note: 'Đối chứng chuông thường (V1).'
  },
  {
    id: '7',
    group: 'normal',
    name: 'P1 chỉ nghe 3/5',
    category: 'V1 đối chứng',
    sourceExpected: 'false (P1 < 4/5)',
    v3LockedExpected: 'Ngoài phạm vi domain.mjs (ngưỡng >=4/5 nằm ở eligible)',
    note: 'Đối chứng chuông thường (V1).'
  },
  {
    id: '8',
    group: 'normal',
    name: 'Đạt cả ba điều kiện',
    category: 'V1 đối chứng',
    sourceExpected: 'true (giữ âm đã lưu)',
    v3LockedExpected: 'Ngoài phạm vi domain.mjs',
    note: 'Đối chứng chuông thường (V1).'
  },
  {
    id: '9',
    group: 'normal',
    name: 'Phòng 2 người',
    category: 'V1 đối chứng',
    sourceExpected: 'true (giữ âm đã lưu)',
    v3LockedExpected: 'Ngoài phạm vi domain.mjs',
    note: 'Đối chứng chuông thường (V1).'
  },
  {
    id: '10',
    group: 'normal',
    name: 'Phòng 4 người, tổng bằng nhau',
    category: 'V1 đối chứng',
    sourceExpected: 'false (tổng đều là 3)',
    v3LockedExpected: 'Ngoài phạm vi domain.mjs',
    note: 'Đối chứng chuông thường (V1).'
  },

  // 10 ca gợi ý phòng (G1..G10)
  {
    id: 'G1',
    group: 'room',
    name: 'P1 trong phòng đủ 4 người',
    category: 'phù hợp V3',
    sourceExpected: 'change: null (giữ 800 Hz, tổng 9 < 10)',
    v3LockedExpected: 'status: keep, recommendation: null',
    note: 'Đủ 3 bạn (P2, P3, P4) cùng chia sẻ hồ sơ; khớp trực tiếp hợp đồng V3.'
  },
  {
    id: 'G2',
    group: 'room',
    name: 'Bớt P2 (còn P1, P3, P4)',
    category: 'khác chính sách',
    sourceExpected: 'change: 1200 (tổng 5 thay vì 6)',
    v3LockedExpected: 'status: insufficient, recommendation: null',
    note: 'Chỉ có 2 bạn (< 3); V3 khóa chặn đề xuất dưới 3 bạn để tránh suy ngược hồ sơ.'
  },
  {
    id: 'G3',
    group: 'room',
    name: 'Phòng còn P1 và P4',
    category: 'khác chính sách',
    sourceExpected: 'change: 1200 (tổng 2 thay vì 4)',
    v3LockedExpected: 'status: insufficient, recommendation: null',
    note: 'Chỉ có 1 bạn (< 3); V3 khóa trả insufficient / null.'
  },
  {
    id: 'G4',
    group: 'room',
    name: 'P2 trong phòng với P1',
    category: 'khác chính sách',
    sourceExpected: 'change: 1800 (tổng 2 thay vì 4)',
    v3LockedExpected: 'status: insufficient, recommendation: null',
    note: 'Chỉ có 1 bạn (< 3); V3 khóa trả insufficient / null.'
  },
  {
    id: 'G5',
    group: 'room',
    name: 'Người chưa nhận lời mời hoặc đã từ chối',
    category: 'khác chính sách',
    sourceExpected: 'change: 1200 (chỉ tính P3, P4)',
    v3LockedExpected: 'status: insufficient, recommendation: null',
    note: 'V3 cũng bỏ qua pending/declined, nhưng vì số bạn đã vào chỉ là 2 (< 3) nên không gợi ý.'
  },
  {
    id: 'G6',
    group: 'room',
    name: 'Phòng một mình',
    category: 'phù hợp V3',
    sourceExpected: 'change: null',
    v3LockedExpected: 'status: solo, recommendation: null',
    note: '0 bạn cùng phòng; khớp trực tiếp hợp đồng V3.'
  },
  {
    id: 'G7',
    group: 'room',
    name: 'Không mẫu nào từ 4/5',
    category: 'khác chính sách',
    sourceExpected: 'change: null, fallbackToNormal: true (1 bạn)',
    v3LockedExpected: 'status: insufficient (<3 bạn) hoặc incomplete (>=3 bạn), recommendation: null',
    note: 'V3 không trả cờ fallbackToNormal và chặn lưu hồ sơ <4/5 bằng 422 ngay tại /api measure.'
  },
  {
    id: 'G8',
    group: 'room',
    name: 'Thành viên thiếu hồ sơ',
    category: 'khác chính sách',
    sourceExpected: 'Gợi ý 1200 Hz theo P4 còn lại, ghi missing: [P5]',
    v3LockedExpected: 'status: incomplete, recommendation: null (kể cả khi nâng lên >=3 bạn)',
    note: 'Khác chính sách cốt lõi: 5d259d8 gợi ý bộ phận theo P4 còn lại; V3 khóa trả incomplete / null khi thiếu bất kỳ hồ sơ hoặc consent share nào.'
  },
  {
    id: 'G9',
    group: 'room',
    name: 'Bớt người, đổi phòng rồi quay lại',
    category: 'khác chính sách',
    sourceExpected: 'Giữ hồ sơ P1; các bước 2–3 người gợi ý 1200 Hz, bước 4 người giữ 800 Hz',
    v3LockedExpected: 'Giữ hồ sơ P1; bước 4 người -> keep/null, các bước <3 bạn -> insufficient/null',
    note: 'Bất biến giữ hồ sơ khi đổi phòng khớp V3, nhưng các bước còn 1–2 bạn bị chặn bởi ngưỡng >=3 bạn.'
  },
  {
    id: 'G10',
    group: 'room',
    name: 'Mẫu khác chỉ bằng âm đang dùng',
    category: 'khác chính sách',
    sourceExpected: 'change: null (1 bạn, tổng bằng nhau 2 vs 2)',
    v3LockedExpected: '1 bạn -> insufficient/null; nâng lên 3 bạn đồng ý (hòa tổng 3 vs 3) -> keep/null',
    note: 'Chỉ đề xuất khi tổng bạn thấp hơn nghiêm ngặt âm đang dùng; hòa tổng -> keep/null. Bản gốc chỉ có 1 bạn nên cần nâng lên 3 bạn để kiểm đúng bản chất G10 trong V3.'
  },

  // 4 ca xử lý hòa (H1..H4)
  {
    id: 'H1',
    group: 'tie',
    name: 'Hòa mức 1: P1 nghe nhiều hơn',
    category: 'khác chính sách',
    sourceExpected: '1200 Hz (2 bạn)',
    v3LockedExpected: '2 bạn -> insufficient/null; nâng lên 3 bạn đồng ý -> suggest 1200 Hz',
    note: 'Luật ưu tiên ownerScore cao hơn có trong V3, nhưng cần nâng từ 2 lên 3 bạn để qua ngưỡng >=3 bạn.'
  },
  {
    id: 'H2',
    group: 'tie',
    name: 'Hòa mức 2: bạn nghe rõ nhất nghe ít hơn',
    category: 'chưa hỗ trợ',
    sourceExpected: '1200 Hz (maxPeer 1 < 2)',
    v3LockedExpected: 'Ở bản nâng 3 bạn: suggest 800 Hz (V3 không có tầng minimax maxPeer, rơi xuống lowerHz)',
    note: 'V3 chỉ dùng thứ tự cost -> ownerScore -> preferred -> lowerHz, không có tầng hòa maxPeer.'
  },
  {
    id: 'H3',
    group: 'tie',
    name: 'Hòa mức 3: độ lớn nhỏ hơn',
    category: 'chưa hỗ trợ',
    sourceExpected: '1200 Hz (gain 0.1 < 0.2)',
    v3LockedExpected: 'Không có tham số gain riêng từng âm trong domain.mjs',
    note: 'V3 cố định gain = 0.025 cho cả 4 tần số.'
  },
  {
    id: 'H4',
    group: 'tie',
    name: 'Hòa mức 4: đứng trước trong danh sách',
    category: 'chưa hỗ trợ',
    sourceExpected: '1200 Hz (catalog xếp 1200 trước 800)',
    v3LockedExpected: 'Không hỗ trợ thứ tự soundCatalog tùy biến; V3 khóa lowerHz tăng dần',
    note: 'domain.mjs cố định thứ tự [800, 1200, 1800, 2400].'
  }
])

// Hồ sơ mẫu T-003 (giả lập) tái dùng nguyên vẹn từ 5d259d8:tests/chon-am/cases.mjs
export const DEMO_PROFILES_HZ = Object.freeze({
  P1: Object.freeze({ preferred: 800, scores: Object.freeze({ 800: 5, 1200: 4, 1800: 2, 2400: 3 }) }),
  P2: Object.freeze({ preferred: 1200, scores: Object.freeze({ 800: 3, 1200: 5, 1800: 4, 2400: 2 }) }),
  P3: Object.freeze({ preferred: 1800, scores: Object.freeze({ 800: 2, 1200: 3, 1800: 5, 2400: 4 }) }),
  P4: Object.freeze({ preferred: 2400, scores: Object.freeze({ 800: 4, 1200: 2, 1800: 3, 2400: 5 }) }),
  P5: null
})

// Các fixture tái dùng & nâng cấp đúng hợp đồng khóa V3 (đều là dữ liệu giả lập)
export const ADAPTED_CASES = Object.freeze({
  G1: Object.freeze({
    id: 'G1',
    owner: DEMO_PROFILES_HZ.P1,
    peerCount: 3,
    peers: [DEMO_PROFILES_HZ.P2.scores, DEMO_PROFILES_HZ.P3.scores, DEMO_PROFILES_HZ.P4.scores],
    expected: { status: 'keep', recommendation: null }
  }),
  G2_UNDER_MIN_PEERS: Object.freeze({
    id: 'G2',
    owner: DEMO_PROFILES_HZ.P1,
    peerCount: 2,
    peers: [DEMO_PROFILES_HZ.P3.scores, DEMO_PROFILES_HZ.P4.scores],
    expected: { status: 'insufficient', recommendation: null }
  }),
  G6_SOLO: Object.freeze({
    id: 'G6',
    owner: DEMO_PROFILES_HZ.P1,
    peerCount: 0,
    peers: [],
    expected: { status: 'solo', recommendation: null }
  }),
  G7_NO_ELIGIBLE_V3: Object.freeze({
    id: 'G7-V3',
    owner: { preferred: 800, scores: { 800: 3, 1200: 2, 1800: 1, 2400: 3 } },
    peerCount: 3,
    peers: [DEMO_PROFILES_HZ.P2.scores, DEMO_PROFILES_HZ.P3.scores, DEMO_PROFILES_HZ.P4.scores],
    expected: { status: 'incomplete', recommendation: null }
  }),
  G8_MISSING_PROFILE_V3: Object.freeze({
    id: 'G8-V3',
    owner: DEMO_PROFILES_HZ.P1,
    peerCount: 4, // P2, P3, P4 có hồ sơ + share; P5 thiếu hồ sơ
    peers: [DEMO_PROFILES_HZ.P2.scores, DEMO_PROFILES_HZ.P3.scores, DEMO_PROFILES_HZ.P4.scores],
    expected: { status: 'incomplete', recommendation: null }
  }),
  G10_EQUAL_COST_V3: Object.freeze({
    id: 'G10-V3',
    owner: { preferred: 1200, scores: { 800: 5, 1200: 4, 1800: 0, 2400: 0 } },
    peerCount: 3,
    peers: [
      { 800: 2, 1200: 2, 1800: 0, 2400: 5 },
      { 800: 1, 1200: 1, 1800: 0, 2400: 5 },
      { 800: 0, 1200: 0, 1800: 0, 2400: 5 }
    ],
    // cost(800) = 2+1+0 = 3, cost(1200) = 2+1+0 = 3 -> hòa tổng -> keep / null
    expected: { status: 'keep', recommendation: null }
  }),
  H1_OWNER_SCORE_TIE_V3: Object.freeze({
    id: 'H1-V3',
    owner: { preferred: 2400, scores: { 800: 4, 1200: 5, 1800: 1, 2400: 5 } },
    peerCount: 3,
    peers: [
      { 800: 1, 1200: 2, 1800: 0, 2400: 5 },
      { 800: 1, 1200: 0, 1800: 0, 2400: 5 },
      { 800: 0, 1200: 0, 1800: 0, 2400: 5 }
    ],
    // cost(800)=2, cost(1200)=2, cost(2400)=15; ownerScore(1200)=5 > ownerScore(800)=4 -> 1200
    expected: { status: 'suggest', recommendation: 1200 }
  })
})

// Ca biên độc lập (synthetic fixtures, tính tay hoàn toàn, không dùng dữ liệu thật)
export const SYNTHETIC_CASES = Object.freeze({
  S1_SUGGEST_3_PEERS: Object.freeze({
    id: 'S1',
    owner: { preferred: 800, scores: { 800: 5, 1200: 4, 1800: 4, 2400: 2 } },
    peerCount: 3,
    peers: [
      { 800: 4, 1200: 1, 1800: 3, 2400: 5 },
      { 800: 3, 1200: 2, 1800: 2, 2400: 5 },
      { 800: 3, 1200: 1, 1800: 2, 2400: 5 }
    ],
    // cost(800)=10, cost(1200)=4, cost(1800)=7 -> suggest 1200
    expected: { status: 'suggest', recommendation: 1200 }
  }),
  S2_TIE_PREFERRED_WINS: Object.freeze({
    id: 'S2',
    owner: { preferred: 1200, scores: { 800: 5, 1200: 5, 1800: 5, 2400: 2 } },
    peerCount: 3,
    peers: [
      { 800: 1, 1200: 1, 1800: 2, 2400: 5 },
      { 800: 1, 1200: 1, 1800: 2, 2400: 5 },
      { 800: 1, 1200: 1, 1800: 2, 2400: 5 }
    ],
    // cost(800)=3, cost(1200)=3, ownerScore đều 5 -> ưu tiên preferred (1200) -> keep / null
    expected: { status: 'keep', recommendation: null }
  }),
  S3_TIE_LOWER_HZ_WINS: Object.freeze({
    id: 'S3',
    owner: { preferred: 2400, scores: { 800: 5, 1200: 5, 1800: 2, 2400: 5 } },
    peerCount: 3,
    peers: [
      { 800: 1, 1200: 1, 1800: 0, 2400: 4 },
      { 800: 1, 1200: 1, 1800: 0, 2400: 4 },
      { 800: 0, 1200: 0, 1800: 0, 2400: 4 }
    ],
    // cost(800)=2, cost(1200)=2, cost(2400)=12; ownerScore đều 5, cả hai khác preferred -> lowerHz = 800
    expected: { status: 'suggest', recommendation: 800 }
  }),
  S4_FOUR_PEERS_REDUCTION: Object.freeze({
    id: 'S4',
    owner: { preferred: 800, scores: { 800: 5, 1200: 4, 1800: 5, 2400: 4 } },
    peerCount: 4,
    peers: [
      { 800: 4, 1200: 3, 1800: 1, 2400: 2 },
      { 800: 4, 1200: 3, 1800: 1, 2400: 2 },
      { 800: 4, 1200: 2, 1800: 1, 2400: 2 },
      { 800: 4, 1200: 2, 1800: 1, 2400: 2 }
    ],
    // cost(800)=16, cost(1200)=10, cost(1800)=4, cost(2400)=8 -> suggest 1800
    expected: { status: 'suggest', recommendation: 1800 }
  }),
  S5_TWO_PEERS_BLOCKED: Object.freeze({
    id: 'S5',
    owner: { preferred: 800, scores: { 800: 5, 1200: 5, 1800: 0, 2400: 0 } },
    peerCount: 2,
    peers: [
      { 800: 5, 1200: 0, 1800: 0, 2400: 0 },
      { 800: 5, 1200: 0, 1800: 0, 2400: 0 }
    ],
    // Dù cost(1200)=0 << cost(800)=10, chỉ có 2 bạn (<3) -> insufficient / null
    expected: { status: 'insufficient', recommendation: null }
  }),
  S6_H2_NO_MINIMAX_IN_V3: Object.freeze({
    id: 'S6',
    owner: { preferred: 2400, scores: { 800: 5, 1200: 5, 1800: 1, 2400: 5 } },
    peerCount: 3,
    peers: [
      { 800: 2, 1200: 1, 1800: 0, 2400: 5 },
      { 800: 0, 1200: 1, 1800: 0, 2400: 5 },
      { 800: 0, 1200: 0, 1800: 0, 2400: 5 }
    ],
    // cost(800)=2 (maxPeer=2), cost(1200)=2 (maxPeer=1), cost(2400)=15; V3 không có minimax nên lowerHz -> 800
    expected: { status: 'suggest', recommendation: 800 }
  })
})
