// DỮ LIỆU GIẢ LẬP. Không phải số đo thật, không đưa vào README hay slide.
// P1 là người đặt chuông, P2 và P3 là bạn cùng phòng.
// expected.selected: âm chọn được sau vòng thử (null là không có âm phù hợp).
// expected.final: âm dùng sau khi kiểm tra lại ('normal' là chuông thường).

const DATA = 'giả lập'
const people = (P1, P2, P3) => ({ P1, P2, P3 })

const round1 = {
  A: people(5, 5, 4),
  B: people(5, 1, 0),
  C: people(2, 0, 0),
}

export const selectionCases = [
  {
    id: 1,
    data: DATA,
    name: 'Ví dụ cơ bản',
    counts: round1,
    recheck: { selected: people(5, 1, 0), normal: people(5, 5, 5) },
    expected: { selected: 'B', final: 'B' },
    why: 'A và B đều đạt 4/5 với P1. Hai bạn nghe B 1 lượt, nghe A 9 lượt. Kiểm tra lại đạt cả ba điều kiện.',
  },
  {
    id: 2,
    data: DATA,
    name: 'Không mẫu nào đạt',
    counts: { A: people(3, 0, 0), B: people(2, 1, 0), C: people(0, 0, 0) },
    recheck: null,
    expected: { selected: null, final: 'normal' },
    why: 'P1 nghe nhiều nhất là 3/5, dưới mức 4/5, nên không chạy kiểm tra lại.',
  },
  {
    id: 3,
    data: DATA,
    name: 'Hòa tổng, P1 nghe khác nhau',
    counts: { A: people(4, 1, 1), B: people(5, 2, 0), C: people(1, 0, 0) },
    recheck: { selected: people(5, 1, 0), normal: people(5, 5, 5) },
    expected: { selected: 'B', final: 'B' },
    why: 'Hai bạn đều nghe A và B tổng 2 lượt. P1 nghe B 5 lượt, nhiều hơn A 4 lượt.',
  },
  {
    id: 4,
    data: DATA,
    name: 'Hòa tổng, P1 nghe bằng nhau',
    counts: { A: people(5, 2, 0), B: people(5, 1, 1), C: people(1, 0, 0) },
    recheck: { selected: people(5, 1, 1), normal: people(5, 5, 5) },
    expected: { selected: 'B', final: 'B' },
    why: 'Tổng và số lượt của P1 đều hòa. Bạn nghe rõ nhất nghe A 2 lượt, nghe B chỉ 1 lượt.',
  },
  {
    id: 5,
    data: DATA,
    name: 'P1 nghe kém hơn chuông thường',
    counts: round1,
    recheck: { selected: people(4, 0, 0), normal: people(5, 5, 5) },
    expected: { selected: 'B', final: 'normal' },
    why: 'P1 đạt 4/5 với B, nhưng thấp hơn 5/5 với chuông thường.',
  },
  {
    id: 6,
    data: DATA,
    name: 'Hai bạn không nghe ít hơn',
    counts: round1,
    recheck: { selected: people(5, 3, 2), normal: people(5, 3, 2) },
    expected: { selected: 'B', final: 'normal' },
    why: 'Hai bạn nghe B và chuông thường đều tổng 5 lượt. Bằng nhau thì chưa phải thấp hơn.',
  },
  {
    id: 7,
    data: DATA,
    name: 'P1 tụt dưới 4/5 khi kiểm tra lại',
    counts: round1,
    recheck: { selected: people(3, 0, 0), normal: people(3, 5, 5) },
    expected: { selected: 'B', final: 'normal' },
    why: 'P1 chỉ nghe B 3/5. Bằng chuông thường vẫn không đủ, vì mức tối thiểu là 4/5.',
  },
]

// Vị trí đầu tiên trong schedule là lượt 1.
const schedule15 = ['B', 'A', 'C', 'A', 'B', 'C', 'C', 'A', 'B', 'A', 'C', 'B', 'A', 'B', 'C']
const schedule10 = ['normal', 'B', 'B', 'normal', 'normal', 'B', 'normal', 'B', 'B', 'normal']

export const countingCases = [
  {
    id: 'Đ1',
    data: DATA,
    name: 'Vòng thử 15 lượt',
    schedule: schedule15,
    heard: [1, 2, 4, 5, 7, 8, 9, 10, 12, 13, 14, 15],
    expected: { A: 5, B: 5, C: 2 },
    why: 'A ở lượt 2, 4, 8, 10, 13. B ở lượt 1, 5, 9, 12, 14. C chỉ nghe ở lượt 7 và 15.',
  },
  {
    id: 'Đ2',
    data: DATA,
    name: 'Không nghe thấy lượt nào',
    schedule: schedule15,
    heard: [],
    expected: { A: 0, B: 0, C: 0 },
    why: 'Vẫn là câu trả lời hợp lệ. Mỗi mẫu phải có số 0, không được thiếu.',
  },
  {
    id: 'Đ3',
    data: DATA,
    name: 'Kiểm tra lại 10 lượt',
    schedule: schedule10,
    heard: [1, 4, 5, 6, 7, 10],
    expected: { B: 1, normal: 5 },
    why: 'Chuông thường ở lượt 1, 4, 5, 7, 10. B chỉ nghe ở lượt 6.',
  },
]
