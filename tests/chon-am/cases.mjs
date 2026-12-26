// DỮ LIỆU GIẢ LẬP. Không phải số đo thật, không đưa vào README hay slide.
// Bốn mức phát M1 (nhỏ nhất) đến M4 (to nhất). SILENT là lượt im lặng.

const DATA = 'giả lập'

// ---------- Đếm khi tự nghe 22 lượt: countSelfTest ----------

const [M1, M2, M3, M4, SILENT] = ['M1', 'M2', 'M3', 'M4', 'SILENT']
const toTrials = (levels) => levels.map((level, i) => ({ turn: i + 1, level }))
const trials22 = toTrials([
  M3, M1, SILENT, M4, M2, M1, M4, M3, M2, M4, M1,
  M2, M3, M4, M1, SILENT, M2, M3, M4, M1, M3, M2,
])

export const selfCountingCases = [
  {
    id: 'Đ1',
    data: DATA,
    name: '22 lượt, không đánh dấu lượt im lặng',
    trials: trials22,
    heardTurns: [1, 4, 5, 7, 8, 9, 10, 13, 14, 17, 18, 19, 21],
    expected: { counts: { M1: 0, M2: 3, M3: 5, M4: 5 }, silentHeard: 0 },
    why: 'M3 ở lượt 1, 8, 13, 18, 21. M4 ở lượt 4, 7, 10, 14, 19. M2 chỉ nghe ở lượt 5, 9, 17.',
  },
  {
    id: 'Đ2',
    data: DATA,
    name: '22 lượt, không nghe thấy lượt nào',
    trials: trials22,
    heardTurns: [],
    expected: { counts: { M1: 0, M2: 0, M3: 0, M4: 0 }, silentHeard: 0 },
    why: 'Vẫn là câu trả lời hợp lệ. Mỗi mức phải có số 0, không được thiếu.',
  },
  {
    id: 'Đ4',
    data: DATA,
    name: '22 lượt, đánh dấu 1 lượt im lặng',
    trials: trials22,
    heardTurns: [1, 2, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 16, 18, 19, 20, 21],
    expected: { counts: { M1: 4, M2: 2, M3: 5, M4: 5 }, silentHeard: 1 },
    why: 'Lượt 16 im lặng nên chỉ cộng vào silentHeard. M1 nghe ở lượt 2, 6, 11, 20. M2 nghe ở lượt 5, 12.',
  },
]

// ---------- Đếm khi thử trong phòng 10 lượt: countRoomTrial ----------
// SAVED là mức đã lưu của người đặt chuông, NORMAL là chuông thường.

const trials10 = ['NORMAL', 'SAVED', 'SAVED', 'NORMAL', 'NORMAL', 'SAVED', 'NORMAL', 'SAVED', 'SAVED', 'NORMAL']
  .map((sampleId, i) => ({ turn: i + 1, sampleId }))

export const roomCountingCases = [
  {
    id: 'Đ3',
    data: DATA,
    name: '10 lượt, 1 người',
    trials: trials10,
    responses: { P1: [1, 4, 5, 6, 7, 10] },
    expected: { SAVED: { P1: 1 }, NORMAL: { P1: 5 } },
    why: 'Chuông thường ở lượt 1, 4, 5, 7, 10. Mức đã lưu chỉ nghe ở lượt 6.',
  },
  {
    id: 'Đ5',
    data: DATA,
    name: '10 lượt, 4 người',
    trials: trials10,
    responses: { P1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], P2: [1, 5, 9], P3: [], P4: [10] },
    expected: { SAVED: { P1: 5, P2: 1, P3: 0, P4: 0 }, NORMAL: { P1: 5, P2: 2, P3: 0, P4: 1 } },
    why: 'Đếm riêng từng người. P3 không nghe thấy lượt nào nên vẫn có số 0.',
  },
]

// ---------- Mức bắt đầu: findStartLevel ----------
// status: ok        tìm được mức bắt đầu
//         at-min    ra M1, chưa tìm được mức nhỏ nhất, mời giảm rồi thử lại
//         uneven    ra kết quả nhưng không đều, khuyên thử lại
//         none      không đạt, mời tăng rồi thử lại, không lưu
//         invalid   nghe cả 2 lượt im lặng, không tính, không lưu

const levelCase = (id, name, heard, silentHeard, level, status, why) => ({
  id, data: DATA, name, silentHeard, why,
  counts: { M1: heard[0], M2: heard[1], M3: heard[2], M4: heard[3] },
  expected: { level, status },
})

