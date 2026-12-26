// DỮ LIỆU GIẢ LẬP. Không phải số đo thật, không đưa vào README hay slide.
// Kiểu dữ liệu theo T-003 của Dũng: counts[mã mẫu][mã người], trials [{ turn, sampleId }], responses[mã người].

const DATA = 'giả lập'

const toTrials = (sampleIds) => sampleIds.map((sampleId, i) => ({ turn: i + 1, sampleId }))
const heard = (S800, S1200, S1800, S2400) => ({ S800, S1200, S1800, S2400 })
const profile = (savedSampleId, counts) => ({ savedSampleId, counts })
const tone = (id, gain = 0.1) => ({ id, freqHz: Number(id.slice(1)), gain })

const catalog = ['S800', 'S1200', 'S1800', 'S2400'].map((id) => tone(id))

// Số lượt nghe lấy từ dữ liệu mẫu của demo V3: P1 An, P2 Bình, P3 Chi, P4 Dũng.
const demoProfiles = {
  P1: profile('S800', heard(5, 4, 2, 3)),
  P2: profile('S1200', heard(3, 5, 4, 2)),
  P3: profile('S1800', heard(2, 3, 5, 4)),
  P4: profile('S2400', heard(4, 2, 3, 5)),
}

// ---------- Phần đếm: computeCounts ----------

const trials15 = toTrials(['B', 'A', 'C', 'A', 'B', 'C', 'C', 'A', 'B', 'A', 'C', 'B', 'A', 'B', 'C'])
const trials10 = toTrials(['NORMAL', 'B', 'B', 'NORMAL', 'NORMAL', 'B', 'NORMAL', 'B', 'B', 'NORMAL'])

