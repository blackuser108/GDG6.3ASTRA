# Báo cáo QA độc lập · Sona V3

Báo cáo này tách biệt rõ bằng chứng kiểm thử tự động của **bản demo HTML tĩnh cũ** (`demos/`) với **ứng dụng Node cục bộ V3** (`sona/`), đồng thời tách biệt hoàn toàn với **bằng chứng đo người thật và kiểm tra loa vật lý**.

---

## 1. Môi trường và các mốc SHA đã kiểm

| Hạng mục | Giá trị đã xác minh |
|---|---|
| Hệ điều hành | Windows |
| Node.js | `v24.20.0` |
| Trình duyệt E2E | Google Chrome (`--mute-audio` cho kiểm thử tự động) |
| Công cụ E2E | Playwright (cài ngoài repo, nạp qua `NODE_PATH`) |
| Nhánh Bộ C | `feat/sona-evidence` từ mốc `4b74c7df7c491d8aa1613e7b634f130a20d3f7ec` (`4b74c7d`) |
| Nguồn đối chiếu 25 ca tần số | `origin/son/ca-kiem-tra` @ `5d259d8` *(bản mới nhất @ `88505bd` đã chuyển sang 31 ca mức phát, chưa nối `main`)* |
| Bản ráp thử nghiệm A + B + C *(thư mục scratch độc lập ngoài repo, không trộn vào `feat/sona-evidence`)* | Bộ A (`origin/feat/sona-ui` @ `de2dab8`: `sona/index.html`, `sona/app.js`, `sona/style.css`) + Bộ B (`origin/feat/sona-api` @ `fde0e01`: `sona/domain.mjs`, `sona/server.mjs`) + Bộ C (`feat/sona-evidence`: `sona/tests/evidence/*`, `sona/tests/e2e.cjs`) |

---

## 2. Bộ kiểm thử bản demo HTML tĩnh cũ (`demos/tests/*.cjs` — 5/5 PASS)

- **Đối tượng kiểm thử:** `demos/sona-profile.html` + `demos/sona-core.js` (4 tài khoản mô phỏng trên một trình duyệt, dữ liệu lưu `localStorage`).
- **Chế độ chạy:** Node.js cho kiểm thử đơn vị và Google Chrome với `--mute-audio` cho kiểm thử trình duyệt.
- **Giới hạn bắt buộc:** toàn bộ dữ liệu đầu vào là mô phỏng và âm thanh tắt đầu ra; bộ test này **không phải số đo người thật** và **không thay kiểm tra loa vật lý**.

| Tệp kiểm thử | Lệnh chạy | Phạm vi kiểm chứng chính | Kết quả |
|---|---|---|---|
| [demos/tests/core.cjs](../../demos/tests/core.cjs) | `node demos/tests/core.cjs` | Hợp lệ hóa schema, ngưỡng đồng ý `≥ 3` bạn cùng phòng, xử lý hòa, vét cạn 1.296 tổ hợp điểm hồ sơ, qua ngày 00:00 và ranh giới pha báo thức | **PASS** |
| [demos/tests/profile.cjs](../../demos/tests/profile.cjs) | `node demos/tests/profile.cjs` | Đo 22 lượt, hủy giữa chừng giữ hồ sơ cũ, lưu sau tải lại, đồng ý chia sẻ từ 3 bạn, chặn khi đánh dấu 2/2 lượt im lặng, xung đột tab khác và khôi phục khi storage hỏng | **PASS** |
| [demos/tests/rooms.cjs](../../demos/tests/rooms.cjs) | `node demos/tests/rooms.cjs` | Vòng đời phòng (tạo, kiểm tra tên trùng/rỗng, mời, từ chối, tham gia, chuyển chủ, gỡ thành viên, xóa phòng), cô lập hồ sơ, tài khoản mẫu mới chưa có âm, không tràn ngang ở viewport 390×844 | **PASS** |
| [demos/tests/alarm.cjs](../../demos/tests/alarm.cjs) | `node demos/tests/alarm.cjs` | Bật âm có chọn lọc sau thử loa, hẹn 5 giây, bấm Đã nghe, qua ngày, hủy hẹn, tải lại tắt âm, trễ quá 60 giây ghi bỏ lỡ, gián đoạn `AudioContext`, dừng không xác nhận, đổi tài khoản tắt âm, hết 60 giây không phản hồi, máy không hỗ trợ Web Audio | **PASS** |
| [demos/tests/tabs.cjs](../../demos/tests/tabs.cjs) | `node demos/tests/tabs.cjs` | Hủy hẹn giờ ở tab B phải chặn tab A phát âm khi đến giờ và giải phóng phiên âm thanh | **PASS** |

