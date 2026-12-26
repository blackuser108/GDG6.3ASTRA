# Ma trận đối chiếu kiểm chứng luật Sona V3 (Bộ C · C1)

> **CẢNH BÁO DỮ LIỆU:** Toàn bộ bảng số liệu trong tài liệu này và trong `fixtures.mjs` là **DỮ LIỆU GIẢ LẬP (FIXTURE) — KHÔNG PHẢI SỐ ĐO THẬT**. Không dùng làm kết quả thực nghiệm trên người dùng.

## 1. Mốc nguồn & đối chiếu (chỉ đọc qua `git show`, không merge)

| Vai trò | Tham chiếu / SHA | Nội dung |
|---|---|---|
| Bộ ca tần số gốc (25 ca) | `origin/son/ca-kiem-tra` @ `5d259d8` | 5 ca đếm (`Đ1, Đ2, Đ4, Đ3, Đ5`) + 6 đối chứng chuông thường (`5..10`) + 10 gợi ý phòng (`G1..G10`) + 4 xử lý hòa (`H1..H4`), schema T-003 `3.0-profile` |
| Bản mới nhất trên nhánh Sơn | `origin/son/ca-kiem-tra` @ `88505bd` | Đã đổi sang **31 ca mức phát** (Phase 1D); chưa nối `main` vì `sona/domain.mjs` vẫn chạy theo trục tần số |
| Baseline đang kiểm | `feat/sona-evidence` @ `4b74c7d` | `sona/domain.mjs` + `sona/server.mjs` bản gốc trước khi khóa B |
| Hợp đồng khóa A-B-C | `origin/feat/sona-api` @ `fde0e01` | `recommendRoom`, `validScores`, ngưỡng `>= 3` bạn, thứ tự hòa khóa, `recommendationStatus` |

---

## 2. Phân loại ĐỦ 25 ca từ `5d259d8` vào 4 nhóm

Tổng hợp: `phù hợp V3` (**2**), `khác chính sách` (**9**), `V1 đối chứng` (**8**), `chưa hỗ trợ` (**6**) = **25/25 ca**.