export const countingCases = [
  {
    id: 'Đ1',
    data: DATA,
    name: '15 lượt, 3 mẫu',
    trials: trials15,
    responses: { P1: [1, 2, 4, 5, 7, 8, 9, 10, 12, 13, 14, 15] },
    expected: { A: { P1: 5 }, B: { P1: 5 }, C: { P1: 2 } },
    why: 'A ở lượt 2, 4, 8, 10, 13. B ở lượt 1, 5, 9, 12, 14. C chỉ nghe ở lượt 7 và 15.',
  },
  {
    id: 'Đ2',
    data: DATA,
    name: 'Không nghe thấy lượt nào',
    trials: trials15,
    responses: { P1: [] },
    expected: { A: { P1: 0 }, B: { P1: 0 }, C: { P1: 0 } },
    why: 'Vẫn là câu trả lời hợp lệ. Mỗi mẫu phải có số 0, không được thiếu.',
  },
  {
    id: 'Đ3',
    data: DATA,
    name: 'Thử trong phòng, 10 lượt',
    trials: trials10,
    responses: { P1: [1, 4, 5, 6, 7, 10] },
    expected: { B: { P1: 1 }, NORMAL: { P1: 5 } },
    why: 'Chuông thường ở lượt 1, 4, 5, 7, 10. B chỉ nghe ở lượt 6.',
  },
  {
    id: 'Đ4',
    data: DATA,
    name: 'Tự nghe, 20 lượt, 4 mẫu',
    trials: toTrials([
      'S1800', 'S800', 'S2400', 'S1200', 'S800', 'S2400', 'S1800', 'S1200', 'S1200', 'S800',
      'S2400', 'S1800', 'S800', 'S1200', 'S2400', 'S800', 'S1800', 'S2400', 'S1200', 'S1800',
    ]),
    responses: { P1: [2, 4, 5, 7, 8, 9, 10, 11, 13, 14, 15, 16, 18, 20] },
    expected: { S800: { P1: 5 }, S1200: { P1: 4 }, S1800: { P1: 2 }, S2400: { P1: 3 } },
    why: '800 Hz ở lượt 2, 5, 10, 13, 16. 1200 Hz nghe ở 4, 8, 9, 14. 1800 Hz nghe ở 7, 20. 2400 Hz nghe ở 11, 15, 18.',
  },
  {
    id: 'Đ5',
    data: DATA,
    name: 'Thử trong phòng, 4 người',
    trials: trials10,
    responses: { P1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], P2: [1, 5, 9], P3: [], P4: [10] },
    expected: { B: { P1: 5, P2: 1, P3: 0, P4: 0 }, NORMAL: { P1: 5, P2: 2, P3: 0, P4: 1 } },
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

// ---------- Gợi ý theo phòng: suggestForRoom ----------
// Mỗi bước là một trạng thái phòng. Các bước trong một ca dùng chung hồ sơ.

const room = (members, pending = []) => ({ members, pending })
const suggest = (suggestedSampleId, savedTotal, suggestedTotal) => ({ suggestedSampleId, savedTotal, suggestedTotal, missingIds: [] })
const keep = (savedTotal) => ({ suggestedSampleId: null, savedTotal, missingIds: [] })
const one = (userId, currentRoom, expected) => [{ userId, room: currentRoom, expected }]

export const roomCases = [
  {
    id: 'G1',
    data: DATA,
    name: 'P1 trong phòng đủ 4 người',
    profiles: demoProfiles,
    steps: one('P1', room(['P1', 'P2', 'P3', 'P4']), keep(9)),
    why: 'P1 nghe được 800 và 1200 Hz từ 4/5. Tổng ba bạn là 9 ở 800 Hz, 10 ở 1200 Hz, nên không gợi ý đổi.',
  },
  {
    id: 'G2',
    data: DATA,
    name: 'Bớt P2',
    profiles: demoProfiles,
    steps: one('P1', room(['P1', 'P3', 'P4']), suggest('S1200', 6, 5)),
    why: 'P3 và P4 nghe 800 Hz 2+4=6 lượt, nghe 1200 Hz 3+2=5 lượt.',
  },
  {
    id: 'G3',
    data: DATA,
    name: 'Phòng còn P1 và P4',
    profiles: demoProfiles,
    steps: one('P1', room(['P1', 'P4']), suggest('S1200', 4, 2)),
    why: 'P4 nghe 800 Hz 4 lượt, nghe 1200 Hz 2 lượt.',
  },
  {
    id: 'G4',
    data: DATA,
    name: 'P2 trong phòng với P1',
    profiles: demoProfiles,
    steps: one('P2', room(['P1', 'P2']), suggest('S1800', 4, 2)),
    why: 'P2 nghe được 1200 và 1800 Hz từ 4/5. P1 nghe 1200 Hz 4 lượt, nghe 1800 Hz 2 lượt.',
  },
  {
    id: 'G5',
    data: DATA,
    name: 'Người được mời chưa tham gia',
    profiles: demoProfiles,
    steps: one('P1', room(['P1', 'P3', 'P4'], ['P2', 'P5']), suggest('S1200', 6, 5)),
    why: 'P2 và P5 mới được mời. Nếu tính cả P2 thì sẽ giữ 800 Hz, là sai. P5 chưa có hồ sơ nhưng chưa vào phòng nên cũng không báo thiếu.',
  },
  {
    id: 'G6',
    data: DATA,
    name: 'Phòng một mình',
    profiles: demoProfiles,
    steps: one('P1', room(['P1']), { suggestedSampleId: null, missingIds: [] }),
    why: 'Không có bạn cùng phòng để so sánh.',
  },
  {
    id: 'G7',
    data: DATA,
    name: 'Không mẫu nào từ 4/5',
    profiles: { ...demoProfiles, P1: profile('S800', heard(3, 2, 1, 3)) },
    steps: one('P1', room(['P1', 'P2']), { suggestedSampleId: null, missingIds: [] }),
    why: 'P1 nghe nhiều nhất 3/5. P2 nghe 2400 Hz ít hơn 800 Hz, nhưng P1 không nghe đủ rõ nên không gợi ý.',
  },
  {
    id: 'G8',
    data: DATA,
    name: 'Thành viên thiếu hồ sơ',
    profiles: demoProfiles,
    steps: one('P1', room(['P1', 'P4', 'P5']), { missingIds: ['P5'] }),
    why: 'P5 đã vào phòng nhưng chưa có hồ sơ. Phải báo thiếu P5, không được coi như P5 nghe 0 lượt.',
  },
  {
    id: 'G9',
    data: DATA,
    name: 'Bớt người, đổi phòng rồi quay lại',
    profiles: demoProfiles,
    steps: [
      { userId: 'P1', room: room(['P1', 'P2', 'P3', 'P4']), expected: keep(9) },
      { userId: 'P1', room: room(['P1', 'P3', 'P4']), expected: suggest('S1200', 6, 5) },
      { userId: 'P1', room: room(['P1', 'P4']), expected: suggest('S1200', 4, 2) },
      { userId: 'P1', room: room(['P2', 'P1']), expected: keep(3) },
      { userId: 'P1', room: room(['P1', 'P2', 'P3', 'P4']), expected: keep(9) },
    ],
    why: 'Gợi ý tính lại theo từng phòng, còn âm đã lưu của P1 luôn là 800 Hz. Quay lại phòng đầu thì kết quả như cũ.',
  },
  {
    id: 'G10',
    data: DATA,
    name: 'Mẫu khác chỉ bằng âm đang dùng',
    profiles: {
      P1: profile('S1200', heard(5, 4, 0, 0)),
      P2: profile('S800', heard(2, 2, 0, 0)),
    },
    steps: one('P1', room(['P1', 'P2']), keep(2)),
    why: 'P2 nghe cả hai mẫu 2 lượt. Chỉ gợi ý khi thấp hơn âm đang dùng, bằng nhau thì không.',
  },
]

// ---------- Bốn mức xử lý hòa: selectBestSound và suggestForRoom ----------
// P1 đang lưu 2400 Hz với tổng 10 lượt. Hai mẫu 800 và 1200 Hz hòa nhau ở tổng 2 lượt.
// Ở mỗi ca, 1200 Hz thắng đúng nhờ mức đang kiểm tra. 1800 Hz có tổng 0 nhưng P1 không nghe rõ.

const tied = ({ at800, at1200 }) => ({
  P1: profile('S2400', heard(at800[0], at1200[0], 1, 5)),
  P2: profile('S2400', heard(at800[1], at1200[1], 0, 5)),
  P3: profile('S2400', heard(at800[2], at1200[2], 0, 5)),
})
const tieCase = (level, rest) => ({
  id: `H${level}`,
  data: DATA,
  steps: one('P1', room(['P1', 'P2', 'P3']), suggest('S1200', 10, 2)),
  tie: { candidateSampleId: 'S1200', tieBreakStep: level },
  ...rest,
})

export const tieCases = [
  tieCase(1, {
    name: 'Hòa mức 1: P1 nghe nhiều hơn',
    profiles: tied({ at800: [4, 1, 1], at1200: [5, 2, 0] }),
    soundCatalog: [tone('S800', 0.1), tone('S1200', 0.2), tone('S1800'), tone('S2400')],
    why: 'P1 nghe 1200 Hz 5 lượt, nghe 800 Hz 4 lượt.',
  }),
  tieCase(2, {
    name: 'Hòa mức 2: bạn nghe rõ nhất nghe ít hơn',
    profiles: tied({ at800: [5, 2, 0], at1200: [5, 1, 1] }),
    soundCatalog: [tone('S800', 0.1), tone('S1200', 0.2), tone('S1800'), tone('S2400')],
    why: 'P1 nghe bằng nhau. Bạn nghe rõ nhất nghe 800 Hz 2 lượt, nghe 1200 Hz chỉ 1 lượt.',
  }),
  tieCase(3, {
    name: 'Hòa mức 3: độ lớn nhỏ hơn',
    profiles: tied({ at800: [5, 1, 1], at1200: [5, 1, 1] }),
    soundCatalog: [tone('S800', 0.2), tone('S1200', 0.1), tone('S1800'), tone('S2400')],
    why: 'Số lượt giống hệt nhau. 1200 Hz phát ở độ lớn 0.1, nhỏ hơn 0.2 của 800 Hz.',
  }),
  tieCase(4, {
    name: 'Hòa mức 4: đứng trước trong danh sách',
    profiles: tied({ at800: [5, 1, 1], at1200: [5, 1, 1] }),
    soundCatalog: [tone('S2400'), tone('S1200'), tone('S800'), tone('S1800')],
    why: 'Mọi thứ đều bằng nhau. Danh sách của ca này xếp 1200 Hz trước 800 Hz.',
  }),
]

export const defaultCatalog = catalog
