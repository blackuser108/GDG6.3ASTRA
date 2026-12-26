// DỮ LIỆU GIẢ LẬP. Không phải số đo thật, không đưa vào README hay slide.
// Kiểu dữ liệu và tên hàm theo docs/T-003-data-schema.md, bản 3.0-profile.
// P1 đến P5 là cách viết gọn, run.mjs đổi thành mã 'u-p1' đến 'u-p5'.

const DATA = 'giả lập'

const scores = (hz800, hz1200, hz1800, hz2400) => ({ 800: hz800, 1200: hz1200, 1800: hz1800, 2400: hz2400 })
const profile = (defaultToneHz, heard) => ({ defaultToneHz, scores: heard })
const tone = (freqHz, gain = 0.15) => ({ id: `F${freqHz}`, freqHz, gain })
const NORMAL = { id: 'NORMAL', freqHz: 880, gain: 0.25 }

export const defaultCatalog = [tone(800), tone(1200), tone(1800), tone(2400), NORMAL]

// Số lượt nghe lấy từ dữ liệu mẫu của demo V3: P1 An, P2 Bình, P3 Chi, P4 Dũng.
// P5 chưa từng tự nghe thử nên chưa có hồ sơ.
const demoProfiles = {
  P1: profile(800, scores(5, 4, 2, 3)),
  P2: profile(1200, scores(3, 5, 4, 2)),
  P3: profile(1800, scores(2, 3, 5, 4)),
  P4: profile(2400, scores(4, 2, 3, 5)),
  P5: null,
}

// ---------- Đếm khi tự nghe: computeUserCounts ----------

const selfTrials = (freqs) => freqs.map((freqHz, i) => ({ turn: i + 1, freqHz }))
const trials15 = selfTrials([1200, 800, 1800, 800, 1200, 1800, 1800, 800, 1200, 800, 1800, 1200, 800, 1200, 1800])

export const selfCountingCases = [
  {
    id: 'Đ1',
    data: DATA,
    name: '15 lượt, 3 mẫu',
    trials: trials15,
    heardTurns: [1, 2, 4, 5, 7, 8, 9, 10, 12, 13, 14, 15],
    freqList: [800, 1200, 1800],
    expected: { 800: 5, 1200: 5, 1800: 2 },
    why: '800 Hz ở lượt 2, 4, 8, 10, 13. 1200 Hz ở lượt 1, 5, 9, 12, 14. 1800 Hz chỉ nghe ở lượt 7 và 15.',
  },
  {
    id: 'Đ2',
    data: DATA,
    name: 'Không nghe thấy lượt nào',
    trials: trials15,
    heardTurns: [],
    freqList: [800, 1200, 1800],
    expected: { 800: 0, 1200: 0, 1800: 0 },
    why: 'Vẫn là câu trả lời hợp lệ. Mỗi mẫu phải có số 0, không được thiếu.',
  },
  {
    id: 'Đ4',
    data: DATA,
    name: '20 lượt, 4 mẫu',
    trials: selfTrials([
      1800, 800, 2400, 1200, 800, 2400, 1800, 1200, 1200, 800,
      2400, 1800, 800, 1200, 2400, 800, 1800, 2400, 1200, 1800,
    ]),
    heardTurns: [2, 4, 5, 7, 8, 9, 10, 11, 13, 14, 15, 16, 18, 20],
    freqList: [800, 1200, 1800, 2400],
    expected: { 800: 5, 1200: 4, 1800: 2, 2400: 3 },
    why: '800 Hz ở lượt 2, 5, 10, 13, 16. 1200 Hz nghe ở 4, 8, 9, 14. 1800 Hz nghe ở 7, 20. 2400 Hz nghe ở 11, 15, 18.',
  },
]

// ---------- Đếm khi thử trong phòng: computeCounts ----------
// Hàm này có trong T-003 bản đầu, bản 3.0-profile chưa có hàm tương đương.

