# Bộ ca kiểm tra luật chọn âm

Mọi số trong thư mục này là **giả lập**, không phải số đo thật.

Chạy từ thư mục gốc của repo, không cần cài thêm gì:

```
node tests/chon-am/run.mjs
```

| Mã thoát | Nghĩa |
|---|---|
| 0 | Hàm của sản phẩm đạt tất cả các ca |
| 1 | Có ca không đạt |
| 2 | Chưa nối đủ với sản phẩm, chưa kết luận được |

Phần 1 của kết quả chạy `ham-mau.mjs`, chỉ để kiểm tra chính bộ ca. Kết quả của sản phẩm nằm ở phần 2.

## Dũng nối hàm vào đâu

Chỉ sửa `ket-noi.mjs`. Có hàm nào thì nối hàm đó, hàm chưa có để `null`. Ví dụ (đổi đường dẫn theo file thật):

```js
export { countHeard, selectTone } from '../../src/logic/selection.js'
export const verifyTone = null
```

Hàm của bạn có tên hoặc kiểu dữ liệu khác thì bọc lại trong `ket-noi.mjs`, không cần đổi code sản phẩm. File được nối phải chạy được bằng Node: không có JSX, không dùng `window` hay `localStorage` ngay khi import.

## Đầu vào và kết quả trả về

`countHeard`: đếm cho một người.

```js
countHeard({ schedule: ['B', 'A', 'C', ...], heard: [1, 4, 7] })
// => { A: 1, B: 1, C: 0 }
```

- Vị trí đầu tiên trong `schedule` là lượt 1. `heard` là số lượt, đếm từ 1, có thể rỗng.
- Mẫu không ai nghe thấy vẫn phải có số 0.
- Vòng kiểm tra lại dùng `'normal'` cho chuông thường.

`selectTone`: chọn âm sau vòng thử.

```js
selectTone({
  ownerId: 'P1', // người đặt chuông
  tones: [{ id: 'A', gain: 0.1 }, { id: 'B', gain: 0.1 }, { id: 'C', gain: 0.1 }],
  counts: { A: { P1: 5, P2: 5, P3: 4 }, B: { P1: 5, P2: 1, P3: 0 }, C: { P1: 2, P2: 0, P3: 0 } },
})
// => { toneId: 'B' }, hoặc { toneId: null } khi không có âm phù hợp
```

`verifyTone`: kiểm tra lại âm đã chọn với chuông thường.

```js
verifyTone({
  ownerId: 'P1',
  selected: { P1: 5, P2: 1, P3: 0 },
  normal: { P1: 5, P2: 5, P3: 5 },
})
// => { keep: true }, hoặc { keep: false } để giữ chuông thường
```

Trả thêm trường khác, như `reason`, vẫn được. Bộ ca không kiểm tra câu lý do, nhưng ứng dụng cần hiện lý do khi giữ chuông thường.

## Các ca

Số viết theo thứ tự P1, P2, P3. P1 là người đặt chuông.

| Ca | Vòng thử | Kiểm tra lại (âm chọn / chuông thường) | Kết quả đúng | Nếu không đạt, xem lại |
|---|---|---|---|---|
| 1 | A 5,5,4; B 5,1,0; C 2,0,0 | 5,1,0 / 5,5,5 | Âm B | Chọn mẫu có tổng của hai bạn thấp nhất |
| 2 | A 3,0,0; B 2,1,0; C 0,0,0 | Không chạy | Chuông thường | Mức lọc 4/5 |
| 3 | A 4,1,1; B 5,2,0; C 1,0,0 | 5,1,0 / 5,5,5 | Âm B | Hòa tổng: P1 nghe nhiều hơn thì thắng |
| 4 | A 5,2,0; B 5,1,1; C 1,0,0 | 5,1,1 / 5,5,5 | Âm B | Vẫn hòa: xét bạn cùng phòng nghe nhiều nhất |
| 5 | A 5,5,4; B 5,1,0; C 2,0,0 | 4,0,0 / 5,5,5 | Chuông thường | P1 không được nghe kém hơn chuông thường |
| 6 | A 5,5,4; B 5,1,0; C 2,0,0 | 5,3,2 / 5,3,2 | Chuông thường | Tổng của hai bạn phải thấp hơn hẳn, bằng là không đạt |
| 7 | A 5,5,4; B 5,1,0; C 2,0,0 | 3,0,0 / 3,5,5 | Chuông thường | P1 vẫn phải đạt 4/5 khi kiểm tra lại |

Có thêm 3 ca đếm: Đ1 (15 lượt), Đ2 (không nghe thấy lượt nào), Đ3 (10 lượt kiểm tra lại).

Chưa có ca cho hai mức xử lý hòa cuối cùng: độ lớn nhỏ hơn, rồi mẫu đứng trước trong danh sách.