| ID | Nhóm nguồn (`5d259d8`) | Phân loại V3 | Kết quả gốc (`5d259d8`) | Hợp đồng khóa V3 (`fde0e01`) | Giải thích chênh lệch |
|---|---|---|---|---|---|
| `Đ1` | Đếm tự nghe | `chưa hỗ trợ` | `{800:5, 1200:5, 1800:2}` | `400` ở `profile()` | 15 lượt / 3 mẫu; V3 bắt buộc 22 lượt (4×5 + 2×0 im lặng). |
| `Đ2` | Đếm tự nghe | `chưa hỗ trợ` | `{800:0, 1200:0, 1800:0}` | `400` ở 15 lượt (`[0,0,0,0]` ở 22 lượt, `measure` trả `422`) | Không khớp 22 lượt; bản 22 lượt toàn 0 được kiểm riêng. |
| `Đ4` | Đếm tự nghe | `chưa hỗ trợ` | `{800:5, 1200:4, 1800:2, 2400:3}` | `400` ở `profile()` | 20 lượt, thiếu 2 lượt im lặng `hz: 0` chống đoán mò. |
| `Đ3` | Đếm trong phòng | `V1 đối chứng` | `{F800:{P1:1}, NORMAL:{P1:5}}` | Không có `computeCounts` | Luồng đếm 10 lượt đối chứng chuông thường của V1. |
| `Đ5` | Đếm trong phòng | `V1 đối chứng` | `{F800:{5,1,0,0}, NORMAL:{5,2,0,1}}` | Không có `computeCounts` | Luồng đếm 10 lượt đối chứng chuông thường 4 người (V1). |
| `5` | So chuông thường | `V1 đối chứng` | `false` (P1 4/5 < 5/5) | Không có `verifyAgainstNormal` | Đối chứng chuông thường V1. |
| `6` | So chuông thường | `V1 đối chứng` | `false` (tổng 5 = 5) | Không có `verifyAgainstNormal` | Đối chứng chuông thường V1. |
| `7` | So chuông thường | `V1 đối chứng` | `false` (P1 3/5 < 4/5) | Không có `verifyAgainstNormal` | Đối chứng chuông thường V1 (ngưỡng 4/5 nằm ở `eligible`). |
| `8` | So chuông thường | `V1 đối chứng` | `true` (5/5, tổng 10 -> 1) | Không có `verifyAgainstNormal` | Đối chứng chuông thường V1. |
| `9` | So chuông thường | `V1 đối chứng` | `true` (2 người, 3 -> 1) | Không có `verifyAgainstNormal` | Đối chứng chuông thường V1. |
| `10` | So chuông thường | `V1 đối chứng` | `false` (4 người, 3 = 3) | Không có `verifyAgainstNormal` | Đối chứng chuông thường V1. |
| `G1` | Gợi ý phòng | `phù hợp V3` | `change: null` (tổng 9 < 10) | `status: 'keep', recommendation: null` | Đủ 3 bạn (`P2, P3, P4`), đủ hồ sơ + `share: true`; khớp trực tiếp V3. |
| `G2` | Gợi ý phòng | `khác chính sách` | `change: 1200` (5 < 6) | `status: 'insufficient', recommendation: null` | Chỉ có 2 bạn (`P3, P4`); V3 khóa yêu cầu `>= 3` bạn. |
| `G3` | Gợi ý phòng | `khác chính sách` | `change: 1200` (2 < 4) | `status: 'insufficient', recommendation: null` | Chỉ có 1 bạn (`P4`); dưới ngưỡng `>= 3` bạn. |
| `G4` | Gợi ý phòng | `khác chính sách` | `change: 1800` (2 < 4) | `status: 'insufficient', recommendation: null` | Chỉ có 1 bạn (`P1`); dưới ngưỡng `>= 3` bạn. |
| `G5` | Gợi ý phòng | `khác chính sách` | `change: 1200` (bỏ P2 pending, P5 declined) | `status: 'insufficient', recommendation: null` | V3 cũng bỏ pending/declined, nhưng số bạn đã vào chỉ là 2 (< 3). |
| `G6` | Gợi ý phòng | `phù hợp V3` | `change: null` | `status: 'solo', recommendation: null` | 0 bạn cùng phòng; khớp trực tiếp V3. |
| `G7` | Gợi ý phòng | `khác chính sách` | `change: null, fallbackToNormal: true` | `insufficient` (<3 bạn) / `incomplete` (>=3 bạn), `null` | V3 không trả `fallbackToNormal` và chặn lưu hồ sơ `< 4/5` bằng `422` tại `measure`. |
| `G8` | Gợi ý phòng | `khác chính sách` | **Gợi ý `1200` theo `P4`**, ghi `missing: ['P5']` | **`status: 'incomplete', recommendation: null`** | **Khác chính sách trọng yếu:** V3 khóa KHÔNG tính bộ phận; thiếu bất kỳ hồ sơ hoặc `share: true` nào đều trả `incomplete` / `null`. |
| `G9` | Gợi ý phòng | `khác chính sách` | Giữ hồ sơ P1; bước 2–3 người gợi ý `1200` | Giữ hồ sơ P1; bước 4 người `keep/null`, bước <3 bạn `insufficient/null` | Bất biến giữ hồ sơ qua đổi phòng khớp V3; các bước <3 bạn bị chặn bởi ngưỡng riêng tư. |
| `G10` | Gợi ý phòng | `khác chính sách` | `change: null` (1 bạn, tổng 2 = 2) | 1 bạn -> `insufficient/null`; **nâng 3 bạn** -> **`keep/null`** | Cùng nguyên tắc nghiêm ngặt `cost(best) < cost(preferred)`; nâng lên 3 bạn đồng ý để kiểm đúng bản chất hòa tổng trong V3. |
| `H1` | Xử lý hòa | `khác chính sách` | `1200` (2 bạn, P1 nghe 5 > 4) | 2 bạn -> `insufficient/null`; **nâng 3 bạn** -> **`suggest: 1200`** | Luật `ownerScore` có trong V3; chỉ cần nâng quy mô lên `>= 3` bạn. |
| `H2` | Xử lý hòa | `chưa hỗ trợ` | `1200` (`maxPeer` 1 < 2) | Ở bản nâng 3 bạn: `suggest: 800` (`lowerHz`) | V3 không có tầng hòa minimax (`maxPeer`). |
| `H3` | Xử lý hòa | `chưa hỗ trợ` | `1200` (`gain` 0.1 < 0.2) | Không có tham số `gain` từng âm | V3 cố định `gain = 0.025` cho cả 4 tần số. |
| `H4` | Xử lý hòa | `chưa hỗ trợ` | `1200` (thứ tự `soundCatalog` tùy biến) | Không nhận `soundCatalog`; khóa `lowerHz` | V3 cố định danh sách `[800, 1200, 1800, 2400]`. |

