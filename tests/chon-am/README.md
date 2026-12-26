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
export { computeUserCounts, selectBestSound, computeRoomRecommendation } from '../../src/logic/selection.js'
export const verifyAgainstNormal = null
export const computeCounts = null
```

Hàm có tên hoặc kiểu dữ liệu khác thì bọc lại trong `ket-noi.mjs`. File được nối phải chạy được bằng Node: không có JSX, không dùng `window` hay `localStorage` ngay khi import.

Tên và tham số theo `docs/T-003-data-schema.md`, bản `3.0-profile`. Bộ ca chỉ kiểm tra các trường ghi ở đây, trả thêm trường khác vẫn được.

| Hàm | Trường được kiểm tra |
|---|---|
| `computeUserCounts(trials, heardTurns, freqList)` | Số lượt của từng tần số, kể cả số 0 |
| `selectBestSound(countsBySample, setterId, soundCatalog)` | `candidateSampleId` (như `'F1200'`), `tieBreakStep` |
| `computeRoomRecommendation(store, { roomId, userId })` | `recommendedToneHz`, `peerTotalScore`, `missingProfilePeerIds`. Thêm `comparedPeerIds` ở G5, G8, `peerMaxTotal` ở G8, `fallbackToNormal` ở G7 |
| `verifyAgainstNormal(verifCounts, candidateId, setterId)` | `passed`, `finalSoundId` (theo T-003 bản đầu, bản mới không ghi kết quả trả về) |
| `computeCounts(trials, responses, participants)` | Bảng đếm khi thử trong phòng (theo T-003 bản đầu, bản mới chưa có) |

Ba điều cần nhớ khi viết:

- `soundCatalog` có cả `NORMAL`, nhưng bảng đếm để chọn âm thì không có. Phải bỏ `NORMAL` ra khi chọn.
- Không gợi ý đổi thì `recommendedToneHz` là âm đang lưu hoặc `null`, cách nào cũng đạt.
- `computeRoomRecommendation` không được sửa `store.users` hay `store.rooms`. Bộ ca so lại hồ sơ, âm đã lưu và báo thức sau mỗi lần gọi.

## Các điểm còn hở trong T-003

1. **Thử trong phòng chưa chứa đủ 10 lượt.** `roomTrials` chỉ lưu có hoặc không cho một lần phát. Để so với chuông thường cần 5 lượt âm đã lưu xen 5 lượt chuông thường: danh sách `trials` đã xáo trộn, các lượt nghe thấy của từng người kể cả người đặt chuông, và một hàm đếm. Ca Đ3 và Đ5 đang chờ hàm này.
2. **Trùng khóa với demo.** Demo và ứng dụng cùng dùng `sona.profiles.v3` nhưng khác cấu trúc. Demo coi `users` là mảng, nên mở cùng địa chỉ với ứng dụng thì sẽ lỗi khi đọc. Cần đổi khóa của ứng dụng.
3. **Thiếu luật "chỉ gợi ý khi thấp hơn âm đang lưu".** Làm đúng theo quy tắc hòa trong T-003 thì ca G10 không đạt: tổng bằng nhau mà vẫn gợi ý đổi.
4. **Thiếu tổng của âm đang lưu.** Kết quả gợi ý chỉ có `peerTotalScore` của âm được chọn. Giao diện cần cả hai số để ghi "5 thay vì 6" hoặc "chênh ít".

## Các ca

### Đếm

Đ1 (15 lượt tự nghe), Đ2 (không nghe thấy lượt nào), Đ4 (20 lượt tự nghe), Đ3 (10 lượt trong phòng), Đ5 (10 lượt, 4 người).

### Gợi ý theo phòng

Hồ sơ mẫu, theo thứ tự 800, 1200, 1800, 2400 Hz: P1 5,4,2,3 (lưu 800). P2 3,5,4,2 (lưu 1200). P3 2,3,5,4 (lưu 1800). P4 4,2,3,5 (lưu 2400). P5 chưa có hồ sơ.

| Ca | Tình huống | Kết quả đúng |
|---|---|---|
| G1 | P1 trong phòng đủ 4 người | Không gợi ý đổi, tổng đang là 9 |
| G2 | P1, còn P3 và P4 | 1200 Hz, tổng 5 thay vì 6 |
| G3 | P1, còn P4 | 1200 Hz, tổng 2 thay vì 4 |
| G4 | P2, phòng có P1 | 1800 Hz, tổng 2 thay vì 4 |
| G5 | Như G2, thêm P2 chưa nhận lời mời và P5 đã từ chối | Như G2, không báo thiếu |
| G6 | Phòng một mình | Không gợi ý đổi |
| G7 | P1 không nghe mẫu nào từ 4/5 | Không gợi ý đổi, `fallbackToNormal: true` |
| G8 | P5 đã tham gia nhưng chưa có hồ sơ | Vẫn gợi ý theo P4 (tổng 2/5), ghi chưa tính P5. Khi chỉ còn P5 thì không gợi ý đổi |
| G9 | Bớt người, đổi phòng rồi quay lại | Gợi ý đổi theo phòng, âm đã lưu giữ nguyên |
| G10 | Mẫu khác chỉ bằng âm đang dùng | Không gợi ý đổi |

### Xử lý hòa

Mỗi ca chạy qua cả `selectBestSound` và `computeRoomRecommendation`.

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
