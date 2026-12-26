# GDG6.3ASTRA · Sona

> Sona giúp sinh viên ở chung phòng chọn âm báo thức cá nhân dựa trên lần tự nghe thử một lần (22 lượt), dùng lại hồ sơ ở nhiều phòng và giữ nguyên quyền tự quyết của người đặt chuông. **V3 (`sona/` + Vercel) là phiên bản hiện hành.**

---

## Team

| Thành viên | Trường | Vai trò |
|---|---|---|
| Long | HUST | Điều phối, frontend |
| Sơn | HUST | AI hỗ trợ phát triển, kiểm chứng |
| Dũng | HUST | Âm thanh, luật chọn âm, lưu dữ liệu cục bộ |
| Thảo | HUST | Thiết kế luồng, giao diện, slide |

---

## Problem

- **Công việc lặp lại gây khó chịu:** đặt báo thức buổi sáng khi ở chung phòng ký túc xá hoặc trọ ghép có giờ thức dậy khác nhau.
- **Người dùng mục tiêu:** sinh viên ở ghép cần dậy sớm hơn bạn cùng phòng; người bị ảnh hưởng trực tiếp là các bạn cùng phòng muốn ngủ tiếp.
- **Vấn đề thực tế:** người dậy sớm phải chọn giữa chuông to làm phiền cả phòng và chuông nhỏ dễ ngủ quên; các cách xoay xở hiện nay (đặt nhiều chuông, nhắn nhóm hỏi giờ, đeo nút bịt tai) vẫn lặp lại phiền toái mỗi sáng.
- **Tình trạng khảo sát thực tế:** **Chưa đo (0/10)** — nhóm chuẩn bị phiếu trắng 3 câu cho tối thiểu 10 sinh viên ở ghép tại [docs/qa/khao-sat-va-doi-chung.md](docs/qa/khao-sat-va-doi-chung.md) và không sử dụng số liệu ước đoán chưa có nguồn.

---

## Solution

### Lộ trình phát triển V1 → V2 → V3

- **V1 (đã lưu trữ):** Ba người nghe thử chung trên một laptop (`demos/Sona-Designer.zip`).
- **V2 (đã lưu trữ):** Mô phỏng bốn tài khoản và phòng chung trên một trình duyệt (`demos/Sona-Designer-V2.zip`).
- **V3 (hiện hành):** Đo một lần 22 lượt (4 tần số `800 / 1200 / 1800 / 2400 Hz` × 5 lượt + 2 lượt im lặng kín) để tạo hồ sơ cá nhân dùng lại ở mọi phòng.

### Khác gì việc tự vặn nhỏ âm lượng + bật chuông to dần có sẵn trên iOS/Android?

Báo thức gốc trên iOS/Android cho phép người dùng tự chỉnh âm lượng hoặc bật chuông tăng dần, nhưng **không có quy trình đo 22 lượt ẩn tần số kèm 2 lượt im lặng** để hạn chế đoán mò, **không tự giữ hồ sơ cũ** khi đo hỏng hoặc dừng giữa chừng, **không có luồng kiểm chứng chung với bạn cùng phòng** mà vẫn tránh lộ điểm từng người, và vẫn bắt người dùng **tự đoán** âm nào phù hợp. Sona biến bước chọn âm thành quy trình ngắn có thể lặp lại và kiểm chứng bằng luật rõ ràng, không dùng AI.

### Hai bản chạy trong repository

1. **Ứng dụng chính (`sona/` + `api/index.mjs`):** máy chủ HTTP cục bộ tại `http://127.0.0.1:4317` (lưu `sona.sqlite` bằng `node:sqlite`, không cần cài gói ngoài) và bản web trên Vercel (`api/index.mjs` + Private Vercel Blob `@vercel/blob`). Dùng **phiên đăng nhập cookie thật** (`HttpOnly`, `SameSite=Strict`, thêm `Secure` trên HTTPS/Vercel, mật khẩu băm `scrypt`).
2. **Bản demo HTML tĩnh dự phòng (`demos/` — `[ARCHIVED]`):** đóng gói sẵn trong ZIP để tải về mở trực tiếp trên Chrome cục bộ khi không có mạng; **không còn phục vụ trên Vercel live sau khi re-deploy cấu hình mới** vì `vercel.json` đã tách `outputDirectory: "public"` và chặn thư mục `demos/`. Các tài khoản ở thanh xanh là mô phỏng bằng `localStorage`, không có xác thực máy chủ hay đồng bộ đa máy.