---

## 3. Chênh lệch chính sách trọng yếu (5d259d8 vs V3 khóa)

1. **G8 (thiếu hồ sơ / thiếu đồng ý chia sẻ):** `5d259d8` vẫn gợi ý theo phần còn lại (`P4`) và liệt kê `missing: ['P5']`. V3 khóa chặn hoàn toàn (`incomplete` / `null`) nếu bất kỳ bạn nào chưa có hồ sơ hợp lệ (`protocol === 1`) hoặc chưa bật `share: true`, vừa chống tính thiếu vừa không lộ danh tính ai thiếu hồ sơ/từ chối chia sẻ.
2. **G10 (tổng bạn bằng âm đang dùng):** Chỉ đề xuất khi `cost(best) < cost(preferred)` nghiêm ngặt. Khi hòa tổng (dù chủ phòng nghe mẫu kia rõ hơn, vd 5/5 vs 4/5), vẫn trả `keep` / `null`.
3. **Ngưỡng `>= 3` bạn cùng phòng (`peerCount >= 3`, phòng >= 4 người):** Chặn 1 bạn và 2 bạn (`insufficient` / `null`) để ngăn suy ngược hồ sơ riêng tư của từng bạn cùng phòng.
4. **Thứ tự hòa khóa V3:** `cost` (tổng bạn tăng dần) -> `ownerScore` (điểm chủ phòng giảm dần) -> `preferred` (giữ âm đang chọn) -> `lowerHz` (tần số thấp hơn). Không có tầng `maxPeer` (H2), `gain` (H3), hay thứ tự `soundCatalog` tùy biến (H4).

---

## 4. Chênh lệch giữa baseline `4b74c7d` và hợp đồng khóa (`fde0e01`)

| Hạng mục | Baseline `4b74c7d` | Hợp đồng khóa `fde0e01` | Hệ quả trên `contract.test.mjs` tại `4b74c7d` |
|---|---|---|---|
| `domain.recommendRoom` | Không tồn tại | Xuất hàm trả `{ status, recommendation }` | **FAIL** (chờ hợp nhất B) |
| `domain.validScores` | Không tồn tại | Xuất hàm kiểm mảng 4 số nguyên `0..5` | **FAIL** (chờ hợp nhất B) |
| `domain.eligible(scores)` | `scores?.[i] >= 4` (lọt `[6,0,0,0]`, `[4.5,0,0,0]`, `['5',0,0,0]`, `[5,5]`) | Dùng `validScores(scores)`, trả `[]` nếu sai | **FAIL** với đầu vào sai kiểu/ngoài biên |
| `domain.suggest(...)` với 2 bạn | `peers.length < 2` -> **vẫn gợi ý khi có 2 bạn!** | Yêu cầu `peerCount >= 3` -> trả `null` | **FAIL** ở `G2` và `S5` (lộ đề xuất khi chỉ 2 bạn) |
| `domain.suggest(...)` hòa `preferred` | Thiếu nhánh `Number(b===preferred)-Number(a===preferred)` | Có nhánh ưu tiên `preferred` trước `lowerHz` | Chỉ tách biệt nếu so thứ tự `options[0]`; `cost(best) < cost(preferred)` đã ngăn đổi |
| `server.mjs` `rooms[].recommendationStatus` | Không có trường này | Có `'solo' \| 'insufficient' \| 'incomplete' \| 'keep' \| 'suggest'` | **FAIL** ở kiểm thử HTTP trạng thái gợi ý |
| `server.mjs` phòng 2 bạn (3 người) | Trả `recommendation: 1200` | Trả `recommendationStatus: 'insufficient', recommendation: null` | **FAIL** ở kiểm thử HTTP ngưỡng `>= 3` bạn |

---

## 5. Bảng tính tay đáp án đại diện (100% fixture giả lập)