---

## 3. Kiểm thử hợp đồng `sona/tests/evidence/contract.test.mjs` (C1 — dữ liệu giả lập fixture, nối sản phẩm thật)

- **Nguồn chi tiết & đáp án tính tay:** [sona/tests/evidence/case-matrix.md](../../sona/tests/evidence/case-matrix.md) · tệp kiểm thử: [sona/tests/evidence/contract.test.mjs](../../sona/tests/evidence/contract.test.mjs).
- **Phân loại đủ 25 ca từ `origin/son/ca-kiem-tra` @ `5d259d8`:**
  - `phù hợp V3`: **2 ca** (`G1`, `G6`).
  - `khác chính sách`: **9 ca** (`G2`, `G3`, `G4`, `G5`, `G7`, `G8`, `G9`, `G10`, `H1`), trong đó hai chênh lệch chính sách trọng yếu là:
    * **`G8` (thiếu hồ sơ / thiếu `share: true`):** `5d259d8` vẫn tính bộ phận theo bạn còn lại và liệt kê `missing`, còn hợp đồng khóa V3 chặn hoàn toàn (`status: 'incomplete'`, `recommendation: null`) để tránh tính thiếu và không lộ danh tính người thiếu/từ chối chia sẻ.
    * **`G10` (tổng bạn hòa âm đang dùng):** chỉ đề xuất khi `cost(best) < cost(preferred)` nghiêm ngặt; hòa tổng vẫn trả `status: 'keep'`, `recommendation: null` (sau khi nâng quy mô lên `≥ 3` bạn để khớp ngưỡng riêng tư V3).
  - `V1 đối chứng`: **8 ca** (`Đ3`, `Đ5`, `5..10`).
  - `chưa hỗ trợ`: **6 ca** (`Đ1`, `Đ2`, `Đ4`, `H2`, `H3`, `H4`).
- *(Lưu ý: `origin/son/ca-kiem-tra` @ `88505bd` đã đổi sang 31 ca theo trục mức phát; chưa áp dụng vì `sona/domain.mjs` hiện tại chạy theo trục tần số.)*

### Kết quả chạy thật `contract.test.mjs`

| Mục tiêu chạy | Lệnh chạy | Kết quả | Mã thoát | Ghi chú |
|---|---|---|---|---|
| `feat/sona-evidence` @ `4b74c7d` *(chưa ghép B)* | `node --test sona/tests/evidence/contract.test.mjs` | **13/17 PASS · 4/17 FAIL · 0 SKIP** | `1` | 4 ca FAIL đúng 4 chênh lệch có chủ đích giữa `4b74c7d` và hợp đồng khóa (chi tiết bên dưới) |
| Bản ráp tạm A (`de2dab8`) + B (`fde0e01`) + C *(scratch)* | `node --test sona/tests/evidence/contract.test.mjs` | **17/17 PASS · 0 FAIL · 0 SKIP** | `0` | Thời gian chạy ~3,69 giây |
| Đối chiếu chéo bộ test riêng của Bộ B *(scratch)* | `sona/tests/domain.test.mjs` + `api.test.mjs` | **8/8 PASS** | `0` | Khớp hoàn toàn với hợp đồng khóa |

**4 ca FAIL trên mốc `4b74c7d` (đã giải quyết khi ghép Bộ B `fde0e01`):**
1. `domain.eligible`: mốc `4b74c7d` thiếu `validScores`, lọt đầu vào sai kiểu hoặc ngoài biên `[0..5]`.
2. `domain.suggest` với 2 bạn (`G2`, `S5`): mốc `4b74c7d` dùng `peers.length < 2` nên trả `1200` thay vì `null`.
3. `domain.recommendRoom`: mốc `4b74c7d` chưa xuất hàm trả `{ status, recommendation }`.
4. HTTP `rooms[].recommendationStatus` & ngưỡng `≥ 3` bạn: mốc `4b74c7d` trả `undefined` cho `recommendationStatus` và vẫn gợi ý ở phòng 2 bạn.