### Quy tắc cốt lõi của Sona V3

- **Tự nghe thử 22 lượt:** chỉ chấp nhận âm người đặt nghe từ `4/5` lượt trở lên. Dừng giữa chừng, đánh dấu từ `2/2` lượt im lặng trở lên hoặc không có âm nào đạt `4/5` thì không ghi đè hồ sơ cũ.
- **Gợi ý theo phòng với ngưỡng đồng ý:** quyền chia sẻ kết quả để gợi ý mặc định tắt. Quy ước thiết kế V3 chỉ gợi ý khi có **ít nhất 3 bạn cùng phòng** đều đồng ý chia sẻ và có đủ dữ liệu; khi chưa đủ, API ẩn luôn `coverage` bộ phận (trả `0`). Phòng ít người hơn vẫn đặt báo thức cá nhân bình thường.
- **Không lộ điểm bạn cùng phòng:** hệ thống không hiển thị bảng điểm chi tiết hay tổng lượt của người khác; chỉ trả trạng thái gợi ý (`solo`, `insufficient`, `incomplete`, `keep`, `suggest`) và tần số gợi ý (`Hz`). Trong lượt thử nhanh tại phòng (`trial`), tần số `hz`, số phản hồi và kết quả nghe chỉ trả về cho người tạo lượt thử.
- **Không tự động đổi âm:** thêm/gỡ thành viên, rời phòng, xóa phòng hay đổi gợi ý không tự sửa âm mặc định hoặc báo thức đã hẹn; người đặt tự quyết định.
- **Báo thức chủ động và an toàn:** mặc định chỉ báo bằng hình ảnh; muốn phát tiếng phải thử loa (xung 0,5 giây) và bật âm cho lần hẹn đó. Dừng bằng một thao tác hoặc tự dừng sau 60 giây. Chặn `measure` và `erase` khi đang có báo thức hoạt động (`409`).

### So sánh Before vs After (5 lượt âm chọn xen 5 lượt chuông thường)

| Chỉ số (đo khi đang thức, cố định loa, vị trí, âm lượng) | Chuông thường (trước) | Âm Sona chọn (sau) |
|---|---|---|
| Người đặt chuông nghe thấy | Chưa đo thực tế | Chưa đo thực tế |
| Tổng các bạn cùng phòng nghe thấy (`5 × số bạn`) | Chưa đo thực tế | Chưa đo thực tế |

Biểu mẫu đối chứng trắng và phiếu in A4 nằm tại [docs/qa/khao-sat-va-doi-chung.md](docs/qa/khao-sat-va-doi-chung.md) và [docs/qa/phieu-do-22-luot.html](docs/qa/phieu-do-22-luot.html).

---

## Bản demo HTML tĩnh dự phòng (tải ZIP / mở cục bộ)

Các tệp HTML dưới `demos/` được gắn nhãn **`[ARCHIVED]`** và **không được mở trực tiếp trên Vercel live** (sau khi re-deploy cấu hình mới, Vercel trả `404` cho `/demos/*`). Muốn xem ngoại tuyến, hãy tải ZIP về, giải nén và mở bằng Chrome:

1. [Tải bộ V3](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer-V3.zip), giải nén và mở **sona-profile.html** bằng Chrome.
2. Chọn **Xem hồ sơ**, đổi âm rồi chọn **Phòng mới**.
3. Mời một bạn, đổi tài khoản ở vùng xanh đậm để nhận lời mời, sau đó mở **Báo thức của tôi** và chọn **Thử sau 5 giây**.

| Phiên bản | Tải về | Mở sau khi giải nén | Tài liệu |
|---|---|---|---|
| V3 · Hồ sơ dùng lại ở nhiều phòng `[ARCHIVED]` | [ZIP](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer-V3.zip) | sona-profile.html | [Luồng V3](demos/SONA-V3.md) |
| V2 · Bốn tài khoản mô phỏng `[ARCHIVED]` | [ZIP](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer-V2.zip) | sona-room.html | [Luồng V2](demos/SONA-V2.md) |
| V1 · Ba người chung laptop `[ARCHIVED]` | [ZIP](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer.zip) | sona-demo.html | Mở sona-flow.html |