const trials10 = ['NORMAL', 'F800', 'F800', 'NORMAL', 'NORMAL', 'F800', 'NORMAL', 'F800', 'F800', 'NORMAL']
  .map((sampleId, i) => ({ turn: i + 1, sampleId }))

export const roomCountingCases = [
  {
    id: 'Đ3',
    data: DATA,
    name: '10 lượt, 1 người',
    trials: trials10,
    responses: { P1: [1, 4, 5, 6, 7, 10] },
    expected: { F800: { P1: 1 }, NORMAL: { P1: 5 } },
    why: 'Chuông thường ở lượt 1, 4, 5, 7, 10. Âm đã lưu chỉ nghe ở lượt 6.',
  },
  {
    id: 'Đ5',
    data: DATA,
    name: '10 lượt, 4 người',
    trials: trials10,
    responses: { P1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], P2: [1, 5, 9], P3: [], P4: [10] },
    expected: { F800: { P1: 5, P2: 1, P3: 0, P4: 0 }, NORMAL: { P1: 5, P2: 2, P3: 0, P4: 1 } },
    why: 'Đếm riêng từng người. P3 không nghe thấy lượt nào nên vẫn có số 0.',
  },
]

// ---------- So với chuông thường: verifyAgainstNormal ----------
// P1 là người đặt chuông. saved là âm đang thử, normal là chuông thường.

export const normalCases = [
  {
    id: 5,
    data: DATA,
    name: 'P1 nghe kém hơn chuông thường',
    saved: { P1: 4, P2: 0, P3: 0 },
    normal: { P1: 5, P2: 5, P3: 5 },
    expected: false,
    why: 'P1 đạt 4/5 nhưng thấp hơn 5/5 với chuông thường.',
  },
  {
    id: 6,
    data: DATA,
    name: 'Các bạn không nghe ít hơn',
    saved: { P1: 5, P2: 3, P3: 2 },
    normal: { P1: 5, P2: 3, P3: 2 },
    expected: false,
    why: 'Tổng đều là 5 lượt. Bằng nhau thì chưa phải thấp hơn.',
  },
  {
    id: 7,
    data: DATA,
    name: 'P1 chỉ nghe 3/5',
    saved: { P1: 3, P2: 0, P3: 0 },
    normal: { P1: 3, P2: 5, P3: 5 },
    expected: false,
    why: 'Bằng chuông thường vẫn không đủ, vì mức tối thiểu là 4/5.',
  },
  {
    id: 8,
    data: DATA,
    name: 'Đạt cả ba điều kiện',
    saved: { P1: 5, P2: 1, P3: 0 },
    normal: { P1: 5, P2: 5, P3: 5 },
    expected: true,
    why: 'P1 nghe 5/5, không kém chuông thường. Tổng của các bạn giảm từ 10 xuống 1.',
  },
  {
    id: 9,
    data: DATA,
    name: 'Phòng 2 người',
    saved: { P1: 4, P2: 1 },
    normal: { P1: 4, P2: 3 },
    expected: true,
    why: 'Chỉ có một bạn cùng phòng. Tổng giảm từ 3 xuống 1.',
  },
  {
    id: 10,
    data: DATA,
    name: 'Phòng 4 người',
    saved: { P1: 5, P2: 0, P3: 0, P4: 3 },
    normal: { P1: 5, P2: 2, P3: 1, P4: 0 },
    expected: false,
    why: 'Tính đủ cả P4 thì hai tổng đều là 3. Bỏ sót P4 sẽ cho kết quả sai.',
  },
]

// ---------- Gợi ý theo phòng: computeRoomRecommendation ----------
// Mỗi bước là một trạng thái phòng. Các bước trong một ca dùng chung hồ sơ.
// change: tần số được gợi ý đổi sang, null là không gợi ý đổi.
// total: tổng lượt nghe của các bạn ở âm được trả về. savedTotal: tổng ở âm đang lưu.