---

## 4. Kiểm thử E2E `sona/tests/e2e.cjs` (C2 — Playwright + Chrome thật `--mute-audio`)

- **Tệp kiểm thử:** [sona/tests/e2e.cjs](../../sona/tests/e2e.cjs) — mở 4 browser context tách cookie hoàn toàn, kết nối máy chủ cục bộ `create(':memory:')` trên cổng tạm.

| Kịch bản chạy | Kết quả | Mã thoát | Thông báo / ghi nhận thật |
|---|---|---|---|
| Thiếu Playwright (không có `NODE_PATH`) | `CHƯA CHẠY` | `2` | `CHƯA CHẠY: Thiếu Playwright. Chạy kiểm thử tay theo docs/qa/khao-sat-va-doi-chung.md` |
| Nhánh `feat/sona-evidence` @ `4b74c7d` (có Playwright, thiếu frontend A) | `CHƯA CHẠY` | `2` | `CHƯA CHẠY: Thiếu file frontend (index.html/app.js/style.css từ nhánh A) — cần chạy trên bản ráp A+B+C` |
| Bản ráp tạm A (`de2dab8`) + B (`fde0e01`) + C *(scratch, ~1m26s — trước khi vá `/favicon.ico`)* | **8/8 chặng PASS · FAIL cổng `console.error`** | `1` | **0 `pageerror`**, nhưng trình duyệt ghi **6 lỗi `console.error` do `404 /favicon.ico`** *(đã vá sau đó ở `e45983a` — xem mục 5 và 7)* |

### Chi tiết 8/8 chặng nghiệp vụ / a11y / responsive đã PASS trên bản ráp A+B+C

1. Đăng ký 4 tài khoản trên 4 browser context tách cookie (`HttpOnly`, `SameSite=Strict`).
2. Tự nghe thử 22 lượt ẩn tần số `Hz`; đánh dấu `2/2` lượt im lặng giữ nguyên hồ sơ cũ; đo lại thành công tự tắt cờ `share`.
3. Mời vào phòng, từ chối, tham gia lại; thiếu đồng ý chia sẻ không gợi ý; đủ 3 bạn đồng ý trả gợi ý `1200 Hz` và **không lộ điểm từng bạn cùng phòng**.
4. Chọn `Dùng lần này` (`once`); khi thành viên phòng thay đổi, lựa chọn `once` bị xóa theo đúng thiết kế.
5. Hẹn thử 5 giây, đồng bộ trạng thái giữa 2 tab cùng phiên, dừng bằng nút `Đã nghe`, hủy chéo tab chặn phát âm, tải lại trang tắt âm.
6. Mô phỏng loa bị chặn: hiển thị lỗi rõ ràng và giữ checkbox `#sound` ở trạng thái `disabled`.
7. Khả năng tiếp cận (a11y): điều hướng bàn phím `Tab` / `Enter` / `Escape`, đủ landmark và nhãn `label`.
8. Responsive tại viewport `390×844` và `1366×768`: không tràn ngang và kích thước vùng bấm đạt `≥ 24px`.

### Lỗi thật phát hiện cần giao chủ file Bộ B (`sona/server.mjs`) / Bộ A (`sona/index.html`)

- **Phạm vi xử lý:** Bộ C **không sửa mã nguồn sản phẩm** (`sona/server.mjs`, `sona/index.html`), chỉ báo lỗi và giao chủ file A/B sửa trước khi hợp nhất `main`.
- **Biểu hiện:** trong quá trình chạy `sona/tests/e2e.cjs` trên bản ráp A (`de2dab8`) + B (`fde0e01`) + C, Chrome ghi nhận **6 lỗi `console.error`**:
  ```text
  Failed to load resource: the server responded with a status of 404 (Not Found) [http://127.0.0.1:<port>/favicon.ico]
  ```