Xem thêm [điều kiện phát hành bản demo](demos/PRODUCTION.md) và [ghi chú bàn giao](.shared-memory/README.md).

---

## How to Run

### 1. Chạy ứng dụng Node cục bộ (`sona/`)

- **Yêu cầu:** Node.js **24.x** (đã kiểm trên `v24.20.0`, tích hợp sẵn `node:sqlite`).
- **Cài đặt:** không cần `.env`, không cần `npm install` để chạy cục bộ.
- **Khởi chạy:**

```bash
node sona/server.mjs
```

Sau đó mở trình duyệt tới `http://127.0.0.1:4317`.

- **Live link (Vercel production):** https://sona-v3-liard.vercel.app *(lưu ý: các thay đổi hardening Phase 1 cục bộ chưa được push / re-deploy lên URL này; đường dẫn `/demos/*` không phục vụ trên production vì Vercel đã tách `outputDirectory: "public"`).*

### 2. Build frontend tĩnh cho Vercel

```bash
npm run build
```

Lệnh này tạo thư mục `public/` chỉ gồm giao diện tĩnh (`index.html`, `app.js`, `intro.js`, `style.css` và `assets/` chứa font tự lưu + SVG Figma), tách hẳn khỏi mã backend, tài liệu và kiểm thử.

### 3. Chạy kiểm thử tự động

**Kiểm thử cục bộ (0 dependency, không cần `npm install`):**

```bash
npm test
```

Chạy `domain.test.mjs`, `api.test.mjs` và `evidence/contract.test.mjs` (**31/31 PASS**).

**Kiểm thử đầy đủ gồm Vercel adapter (`@vercel/blob`):**

```bash
npm ci
npm run test:vercel
```

Hoặc chạy gộp cả ba bộ không cần trình duyệt:

```bash
npm ci
npm run test:all
```

*(Gồm `npm test` + `npm run test:vercel` + `node demos/tests/core.cjs`.)*

**Kiểm thử E2E bằng Google Chrome (cần Playwright cài ngoài repo qua `NODE_PATH`):**

```bash
node sona/tests/e2e.cjs
```

**Kiểm thử bản demo HTML tĩnh cũ (chạy từ thư mục `demos/`):**

```bash
cd demos
node tests/core.cjs
node tests/profile.cjs
node tests/rooms.cjs
node tests/alarm.cjs
node tests/tabs.cjs
```

*(Các tệp `profile.cjs`, `rooms.cjs`, `alarm.cjs`, `tabs.cjs` cần Google Chrome và Playwright cài ngoài repo; chạy ở chế độ `--mute-audio` để kiểm logic.)*

Xem chi tiết kết quả chạy thật, danh sách ca biên đối chiếu và cổng chặn bản nộp tại [docs/qa/qa-report.md](docs/qa/qa-report.md) và [sona/tests/evidence/case-matrix.md](sona/tests/evidence/case-matrix.md).

---

## Tech Stack

- **Backend cục bộ:** Node.js 24 (`node:http`, `node:crypto` với `scrypt`, `node:sqlite`).
- **Triển khai web (Vercel):** Vercel Functions (Node.js 24, `api/index.mjs`) dùng chung `sona/domain.mjs` + Private Vercel Blob (`@vercel/blob`) với ghi có điều kiện (`ifMatch`).
- **Frontend:** Vanilla JavaScript, HTML, CSS, Web Audio API.
- **Bản demo dự phòng:** HTML/CSS/JS tĩnh và `localStorage` (lưu trữ tại `demos/`).
- **Kiểm thử:** `node:assert`, `node:test`, Playwright (ngoài repo) và Google Chrome.
- **AI / LLM trong sản phẩm:** không có.
- **Công nghệ Google trong tính năng lõi:** không có.

---

## AI Usage (MANDATORY)

