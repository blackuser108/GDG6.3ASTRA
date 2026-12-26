# Bộ ca kiểm tra Sona, bản mức phát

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

## Nối hàm của sản phẩm

Chỉ sửa `ket-noi.mjs`. Có hàm nào thì nối hàm đó, hàm chưa có để `null`. Tên hàm dưới đây là tên của bộ ca. Sản phẩm đặt tên hoặc kiểu dữ liệu khác thì chuyển đổi trong `ket-noi.mjs`, ví dụ (tên bên sản phẩm chỉ là giả định):

```js
import { startLevel } from '../../src/logic/levels.js'

export const findStartLevel = ({ counts, silentHeard }) => {
  const result = startLevel([counts.M1, counts.M2, counts.M3, counts.M4], silentHeard)
  return { level: result.level, status: result.status }
}
```

Chỉ đổi tên và kiểu dữ liệu ở đây. Đừng tính lại kết quả hay bỏ bớt trường mà sản phẩm trả về, nếu không bộ ca sẽ che mất lỗi. File được nối phải chạy được bằng Node: không có JSX, không dùng `window` hay `localStorage` ngay khi import.

| Hàm | Đầu vào | Trả về |
|---|---|---|
| `countSelfTest` | `{ trials: [{ turn, level }], heardTurns }`, `level` là `'M1'` đến `'M4'` hoặc `'SILENT'` | `{ counts: { M1, M2, M3, M4 }, silentHeard }` |
| `findStartLevel` | `{ counts, silentHeard }` | `{ level, status }`, `level` là `null` khi không đạt hoặc không tính |
| `countPeersAtOrBelow` | `{ userId, room: { members, pending }, users }` | `{ count }`, `count` là `null` khi không được hiện số |
| `countRoomTrial` | `{ trials: [{ turn, sampleId }], responses }`, `sampleId` là `'SAVED'` hoặc `'NORMAL'` | `{ SAVED: { P1, ... }, NORMAL: { P1, ... } }` |
| `verifyAgainstNormal` | `{ saved, normal, setterId }` | `{ passed }` |

Các giá trị của `status`:

| `status` | Nghĩa |
|---|---|
| `ok` | Tìm được mức bắt đầu |
| `at-min` | Ra M1, chưa tìm được mức nhỏ nhất, mời giảm rồi thử lại |
| `uneven` | Ra kết quả nhưng không đều, khuyên thử lại |
| `none` | Không đạt, mời tăng rồi thử lại, không lưu |
| `invalid` | Nghe cả 2 lượt im lặng, không tính, không lưu |

Mỗi người trong `users` có dạng:

```js
{ share: true, profile: { level: 'M2', gain: 0.04, device: 'Laptop A', systemVolume: 30 } }
```

Người chưa đo có `profile: null`. Không có `share` thì coi là không đồng ý.

**So theo `gain`, không so theo tên mức.** Mỗi người chỉnh mức vừa đủ nghe riêng rồi mới chia thành M1 đến M4, nên M1 của người này có thể to hơn M2 của người kia. Hồ sơ vì vậy cần lưu cả mức phát thật. Ca R11 kiểm tra điều này.

`countPeersAtOrBelow` chỉ được trả số người. Bộ ca báo không đạt nếu kết quả có mã của bạn cùng phòng hoặc có danh sách, bảng số bên trong, hay nếu hồ sơ bị sửa.

## Các ca

### Đếm

Đ1, Đ2, Đ4: tự nghe 22 lượt, trong đó Đ2 không nghe thấy lượt nào, Đ4 đánh dấu 1 lượt im lặng. Đ3, Đ5: thử trong phòng 10 lượt, với 1 và 4 người.

### Mức bắt đầu

Số lượt nghe thấy theo thứ tự M1, M2, M3, M4.

| Ca | Số lượt | Lượt im lặng đã nghe | Kết quả đúng |
|---|---|---|---|
| L1 | 0,3,5,5 | 0 | M3 |
| L2 | 4,5,5,5 | 0 | M1, chưa tìm được mức nhỏ nhất |
| L3 | 0,0,2,3 | 0 | Không đạt |
| L4 | 0,4,5,3 | 0 | Không đạt, vì M4 không đạt |
| L5 | 4,2,5,5 | 0 | M3, không đều |
| L6 | 0,1,3,4 | 0 | M4 |
| L7 | 0,3,5,5 | 1 | M3 |
| L8 | 0,3,5,5 | 2 | Không tính |

### Phòng

P1 là người xem. Trong R1, P2 thấp hơn P1, P3 bằng P1, P4 cao hơn P1.

| Ca | Tình huống | Kết quả đúng |
|---|---|---|
| R1 | Đủ điều kiện, 3 bạn | 2 bạn |
| R2 | Đủ điều kiện, ai cũng cao hơn P1 | 0 bạn |
| R3 | Chỉ có 2 bạn | Không hiện số |
| R4 | 2 bạn, người thứ ba chưa nhận lời mời | Không hiện số |
| R5 | 3 bạn, thêm một người được mời có mức thấp | 2 bạn |
| R6 | Có người không đồng ý chia sẻ | Không hiện số |
| R7 | Có người chưa chọn chia sẻ hay không | Không hiện số |
| R8 | Có bạn chưa đo | Không hiện số |
| R9 | Khác thiết bị | Không hiện số |
| R10 | Khác âm lượng máy | Không hiện số |
| R11 | Cùng tên mức nhưng khác mức phát thật | 1 bạn |
| R12 | Bớt người, đổi người rồi quay lại | 2 bạn, không hiện số, 3 bạn, 2 bạn |

### So với chuông thường

Số viết theo thứ tự P1, P2, P3, P4. P1 là người đặt chuông.

| Ca | Mức đã lưu / chuông thường | Kết quả đúng | Lý do |
|---|---|---|---|
| 5 | 4,0,0 / 5,5,5 | Không đạt | P1 nghe kém hơn chuông thường |
| 6 | 5,3,2 / 5,3,2 | Không đạt | Tổng bằng nhau, chưa thấp hơn |
| 7 | 3,0,0 / 3,5,5 | Không đạt | P1 dưới 4/5 |
| 8 | 5,1,0 / 5,5,5 | Đạt | Đủ cả ba điều kiện |
| 9 | 4,1 / 4,3 | Đạt | Phòng 2 người |
| 10 | 5,0,0,3 / 5,2,1,0 | Không đạt | Phòng 4 người, tổng đều là 3 |

Không đạt thì ứng dụng khuyên tăng một mức hoặc dùng chuông thường, không tự đổi.

## Chưa kiểm tra được ở đây

- Giữ hồ sơ cũ khi kết quả không đạt hoặc không tính: nằm ở phần lưu dữ liệu, cần thử trong ứng dụng.
- Chuông to dần, tự dừng sau 60 giây.
- Câu báo lý do khi không hiện số.