export const levelCases = [
  levelCase('L1', 'Mức nhỏ nhất là M3', [0, 3, 5, 5], 0, 'M3', 'ok', 'M3 và M4 đạt từ 4/5, M2 chỉ 3/5.'),
  levelCase('L2', 'M1 cũng đạt', [4, 5, 5, 5], 0, 'M1', 'at-min', 'Mọi mức đều đạt, nên có thể còn mức nhỏ hơn M1 mà vẫn nghe rõ.'),
  levelCase('L3', 'Không mức nào đạt', [0, 0, 2, 3], 0, null, 'none', 'Cao nhất là 3/5.'),
  levelCase('L4', 'M4 không đạt', [0, 4, 5, 3], 0, null, 'none', 'M2 và M3 đạt nhưng mức to nhất chỉ 3/5, nên không mức nào có mọi mức to hơn cùng đạt.'),
  levelCase('L5', 'Không đều', [4, 2, 5, 5], 0, 'M3', 'uneven', 'M1 đạt nhưng M2 to hơn lại không đạt. Mức bắt đầu là M3, không phải M1.'),
  levelCase('L6', 'Chỉ M4 đạt', [0, 1, 3, 4], 0, 'M4', 'ok', 'M4 vừa đủ 4/5 và không có mức nào to hơn.'),
  levelCase('L7', 'Nghe 1 lượt im lặng', [0, 3, 5, 5], 1, 'M3', 'ok', 'Một lượt nhầm vẫn tính như bình thường.'),
  levelCase('L8', 'Nghe cả 2 lượt im lặng', [0, 3, 5, 5], 2, null, 'invalid', 'Số lượt giống L1 nhưng câu trả lời không đáng tin.'),
]

// ---------- Phòng: countPeersAtOrBelow ----------
// gain là mức phát thật của mức bắt đầu. Mỗi người có thang M1 đến M4 riêng nên phải so gain, không so tên mức.
// P1 là người xem. Các bạn P2, P3, P4 đều đồng ý chia sẻ, cùng thiết bị và âm lượng máy, trừ khi ca ghi khác.

const profile = (level, gain, rest = {}) => ({ level, gain, device: 'Laptop A', systemVolume: 30, ...rest })
const user = (userProfile, share = true) => ({ share, profile: userProfile })
const base = {
  P1: user(profile('M2', 0.04)),
  P2: user(profile('M1', 0.02)),
  P3: user(profile('M2', 0.04)),
  P4: user(profile('M3', 0.08)),
  P5: user(profile('M1', 0.02)),
}
const everyone = ['P1', 'P2', 'P3', 'P4']
const at = (members, count, pending = []) => ({ members, pending, count })