| Công cụ | Thành viên | Mục đích sử dụng trong quá trình phát triển và QA |
|---|---|---|
| Claude Code | Long | Lập kế hoạch, rà soát thiết kế và mã nguồn, sinh ca biên trên fixture giả, hỗ trợ viết mã kiểm thử và tài liệu |
| Codex | Sơn | Lập kế hoạch, rà soát mã, sinh ca kiểm thử trên dữ liệu mô phỏng và hỗ trợ hoàn thiện tài liệu |
| Antigravity | Dũng | Thiết kế cấu trúc dữ liệu, xây dựng/rà soát backend API, kiểm thử và tổng hợp hồ sơ dự thi |
| Google AI Studio | Thảo | Hỗ trợ thiết kế luồng người dùng, giao diện và nội dung trình bày |

- **AI trong sản phẩm:** **không có**. Luật chọn âm và vòng đời báo thức viết bằng JavaScript thuần, xác định và kiểm chứng được.
- **Ghi chú thực tế trong kiểm thử QA:** CLI `claude -p` cục bộ báo chưa đăng nhập nên toàn bộ ca biên trong [sona/tests/evidence/case-matrix.md](sona/tests/evidence/case-matrix.md) được tính tay trực tiếp.
- **Dữ liệu đưa vào AI:** **không đưa dữ liệu người thật** hay thông tin cá nhân vào bất kỳ công cụ AI nào; mọi ca biên và kiểm thử đều chạy trên fixture giả.

---

## Pre-existing Code & Templates (MANDATORY)

- Commit đầu tiên `4cd7092` lúc `2026-12-26T08:23:46+07:00` chỉ là `Initial commit` tạo một dòng `# GDG6.3ASTRA` trong `README.md`; mã nguồn sản phẩm bắt đầu sau `08:35` ngày 26/12/2026.
- Các nhánh thử nghiệm/đã gộp cũ (`app/nghe-thu-ho-so`, `son/ca-kiem-tra`, `feat/*`) được **giữ nguyên trên GitHub** để bảo toàn lịch sử (không force-push). Các tệp kiểm thử và phiếu đo của bản mức phát `M1–M4` (`tests/chon-am/`, `docs/phieu-do.pdf`, `docs/phieu-do.html`) đã được gỡ khỏi `main` để tránh mâu thuẫn với bản `sona/`.
- Chỉ sử dụng API chuẩn của Node.js 24 (`node:http`, `node:sqlite`, `node:crypto`), API chuẩn của trình duyệt, Web Audio API, gói `@vercel/blob` (cho adapter triển khai Vercel tại `api/index.mjs`; bản chạy cục bộ `node sona/server.mjs` không cần gói ngoài), bộ font mã nguồn mở `Be Vietnam Pro`, `Outfit`, `JetBrains Mono` (Google Fonts, SIL OFL 1.1, tự lưu cục bộ trong `sona/assets/fonts/` để chạy ngoại tuyến và tuân thủ CSP), tài nguyên SVG từ bản thiết kế Figma của thành viên Thảo trong `sona/assets/`, và Playwright (cài ngoài repo) phục vụ kiểm thử E2E.

---

## Data & Responsibility