- **Nguyên nhân gốc:** `sona/server.mjs` chỉ phục vụ `/`, `/app.js`, `/style.css`, còn `sona/index.html` chưa khai báo favicon. Lưu ý header `Content-Security-Policy: default-src 'self'` chặn `data:` URI, nên hướng khắc phục sạch nhất là để `sona/server.mjs` trả `204 No Content` cho `GET /favicon.ico` hoặc phục vụ tệp `/favicon.ico` same-origin.
- **Bước tái hiện ngắn gọn:**
  1. Ráp Bộ A (`de2dab8`) + Bộ B (`fde0e01`) vào cùng thư mục `sona/`.
  2. Khởi chạy `node sona/server.mjs` (hoặc chạy `node sona/tests/e2e.cjs` với `NODE_PATH` trỏ tới Playwright).
  3. Mở `http://127.0.0.1:4317` trên Chrome và kiểm tra tab Console / Network → thấy request `GET /favicon.ico` trả về `404` và kích hoạt lỗi `console.error` làm `e2e.cjs` thoát mã `1`.
  4. Sau khi chủ file B/A sửa xong, người tích hợp chạy lại `node sona/tests/e2e.cjs` để xác nhận mã thoát `0` và `0 console.error`.

---

## 5. Cổng chặn bản nộp (Release Gates) và phần còn mở

| # | Cổng chặn bản nộp | Demo HTML (`demos/`) | Bản ráp tạm A+B+C (`sona/`, scratch) | Trạng thái tổng & ghi chú |
|---|---|---|---|---|
| 1 | **Không reo nhầm** | **PASS** (tắt tiếng) | **PASS trên kiểm thử tự động tắt tiếng** (`contract.test.mjs` 17/17 + E2E chặng 5) | Còn thiếu kiểm tra loa vật lý (`CHƯA ĐO`) |
| 2 | **Không rơi vào trạng thái không dừng được** | **PASS** (tắt tiếng) | **PASS trên kiểm thử tự động tắt tiếng** (`contract.test.mjs` 17/17 + E2E chặng 5–6) | Còn thiếu kiểm tra loa vật lý (`CHƯA ĐO`) |
| 3 | **Không mất hồ sơ** | **PASS** | **PASS trên kiểm thử tự động** (`contract.test.mjs` 17/17 + E2E chặng 2) | Giữ nguyên hồ sơ cũ khi hủy đo, `2/2` lượt im lặng hoặc đổi phòng |
| 4 | **Không lộ điểm bạn cùng phòng** | **PASS** (ngưỡng `≥ 3` bạn) | **PASS trên kiểm thử tự động** (`contract.test.mjs` 17/17 + E2E chặng 3) | Đã khớp ngưỡng `≥ 3` bạn khi ghép Bộ B `fde0e01` |
| 5 | **Không có lỗi console / runtime E2E** | **PASS** (`0 pageerror`) | **PASS (mã thoát `0`)** | Đã xử lý `GET /favicon.ico` → `204` trên `sona/server.mjs`; 8/8 chặng PASS, `0 pageerror`, `0 console.error` |
| 6 | **Clone sạch chạy được trên `main`** | **PASS** (`node demos/tests/core.cjs`) | **PASS trên nhánh tích hợp `main`** | Đã hợp nhất B (`2902fe1`) + A (`db1a97d`) + C (`d7ce52d`) trên nền `d343ded` và chạy lại toàn bộ bộ test tự động |

### Bằng chứng thực địa và an toàn (không dùng fixture thay thế)

| Hạng mục | Tài liệu theo dõi | Trạng thái |
|---|---|---|
| Khảo sát sinh viên ở ghép (mục tiêu ≥ 10 người) | [khao-sat-va-doi-chung.md](khao-sat-va-doi-chung.md) | **CHƯA ĐO (0/10)** |
| Đo đối chứng 5 lượt âm chọn xen 5 lượt chuông thường | [khao-sat-va-doi-chung.md](khao-sat-va-doi-chung.md) · [phieu-do-22-luot.html](phieu-do-22-luot.html) | **CHƯA ĐO** |
| Kiểm tra thủ công âm vật lý trên loa thật | [khao-sat-va-doi-chung.md](khao-sat-va-doi-chung.md) | **CHƯA ĐO** |
| Video dự phòng 1–2 phút (lưu kênh nội bộ) | [khao-sat-va-doi-chung.md](khao-sat-va-doi-chung.md) | **CHƯA BÀN GIAO** |

---

## 6. Ghi chú trung thực về AI Usage trong quá trình QA

- Khi xây dựng bộ ca biên cho `sona/tests/evidence/`, công cụ CLI `claude -p` cục bộ báo chưa đăng nhập (`Not logged in`, mã thoát `1`), do đó **toàn bộ ca biên và bảng đáp án trong `sona/tests/evidence/` đều được thiết kế và tính tay trực tiếp**.
- Không gửi bất kỳ dữ liệu người thật hay thông tin cá nhân nào vào công cụ AI.
- Không gắn LLM hay mô hình AI vào trong sản phẩm Sona.