export const roomCases = [
  {
    id: 'R1',
    data: DATA,
    name: 'Đủ điều kiện, 3 bạn',
    users: base,
    steps: [at(everyone, 2)],
    why: 'P2 thấp hơn và P3 bằng mức của P1. P4 cao hơn nên không tính.',
  },
  {
    id: 'R2',
    data: DATA,
    name: 'Không bạn nào thấp hơn hoặc bằng',
    users: { ...base, P1: user(profile('M1', 0.01)) },
    steps: [at(everyone, 0)],
    why: 'Đủ điều kiện nên phải trả số 0, khác với không hiện số.',
  },
  {
    id: 'R3',
    data: DATA,
    name: 'Chỉ có 2 bạn',
    users: base,
    steps: [at(['P1', 'P2', 'P3'], null)],
    why: 'Cần từ 3 bạn cùng phòng.',
  },
  {
    id: 'R4',
    data: DATA,
    name: 'Bạn thứ ba chưa nhận lời mời',
    users: base,
    steps: [at(['P1', 'P2', 'P3'], null, ['P4'])],
    why: 'Người mới được mời chưa tính là bạn cùng phòng, nên vẫn chỉ có 2 bạn.',
  },
  {
    id: 'R5',
    data: DATA,
    name: 'Người được mời không được cộng vào',
    users: base,
    steps: [at(everyone, 2, ['P5'])],
    why: 'P5 thấp hơn P1 nhưng chưa tham gia. Tính cả P5 sẽ ra 3, là sai.',
  },
  {
    id: 'R6',
    data: DATA,
    name: 'Có người không đồng ý chia sẻ',
    users: { ...base, P4: user(profile('M3', 0.08), false) },
    steps: [at(everyone, null)],
    why: 'P4 không đồng ý. Phải có tất cả các bạn đồng ý.',
  },
  {
    id: 'R7',
    data: DATA,
    name: 'Chưa chọn thì coi là không đồng ý',
    users: { ...base, P4: { profile: profile('M3', 0.08) } },
    steps: [at(everyone, null)],
    why: 'Chia sẻ mặc định là tắt.',
  },
  {
    id: 'R8',
    data: DATA,
    name: 'Có bạn chưa đo',
    users: { ...base, P4: user(null) },
    steps: [at(everyone, null)],
    why: 'P4 chưa có hồ sơ. Không được bỏ qua P4 rồi trả số của những người còn lại.',
  },
  {
    id: 'R9',
    data: DATA,
    name: 'Khác thiết bị',
    users: { ...base, P4: user(profile('M3', 0.08, { device: 'Laptop B' })) },
    steps: [at(everyone, null)],
    why: 'P4 đo trên máy khác nên không so được.',
  },
  {
    id: 'R10',
    data: DATA,
    name: 'Khác âm lượng máy',
    users: { ...base, P4: user(profile('M3', 0.08, { systemVolume: 60 })) },
    steps: [at(everyone, null)],
    why: 'P4 đo ở âm lượng máy 60%, những người khác 30%.',
  },
  {
    id: 'R11',
    data: DATA,
    name: 'Cùng tên mức nhưng khác mức phát thật',
    users: {
      P1: user(profile('M2', 0.04)),
      P2: user(profile('M1', 0.06)),
      P3: user(profile('M2', 0.08)),
      P4: user(profile('M3', 0.03)),
    },
    steps: [at(everyone, 1)],
    why: 'Mỗi người chỉnh mức vừa đủ nghe riêng, nên M1 của P2 vẫn to hơn M2 của P1. Chỉ P4 thấp hơn. So theo tên mức sẽ ra 2, là sai.',
  },
  {
    id: 'R12',
    data: DATA,
    name: 'Bớt người, đổi người rồi quay lại',
    users: base,
    steps: [at(everyone, 2), at(['P1', 'P2', 'P3'], null), at(['P1', 'P2', 'P3', 'P5'], 3), at(everyone, 2)],
    why: 'Con số tính lại theo từng phòng, còn hồ sơ giữ nguyên. Quay lại phòng đầu thì kết quả như cũ.',
  },
]

// ---------- So với chuông thường: verifyAgainstNormal ----------
// P1 là người đặt chuông. saved là mức đã lưu, normal là chuông thường.

export const normalCases = [
  {
    id: 5,
    data: DATA,
    name: 'P1 nghe kém hơn chuông thường',
    saved: { P1: 4, P2: 0, P3: 0 },
    normal: { P1: 5, P2: 5, P3: 5 },
    expected: { passed: false },
    why: 'P1 đạt 4/5 nhưng thấp hơn 5/5 với chuông thường.',
  },
  {
    id: 6,
    data: DATA,
    name: 'Các bạn không nghe ít hơn',
    saved: { P1: 5, P2: 3, P3: 2 },
    normal: { P1: 5, P2: 3, P3: 2 },
    expected: { passed: false },
    why: 'Tổng đều là 5 lượt. Bằng nhau thì chưa phải thấp hơn.',
  },
  {
    id: 7,
    data: DATA,
    name: 'P1 chỉ nghe 3/5',
    saved: { P1: 3, P2: 0, P3: 0 },
    normal: { P1: 3, P2: 5, P3: 5 },
    expected: { passed: false },
    why: 'Bằng chuông thường vẫn không đủ, vì mức tối thiểu là 4/5.',
  },
  {
    id: 8,
    data: DATA,
    name: 'Đạt cả ba điều kiện',
    saved: { P1: 5, P2: 1, P3: 0 },
    normal: { P1: 5, P2: 5, P3: 5 },
    expected: { passed: true },
    why: 'P1 nghe 5/5, không kém chuông thường. Tổng của các bạn giảm từ 10 xuống 1.',
  },
  {
    id: 9,
    data: DATA,
    name: 'Phòng 2 người',
    saved: { P1: 4, P2: 1 },
    normal: { P1: 4, P2: 3 },
    expected: { passed: true },
    why: 'Chỉ có một bạn cùng phòng. Tổng giảm từ 3 xuống 1.',
  },
  {
    id: 10,
    data: DATA,
    name: 'Phòng 4 người',
    saved: { P1: 5, P2: 0, P3: 0, P4: 3 },
    normal: { P1: 5, P2: 2, P3: 1, P4: 0 },
    expected: { passed: false },
    why: 'Tính đủ cả P4 thì hai tổng đều là 3. Bỏ sót P4 sẽ cho kết quả sai.',
  },
]
