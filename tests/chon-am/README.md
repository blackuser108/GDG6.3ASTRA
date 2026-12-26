# Bộ ca kiểm tra Sona V3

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

Chỉ sửa `ket-noi.mjs`. Có hàm nào thì nối hàm đó, hàm chưa có để `null`. Ví dụ (đổi đường dẫn theo file thật):

```js
export { computeCounts, selectBestSound } from '../../src/logic/selection.js'
export const verifyAgainstNormal = null
export const suggestForRoom = null
```

Hàm có tên hoặc kiểu dữ liệu khác thì bọc lại trong `ket-noi.mjs`. File được nối phải chạy được bằng Node: không có JSX, không dùng `window` hay `localStorage` ngay khi import.

### Ba hàm đã có trong T-003

Bộ ca gọi đúng tên và tham số trong T-003, và chỉ kiểm tra các trường ghi ở đây.

| Hàm | Trường được kiểm tra |
|---|---|
| `computeCounts(trials, responses, participants)` | Toàn bộ bảng đếm, kể cả số 0 |
| `selectBestSound(counts, setterId, soundCatalog)` | `candidateSampleId`, `tieBreakStep` |
| `verifyAgainstNormal(verifCounts, candidateId, setterId)` | `passed`, `finalSoundId` |

### Một hàm mới cho V3: `suggestForRoom`

```js
suggestForRoom({
  userId: 'P1',
  room: { members: ['P1', 'P3', 'P4'], pending: ['P2'] }, // pending: được mời, chưa tham gia
  profiles: {
    P1: { savedSampleId: 'S800', counts: { S800: 5, S1200: 4, S1800: 2, S2400: 3 } },
    // P2, P3, P4 tương tự. Người chưa có hồ sơ thì không có khóa ở đây.
  },
  soundCatalog: [{ id: 'S800', freqHz: 800, gain: 0.1 }, /* ... */],
})
// => { suggestedSampleId: 'S1200', savedTotal: 6, suggestedTotal: 5, missingIds: [] }
```

- `suggestedSampleId` là `null` khi không có gợi ý. `savedTotal` và `suggestedTotal` là tổng lượt nghe của các bạn đã tham gia.
- `missingIds` là các thành viên đã tham gia nhưng chưa có hồ sơ.
- Không được sửa `profiles` hay `room`. Bộ ca so lại dữ liệu sau mỗi lần gọi.
- Trả thêm trường khác, như `reason`, vẫn được.

## T-003 cần đổi gì để hợp V3

| T-003 hiện tại | V3 cần |
|---|---|
| `participants` đúng 3 mã | Phòng từ 1 người trở lên. Tách `members` và `pending` |
| 3 mẫu 1000, 4000, 10000 Hz, 15 lượt | 4 mẫu 800, 1200, 1800, 2400 Hz, 20 lượt |
| Một phiên `sona_session_v1` chứa tất cả | Tách hồ sơ theo người, danh sách phòng và phòng hiện tại. Dùng khóa mới, khác khóa `sona.profiles.v3` của demo |
| Vòng nghe thử chờ cả 3 người nhập | Mỗi người tự nghe và lưu một mình. Hồ sơ cần thêm thiết bị, mức phát, ngày thử, âm đã lưu |
| `counts[mẫu][người]` nằm trong phiên | Lấy từ hồ sơ của các thành viên đã tham gia, tính lại mỗi khi phòng đổi |
| Đổi bạn cùng phòng thì gọi `clearSession()` | Hồ sơ phải còn nguyên khi thêm, bớt người hoặc đổi phòng |
| Vòng kiểm tra lại dùng `candidateSampleId` | Dùng âm đã lưu của người đặt chuông, với 2 đến 4 người |
| `activeSoundId` tự chuyển sang `NORMAL` khi không đạt | V3 không tự đổi âm đã lưu hay báo thức đã hẹn. Kết quả thử chỉ nên là lời khuyên |

Ngoài ra, `targetTimestamp` trong JSON mẫu là 05:30 ngày 26/12, trước giờ đo 11:35 cùng ngày. Với `isTomorrow: true` thì phải là 05:30 ngày 27/12.

Mã mẫu `S800`, `S1200`, `S1800`, `S2400` là đề xuất. Đừng dùng khóa chỉ có số như `'800'`, vì JavaScript tự xếp lại thứ tự các khóa đó.

## Các ca

### Gợi ý theo phòng

Hồ sơ mẫu, theo thứ tự 800, 1200, 1800, 2400 Hz: P1 5,4,2,3 (lưu 800). P2 3,5,4,2 (lưu 1200). P3 2,3,5,4 (lưu 1800). P4 4,2,3,5 (lưu 2400).

| Ca | Tình huống | Kết quả đúng |
|---|---|---|
| G1 | P1 trong phòng đủ 4 người | Không gợi ý, tổng đang là 9 |
| G2 | P1, còn P3 và P4 | 1200 Hz, tổng 5 thay vì 6 |
| G3 | P1, còn P4 | 1200 Hz, tổng 2 thay vì 4 |
| G4 | P2, phòng có P1 | 1800 Hz, tổng 2 thay vì 4 |
| G5 | Như G2, thêm P2 và P5 được mời nhưng chưa tham gia | Như G2, không báo thiếu |
| G6 | Phòng một mình | Không gợi ý |
| G7 | P1 không nghe mẫu nào từ 4/5 | Không gợi ý |
| G8 | P5 đã tham gia nhưng chưa có hồ sơ | Báo thiếu P5 |
| G9 | Bớt người, đổi phòng rồi quay lại | Gợi ý đổi theo phòng, âm đã lưu giữ nguyên |
| G10 | Mẫu khác chỉ bằng âm đang dùng | Không gợi ý |

G8 chỉ kiểm tra việc báo thiếu. Có hiện gợi ý từ những người còn lại hay không thì nhóm chưa chốt.

### Xử lý hòa

Mỗi ca chạy qua cả `selectBestSound` và `suggestForRoom`.

| Ca | Mức quyết định |
|---|---|
| H1 | Người đặt chuông nghe nhiều hơn |
| H2 | Bạn nghe rõ nhất nghe ít hơn |
| H3 | Độ lớn nhỏ hơn |
| H4 | Đứng trước trong `soundCatalog` |

### So với chuông thường

Số viết theo thứ tự P1, P2, P3, P4. P1 là người đặt chuông.

| Ca | Âm đã lưu / chuông thường | Kết quả đúng | Lý do |
|---|---|---|---|
| 5 | 4,0,0 / 5,5,5 | Chuông thường | P1 nghe kém hơn chuông thường |
| 6 | 5,3,2 / 5,3,2 | Chuông thường | Tổng bằng nhau, chưa thấp hơn |
| 7 | 3,0,0 / 3,5,5 | Chuông thường | P1 dưới 4/5 |
| 8 | 5,1,0 / 5,5,5 | Giữ âm đã lưu | Đạt cả ba điều kiện |
| 9 | 4,1 / 4,3 | Giữ âm đã lưu | Phòng 2 người |
| 10 | 5,0,0,3 / 5,2,1,0 | Chuông thường | Phòng 4 người, tổng đều là 3 |

### Phần đếm

Đ1 (15 lượt), Đ2 (không nghe thấy lượt nào), Đ3 (10 lượt trong phòng), Đ4 (20 lượt tự nghe), Đ5 (10 lượt, 4 người).