---

## 7. Xác minh sau hợp nhất A + B + C (26/12/2026 · Node `v24.20.0`)

- **Các mốc đã hợp nhất trên nền `main` (`d343ded`):**
  - Bộ B (`feat/sona-api`): `2902fe1` (hardened `recommendRoom`, `arm`, `logout` clear cookie + 8/8 test).
  - Bộ A (`feat/sona-ui`): `db1a97d` (đồng bộ đủ 5 trạng thái `recommendationStatus`, hiển thị `endedAt`, nút `clear-once`, khôi phục focus `<dialog>`, giữ câu chữ khớp E2E).
  - Bộ C (`feat/sona-evidence`): `d7ce52d` (17/17 contract test, 8 chặng E2E Playwright, biểu mẫu trắng, README 9 mục).
  - Vá tích hợp Gate 5 (`e45983a`): `sona/server.mjs` trả `204 No Content` cho `GET /favicon.ico` (giữ nguyên CSP `default-src 'self'`).
- **Kết quả kiểm chứng thật trên bản hợp nhất (trước Phase 1):**
  - `node --check sona/server.mjs sona/domain.mjs sona/app.js`: **PASS** (exit 0).
  - `node --test sona/tests/domain.test.mjs sona/tests/api.test.mjs sona/tests/evidence/contract.test.mjs`: **25/25 PASS, 0 FAIL** (exit 0).
  - `node sona/tests/e2e.cjs` (Chrome thật `--mute-audio`, 4 context độc lập, `:memory:` SQLite, `390×844` & `1366×768`): **8/8 PASS, 0 pageerror, 0 console.error** (exit 0).
  - `demos/tests/{core,profile,rooms,alarm,tabs}.cjs`: **5/5 PASS** (exit 0).
- **Chưa kiểm chứng tự động:** âm thanh loa vật lý, khảo sát sinh viên (0/10), đo đối chứng 5+5 người thật và hiệu quả đánh thức khi ngủ (giữ nguyên trạng thái `CHƯA ĐO`).

---

## 8. Xác minh sau hardening Phase 1 cục bộ (26/12/2026 · Node `v24.20.0`)

- **Phạm vi hardening cục bộ (chưa push / chưa re-deploy Vercel live):**
  - `vercel.json` tách `outputDirectory: "public"` (build qua `npm run build`), chặn trực tiếp `/sona/`, `/.shared-memory/`, `/docs/`, `/tests/`, `/demos/`, `/STATUS.md`, `/README.md` và bổ sung `.vercelignore`.
  - 5 security headers gồm `Permissions-Policy: microphone=()`, `Referrer-Policy: no-referrer`, `CSP`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`.
  - Rate limit (`auth` 8/user, 30/IP; `measure` 6/user → `429`), giới hạn `scrypt` (4 đồng thời, 16 chờ → `503`), giới hạn tài nguyên (`body < 16384` byte, 20 phòng, 20 lời mời).
  - Chặn `measure`/`erase` khi báo thức đang hoạt động (`409`), ẩn `coverage` bộ phận (`0`), ẩn `trial.hz`/`count`/`heard` với bạn cùng phòng, hỗ trợ `meta` tùy chọn ở backend.
- **Kết quả kiểm chứng cục bộ (Node `v24.20.0`):**
  - `npm test` (`domain.test.mjs`, `api.test.mjs`, `evidence/contract.test.mjs`): **31/31 PASS, 0 FAIL** (exit 0).
  - `npm run test:vercel` (`vercel-api.test.mjs`): **8/8 PASS, 0 FAIL** (exit 0).
  - `node demos/tests/core.cjs`: **PASS** (exit 0).
  - `node sona/tests/e2e.cjs`: **8/8 PASS** *(theo kết quả xác minh Phase 1 với Playwright ngoài repo; chưa chạy lại trong phiên chỉ sửa tài liệu do `NODE_PATH` chưa đặt)*.
- **Lưu ý triển khai:** bản live https://sona-v3-liard.vercel.app **chưa được re-deploy** sau các thay đổi hardening Phase 1 cục bộ.