const step = (userId, joined, expected, rest = {}) => ({ userId, joined, expected: { missing: [], ...expected }, ...rest })
const keep = (total) => ({ change: null, total })
const suggest = (change, total, savedTotal) => ({ change, total, savedTotal })

export const roomCases = [
  {
    id: 'G1',
    data: DATA,
    name: 'P1 trong phòng đủ 4 người',
    profiles: demoProfiles,
    steps: [step('P1', ['P1', 'P2', 'P3', 'P4'], keep(9))],
    why: 'P1 nghe được 800 và 1200 Hz từ 4/5. Tổng ba bạn là 9 ở 800 Hz, 10 ở 1200 Hz, nên giữ 800 Hz.',
  },
  {
    id: 'G2',
    data: DATA,
    name: 'Bớt P2',
    profiles: demoProfiles,
    steps: [step('P1', ['P1', 'P3', 'P4'], suggest(1200, 5, 6))],
    why: 'P3 và P4 nghe 800 Hz 2+4=6 lượt, nghe 1200 Hz 3+2=5 lượt.',
  },
  {
    id: 'G3',
    data: DATA,
    name: 'Phòng còn P1 và P4',
    profiles: demoProfiles,
    steps: [step('P1', ['P1', 'P4'], suggest(1200, 2, 4))],
    why: 'P4 nghe 800 Hz 4 lượt, nghe 1200 Hz 2 lượt.',
  },
  {
    id: 'G4',
    data: DATA,
    name: 'P2 trong phòng với P1',
    profiles: demoProfiles,
    steps: [step('P2', ['P1', 'P2'], suggest(1800, 2, 4))],
    why: 'P2 nghe được 1200 và 1800 Hz từ 4/5. P1 nghe 1200 Hz 4 lượt, nghe 1800 Hz 2 lượt.',
  },
  {
    id: 'G5',
    data: DATA,
    name: 'Người chưa nhận lời mời hoặc đã từ chối',
    profiles: demoProfiles,
    steps: [step('P1', ['P1', 'P3', 'P4'], { ...suggest(1200, 5, 6), compared: ['P3', 'P4'] }, { pending: ['P2'], declined: ['P5'] })],
    why: 'P2 mới được mời, tính cả P2 thì sẽ giữ 800 Hz, là sai. P5 đã từ chối nên không báo thiếu hồ sơ.',
  },
  {
    id: 'G6',
    data: DATA,
    name: 'Phòng một mình',
    profiles: demoProfiles,
    steps: [step('P1', ['P1'], { change: null })],
    why: 'Không có bạn cùng phòng để so sánh.',
  },
  {
    id: 'G7',
    data: DATA,
    name: 'Không mẫu nào từ 4/5',
    profiles: { ...demoProfiles, P1: profile(800, scores(3, 2, 1, 3)) },
    steps: [step('P1', ['P1', 'P2'], { change: null, fallbackToNormal: true })],
    why: 'P1 nghe nhiều nhất 3/5. P2 nghe 2400 Hz ít hơn 800 Hz, nhưng P1 không nghe đủ rõ nên không gợi ý.',
  },
  {
    id: 'G8',
    data: DATA,
    name: 'Thành viên thiếu hồ sơ',
    profiles: demoProfiles,
    steps: [
      step('P1', ['P1', 'P4', 'P5'], { ...suggest(1200, 2, 4), compared: ['P4'], missing: ['P5'], maxTotal: 5 }),
      step('P1', ['P1', 'P5'], { change: null, compared: [], missing: ['P5'] }),
    ],
    why: 'Vẫn gợi ý theo P4 và ghi rõ chưa tính P5. Tổng tối đa là 5, không phải 10, vì P5 không được coi là nghe 0 lượt. Khi chỉ còn P5 thì không có ai để so sánh.',
  },
  {
    id: 'G9',
    data: DATA,
    name: 'Bớt người, đổi phòng rồi quay lại',
    profiles: demoProfiles,
    steps: [
      step('P1', ['P1', 'P2', 'P3', 'P4'], keep(9)),
      step('P1', ['P1', 'P3', 'P4'], suggest(1200, 5, 6)),
      step('P1', ['P1', 'P4'], suggest(1200, 2, 4)),
      step('P1', ['P2', 'P1'], keep(3), { roomId: 'room-403' }),
      step('P1', ['P1', 'P2', 'P3', 'P4'], keep(9)),
    ],
    why: 'Gợi ý tính lại theo từng phòng, còn âm đã lưu của P1 luôn là 800 Hz. Quay lại phòng đầu thì kết quả như cũ.',
  },
  {
    id: 'G10',
    data: DATA,
    name: 'Mẫu khác chỉ bằng âm đang dùng',
    profiles: {
      P1: profile(1200, scores(5, 4, 0, 0)),
      P2: profile(800, scores(2, 2, 0, 0)),
    },
    steps: [step('P1', ['P1', 'P2'], { change: null })],
    why: 'P2 nghe cả hai mẫu 2 lượt. Chỉ gợi ý khi thấp hơn âm đang dùng, bằng nhau thì không.',
  },
]