- **Tách bề mặt tĩnh & bảo mật HTTP (Hardening Phase 1):** `vercel.json` đặt `outputDirectory: "public"` (chỉ xuất 3 file frontend) và chặn truy cập trực tiếp vào `demos/`, `.shared-memory/`, `docs/`, `tests/`, `sona/`, `STATUS.md`, `README.md`; `.vercelignore` loại các thư mục đó khỏi gói triển khai. Cả `sona/server.mjs`, `api/index.mjs` và `vercel.json` đặt 5 security headers: `Cache-Control: no-store`, `Content-Security-Policy` (`default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy: microphone=()`.
- **Chống lạm dụng & giữ toàn vẹn trạng thái:** giới hạn tốc độ theo cửa sổ 60 giây (`auth`: 8 lượt/tài khoản, 30 lượt/IP; `measure`: 6 lượt/tài khoản → `429`), hàng đợi `scrypt` tối đa 4 tác vụ đồng thời / 16 chờ (`503` khi đầy), giới hạn body `< 16384` byte (`413`), tối đa 20 phòng sở hữu và 20 lời mời đang chờ (`409`). Chặn `measure` và `erase` khi báo thức đang hoạt động (`409`). Kiểm tra `Host`/`Origin`, cookie `HttpOnly; SameSite=Strict` (kèm `Secure` trên HTTPS/Vercel) và chống prototype pollution (`Object.create(null)`, `Object.hasOwn`).
- **Quyền riêng tư & dữ liệu đo:** bản cục bộ lưu `sona.sqlite` trên máy người dùng (`.gitignore` chặn commit); bản Vercel lưu trong Private Vercel Blob (`access: private`, ghi có điều kiện `ifMatch`). Ẩn `coverage` bộ phận (`0` nếu chưa đủ 3 bạn chia sẻ) và ẩn `trial.hz`/`count`/`heard` khỏi bạn cùng phòng. Phiếu đo chỉ dùng mã ẩn danh (`P1`–`P4`, `KS01`–`KS10`).
- **Giới hạn đã biết (nói thẳng):**
  - Ngưỡng `≥ 3` bạn cùng phòng chỉ **hạn chế suy đoán vô tình**, **không chống tấn công Sybil** (tạo tài khoản giả có chủ đích) trên bản web mở.
  - Khác biệt thiết bị, loa, âm lượng hệ thống và khoảng cách khiến gợi ý đa máy **chỉ mang tính tham khảo**. Backend API hỗ trợ trường tùy chọn `meta` (`speaker`, `systemVolume` 0–100) để lưu ngữ cảnh đo, tuy nhiên giao diện web hiện chưa có ô nhập trường này.
- **Không thu âm và không chẩn đoán:** Sona **không thu microphone**, **không đo thính lực**, không đưa ra kết luận y tế và **không hiển thị hay tuyên bố số dB ngoài đời**.
- **Phạm vi kết luận:** kết quả nghe thử và đối chứng chỉ phản ánh khả năng nghe thấy **khi đang thức** dưới đúng điều kiện thiết bị, loa, vị trí và âm lượng lúc đo; **không đảm bảo bạn cùng phòng sẽ ngủ tiếp**.
- **An toàn sử dụng:** âm phát ngắn ở mức nhỏ (`gain = 0.025`), có nút dừng tức thì; dừng ngay nếu có người khó chịu.
- **Giới hạn bản web:** **không dùng làm báo thức duy nhất** cho việc quan trọng. Bản web yêu cầu **luôn giữ tab mở và máy thức**; tải lại trang hoặc đổi phiên sẽ tắt âm theo chính sách trình duyệt và thiết kế an toàn.

---

## What's Next

- Push và re-deploy các thay đổi hardening Phase 1 lên Vercel, sau đó chạy lại smoke test và E2E.
- Hoàn tất khảo sát thực tế ít nhất 10 sinh viên ở ghép và chạy đo đối chứng 5+5 lượt trên thiết bị thật (cập nhật đầy đủ cả các ca kết quả xấu).
- Bổ sung ô nhập `speaker`/`systemVolume` trên UI web để ghi nhận ngữ cảnh đo vào trường `meta` có sẵn ở API.
- Thử nghiệm thực tế qua đêm với người tình nguyện đã đồng ý trước và luôn có báo thức dự phòng.
- Phát triển cơ chế báo thức gốc trên điện thoại (OS-level alarm) để không còn phụ thuộc vào việc giữ tab trình duyệt mở và máy tính không ngủ.

---

## Tài liệu tham chiếu trong repo

- [Trạng thái dự án](STATUS.md)
- [Phiếu đo 22 lượt và đối chứng in A4](docs/qa/phieu-do-22-luot.html)
- [Biểu mẫu khảo sát, đối chứng và kiểm tra âm vật lý](docs/qa/khao-sat-va-doi-chung.md)
- [Báo cáo QA độc lập](docs/qa/qa-report.md) · [Ma trận 25 ca đối chiếu (fixture)](sona/tests/evidence/case-matrix.md)
- [Luồng V3 (`[ARCHIVED]`)](demos/SONA-V3.md) · [Luồng V2 (`[ARCHIVED]`)](demos/SONA-V2.md) · [Điều kiện phát hành bản demo](demos/PRODUCTION.md) · [Ghi chú chung về demo](.shared-memory/README.md)