> Ghi chú công cụ AI: Đã thử gọi `claude -p` với mô tả fixture giả để gợi ý thêm ca biên, nhưng CLI trả về `Not logged in` (mã thoát 1) nên **không dùng**; toàn bộ ca biên dưới đây được thiết kế và tính tay trực tiếp. Không gửi dữ liệu thật vào AI, không gắn LLM vào sản phẩm.

| Ca | Hồ sơ chủ phòng (`[800, 1200, 1800, 2400]`, `preferred`) | Hồ sơ các bạn (đủ `share: true` trừ G8) | Tính tay tổng bạn (`cost`) cho các âm `>= 4/5` của chủ | Bước quyết định | Đáp án khóa V3 |
|---|---|---|---|---|---|
| `G1` | `[5, 4, 2, 3]`, `pref=800` | `[3,5,4,2]`, `[2,3,5,4]`, `[4,2,3,5]` (3 bạn) | `800`: `3+2+4=9`; `1200`: `5+3+2=10` | `best=800 === pref` | `keep`, `null` |
| `G2` | `[5, 4, 2, 3]`, `pref=800` | `[2,3,5,4]`, `[4,2,3,5]` (2 bạn) | Chặn sớm: `peerCount=2 < 3` | Ngưỡng `>= 3` bạn | `insufficient`, `null` |
| `G8-V3` | `[5, 4, 2, 3]`, `pref=800` | 4 bạn trong phòng, chỉ 3 bạn có hồ sơ+share (P5 thiếu) | Chặn sớm: `comparable=3 < peerCount=4` | Thiếu 1 hồ sơ -> không tính bộ phận | `incomplete`, `null` |
| `G10-V3` | `[5, 4, 0, 0]`, `pref=1200` | `[2,2,0,5]`, `[1,1,0,5]`, `[0,0,0,5]` (3 bạn) | `800`: `2+1+0=3`; `1200`: `2+1+0=3` | Hòa tổng (`3 < 3` là sai) -> giữ `1200` | `keep`, `null` |
| `H1-V3` | `[4, 5, 1, 5]`, `pref=2400` | `[1,2,0,5]`, `[1,0,0,5]`, `[0,0,0,5]` (3 bạn) | `800`: `2`; `1200`: `2`; `2400`: `15` | Hòa `cost=2`; `ownerScore(1200)=5 > 4`, `2 < 15` | `suggest`, `1200` |
| `S1` | `[5, 4, 4, 2]`, `pref=800` | `[4,1,3,5]`, `[3,2,2,5]`, `[3,1,2,5]` (3 bạn) | `800`: `10`; `1200`: `4`; `1800`: `7` | `cost(1200)=4` nhỏ nhất và `< 10` | `suggest`, `1200` |
| `S2` | `[5, 5, 5, 2]`, `pref=1200` | `[1,1,2,5]` × 3 (3 bạn) | `800`: `3`; `1200`: `3`; `1800`: `6` | Hòa `cost=3` và `owner=5`; ưu tiên `pref=1200` | `keep`, `null` |
| `S3` | `[5, 5, 2, 5]`, `pref=2400` | `[1,1,0,4]`, `[1,1,0,4]`, `[0,0,0,4]` (3 bạn) | `800`: `2`; `1200`: `2`; `2400`: `12` | Hòa `cost=2` và `owner=5`, khác `pref` -> `lowerHz=800` | `suggest`, `800` |
| `S4` | `[5, 4, 5, 4]`, `pref=800` | `[4,3,1,2]`, `[4,3,1,2]`, `[4,2,1,2]`, `[4,2,1,2]` (4 bạn) | `800`: `16`; `1200`: `10`; `1800`: `4`; `2400`: `8` | `cost(1800)=4` nhỏ nhất và `< 16` | `suggest`, `1800` |
| `S5` | `[5, 5, 0, 0]`, `pref=800` | `[5,0,0,0]`, `[5,0,0,0]` (2 bạn) | Chặn sớm: `peerCount=2 < 3` (dù `cost(1200)=0 < 10`) | Ngưỡng `>= 3` bạn | `insufficient`, `null` |
| `S6` | `[5, 5, 1, 5]`, `pref=2400` | `[2,1,0,5]`, `[0,1,0,5]`, `[0,0,0,5]` (3 bạn) | `800`: `2` (`maxPeer=2`); `1200`: `2` (`maxPeer=1`); `2400`: `15` | V3 không có minimax -> `lowerHz=800` (khác H2 `1200`) | `suggest`, `800` |