// ---------- Bốn mức xử lý hòa: selectBestSound và computeRoomRecommendation ----------
// P1 đang lưu 2400 Hz với tổng 10 lượt. Hai mẫu 800 và 1200 Hz hòa nhau ở tổng 2 lượt.
// Ở mỗi ca, 1200 Hz thắng đúng nhờ mức đang kiểm tra. 1800 Hz có tổng 0 nhưng P1 không nghe rõ.

const tied = ({ at800, at1200 }) => ({
  P1: profile(2400, scores(at800[0], at1200[0], 1, 5)),
  P2: profile(2400, scores(at800[1], at1200[1], 0, 5)),
  P3: profile(2400, scores(at800[2], at1200[2], 0, 5)),
})
const tieCase = (level, rest) => ({
  id: `H${level}`,
  data: DATA,
  steps: [step('P1', ['P1', 'P2', 'P3'], suggest(1200, 2, 10))],
  tie: { candidateSampleId: 'F1200', tieBreakStep: level },
  ...rest,
})

export const tieCases = [
  tieCase(1, {
    name: 'Hòa mức 1: P1 nghe nhiều hơn',
    profiles: tied({ at800: [4, 1, 1], at1200: [5, 2, 0] }),
    soundCatalog: [tone(800, 0.1), tone(1200, 0.2), tone(1800), tone(2400), NORMAL],
    why: 'P1 nghe 1200 Hz 5 lượt, nghe 800 Hz 4 lượt.',
  }),
  tieCase(2, {
    name: 'Hòa mức 2: bạn nghe rõ nhất nghe ít hơn',
    profiles: tied({ at800: [5, 2, 0], at1200: [5, 1, 1] }),
    soundCatalog: [tone(800, 0.1), tone(1200, 0.2), tone(1800), tone(2400), NORMAL],
    why: 'P1 nghe bằng nhau. Bạn nghe rõ nhất nghe 800 Hz 2 lượt, nghe 1200 Hz chỉ 1 lượt.',
  }),
  tieCase(3, {
    name: 'Hòa mức 3: độ lớn nhỏ hơn',
    profiles: tied({ at800: [5, 1, 1], at1200: [5, 1, 1] }),
    soundCatalog: [tone(800, 0.2), tone(1200, 0.1), tone(1800), tone(2400), NORMAL],
    why: 'Số lượt giống hệt nhau. 1200 Hz phát ở độ lớn 0.1, nhỏ hơn 0.2 của 800 Hz.',
  }),
  tieCase(4, {
    name: 'Hòa mức 4: đứng trước trong danh sách',
    profiles: tied({ at800: [5, 1, 1], at1200: [5, 1, 1] }),
    soundCatalog: [tone(2400), tone(1200), tone(800), tone(1800), NORMAL],
    why: 'Mọi thứ đều bằng nhau. Danh sách của ca này xếp 1200 Hz trước 800 Hz.',
  }),
]
