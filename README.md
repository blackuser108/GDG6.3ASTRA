# GDG6.3ASTRA · Sona

> Sona giúp sinh viên ở chung phòng chọn âm báo thức cá nhân dựa trên lần tự nghe thử một lần (22 lượt), dùng lại hồ sơ ở nhiều phòng và giữ nguyên quyền tự quyết của người đặt chuông. **V3 là phiên bản hiện tại.**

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

- **V1:** Ba người nghe thử chung trên một laptop (`demos/Sona-Designer.zip`).
- **V2:** Mô phỏng bốn tài khoản và phòng chung trên một trình duyệt (`demos/Sona-Designer-V2.zip`).
- **V3 (hiện hành):** Đo một lần 22 lượt (4 tần số `800 / 1200 / 1800 / 2400 Hz` × 5 lượt + 2 lượt im lặng kín) để tạo hồ sơ cá nhân dùng lại ở mọi phòng.

### Hai bản chạy trong repository

1. **Ứng dụng Node cục bộ (`sona/`):** máy chủ HTTP cục bộ tại `http://127.0.0.1:4317` lưu dữ liệu trong `sona.sqlite` bằng `node:sqlite`, dùng **phiên đăng nhập cookie thật** (`HttpOnly`, `SameSite=Strict`, mật khẩu băm `scrypt`), tách biệt hoàn toàn với chế độ đổi tài khoản mô phỏng của bản HTML tĩnh. *(Đã hợp nhất đầy đủ Bộ A + Bộ B + Bộ C trên `main`; xem báo cáo xác minh tại [docs/qa/qa-report.md](docs/qa/qa-report.md).)*
2. **Bản demo HTML tĩnh dự phòng (`demos/`):** đóng gói sẵn trong ZIP để mở trực tiếp trên Chrome không cần cài đặt; các tài khoản ở thanh xanh là **tài khoản mô phỏng** lưu bằng `localStorage` trên cùng trình duyệt, không có xác thực máy chủ hay đồng bộ đa máy.

### Quy tắc cốt lõi của Sona V3

- **Tự nghe thử 22 lượt:** chỉ chấp nhận âm người đặt nghe từ `4/5` lượt trở lên. Dừng giữa chừng, đánh dấu từ `2/2` lượt im lặng trở lên hoặc không có âm nào đạt `4/5` thì không ghi đè hồ sơ cũ.
- **Gợi ý theo phòng với ngưỡng đồng ý:** quyền chia sẻ kết quả để gợi ý mặc định tắt. Quy ước thiết kế V3 chỉ gợi ý khi có **ít nhất 3 bạn cùng phòng** đều đồng ý chia sẻ và có đủ dữ liệu (nhằm hạn chế suy đoán điểm của từng cá nhân; chưa bảo đảm ẩn danh tuyệt đối). Phòng ít người hơn vẫn đặt báo thức cá nhân bình thường.
- **Không lộ điểm bạn cùng phòng:** hệ thống không hiển thị bảng điểm chi tiết của người khác; chỉ trả âm gợi ý và số người đồng ý.
- **Không tự động đổi âm:** thêm/gỡ thành viên, rời phòng, xóa phòng hay đổi gợi ý không tự sửa âm mặc định hoặc báo thức đã hẹn; người đặt tự quyết định.
- **Báo thức chủ động và an toàn:** mặc định chỉ báo bằng hình ảnh; muốn phát tiếng phải thử loa và bật âm cho lần hẹn đó. Dừng bằng một thao tác hoặc tự dừng sau 60 giây.

### So sánh Before vs After (5 lượt âm chọn xen 5 lượt chuông thường)

| Chỉ số (đo khi đang thức, cố định loa, vị trí, âm lượng) | Chuông thường (trước) | Âm Sona chọn (sau) |
|---|---|---|
| Người đặt chuông nghe thấy | Chưa đo thực tế | Chưa đo thực tế |
| Tổng các bạn cùng phòng nghe thấy (`5 × số bạn`) | Chưa đo thực tế | Chưa đo thực tế |

Biểu mẫu đối chứng trắng và phiếu in A4 nằm tại [docs/qa/khao-sat-va-doi-chung.md](docs/qa/khao-sat-va-doi-chung.md) và [docs/qa/phieu-do-22-luot.html](docs/qa/phieu-do-22-luot.html).

---

## Mở nhanh bản demo HTML tĩnh (giữ nguyên các bản V1 / V2 / V3)

[Tải bộ V3](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer-V3.zip), giải nén và mở **sona-profile.html** bằng Chrome. Chọn **Sơ đồ V3** để xem luồng. Không cần cài đặt.

1. Chọn **Xem hồ sơ**, đổi âm rồi chọn **Phòng mới**.
2. Mời một bạn, đổi tài khoản ở vùng xanh đậm để nhận lời mời.
3. Trở lại tài khoản đầu tiên, mở **Báo thức của tôi** và chọn **Thử sau 5 giây**.

| Phiên bản | Tải về | Mở sau khi giải nén | Tài liệu |
|---|---|---|---|
| V3 · Hồ sơ dùng lại ở nhiều phòng | [ZIP](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer-V3.zip) | sona-profile.html | [Luồng V3](demos/SONA-V3.md) |
| V2 · Bốn tài khoản mô phỏng | [ZIP](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer-V2.zip) | sona-room.html | [Luồng V2](demos/SONA-V2.md) |
| V1 · Ba người chung laptop | [ZIP](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer.zip) | sona-demo.html | Mở sona-flow.html |

V3 có tự nghe thử và thử loa bằng Web Audio. Báo thức mặc định chỉ hiển thị. Tải lại hoặc chuyển tài khoản sẽ tắt âm. Các tài khoản trong bản HTML được mô phỏng và dữ liệu lưu trong trình duyệt hiện tại. Xem [điều kiện phát hành](demos/PRODUCTION.md) và [ghi chú chung về demo](.shared-memory/README.md).

---

## How to Run

### 1. Chạy ứng dụng Node cục bộ (`sona/`)

- **Yêu cầu:** Node.js **24.x** (đã kiểm trên `v24.20.0`, tích hợp sẵn `node:sqlite`).
- **Cài đặt:** không cần `.env`, không cần `npm install` để chạy ứng dụng cục bộ.
- **Khởi chạy:**

```bash
node sona/server.mjs
```

Sau đó mở trình duyệt tới `http://127.0.0.1:4317`.

- **Live link (Vercel production):** https://sona-v3-liard.vercel.app (dùng chung frontend `sona/` + `sona/domain.mjs`, lưu trạng thái qua Vercel Function `api/index.mjs` + Private Vercel Blob; bản demo tĩnh dự phòng cũng mở được tại `/demos/sona-profile.html`).

### 2. Chạy kiểm thử tự động

**Bộ kiểm thử bản demo HTML cũ** (chạy từ thư mục `demos/`):

```bash
cd demos
node tests/core.cjs
node tests/profile.cjs
node tests/rooms.cjs
node tests/alarm.cjs
node tests/tabs.cjs
```

*(Các tệp `profile.cjs`, `rooms.cjs`, `alarm.cjs`, `tabs.cjs` cần Google Chrome và Playwright cài ngoài repo; chạy ở chế độ `--mute-audio` để kiểm logic.)*

**Bộ kiểm thử QA cho ứng dụng Node V3** (chạy từ thư mục gốc; `e2e.cjs` yêu cầu bản ráp đủ A+B+C và Playwright cài ngoài repo):

```bash
node --test sona/tests/domain.test.mjs sona/tests/api.test.mjs sona/tests/evidence/contract.test.mjs sona/tests/vercel-api.test.mjs
node sona/tests/e2e.cjs
```

Xem chi tiết kết quả chạy thật, danh sách ca biên đối chiếu và cổng chặn bản nộp tại [docs/qa/qa-report.md](docs/qa/qa-report.md) và [sona/tests/evidence/case-matrix.md](sona/tests/evidence/case-matrix.md).

---

## Tech Stack

- **Backend cục bộ:** Node.js 24 (`node:http`, `node:crypto` với `scrypt`, `node:sqlite`).
- **Triển khai web (Vercel):** Vercel Functions (Node.js 24, `api/index.mjs`) dùng chung `sona/domain.mjs` + Private Vercel Blob (`@vercel/blob`) với ghi có điều kiện (`ifMatch`).
- **Frontend:** Vanilla JavaScript, HTML, CSS, Web Audio API.
- **Bản demo dự phòng:** HTML/CSS/JS tĩnh và `localStorage`.
- **Kiểm thử:** `node:assert`, `node:test`, Playwright (ngoài repo) và Google Chrome.
- **AI / LLM trong sản phẩm:** không có.
- **Công nghệ Google trong tính năng lõi:** không có.

---

## AI Usage (MANDATORY)

| Công cụ | Mục đích sử dụng trong quá trình phát triển và QA |
|---|---|
| Claude Code | Lập kế hoạch, rà soát thiết kế và mã nguồn, sinh ca biên trên fixture giả, hỗ trợ viết mã kiểm thử và tài liệu |
| Codex | Lập kế hoạch, rà soát mã, sinh ca kiểm thử trên dữ liệu mô phỏng và hỗ trợ hoàn thiện tài liệu |
| Antigravity | Điều phối rà soát QA, kiểm tra tính nhất quán hợp đồng/tài liệu và tổng hợp hồ sơ dự thi |

- **AI trong sản phẩm:** **không có**. Luật chọn âm và vòng đời báo thức viết bằng JavaScript thuần, xác định và kiểm chứng được.
- **Ghi chú thực tế trong kiểm thử QA:** CLI `claude -p` cục bộ báo chưa đăng nhập nên toàn bộ ca biên trong [sona/tests/evidence/case-matrix.md](sona/tests/evidence/case-matrix.md) được tính tay trực tiếp.
- **Dữ liệu đưa vào AI:** **không đưa dữ liệu người thật** hay thông tin cá nhân vào bất kỳ công cụ AI nào; mọi ca biên và kiểm thử đều chạy trên fixture giả.

---

## Pre-existing Code & Templates (MANDATORY)

- Không sử dụng mã sản phẩm viết trước 08:35 ngày 26/12/2026.
- Chỉ sử dụng API chuẩn của Node.js 24 (`node:http`, `node:sqlite`, `node:crypto`), API chuẩn của trình duyệt, Web Audio API, gói `@vercel/blob` (cho adapter triển khai Vercel tại `api/index.mjs`; bản chạy cục bộ `node sona/server.mjs` không cần gói ngoài), bộ font mã nguồn mở `Be Vietnam Pro`, `Outfit`, `JetBrains Mono` (Google Fonts, SIL OFL 1.1, tự lưu cục bộ trong `sona/assets/fonts/` để chạy ngoại tuyến và tuân thủ CSP), tài nguyên SVG từ bản thiết kế Figma của thành viên Thảo trong `sona/assets/`, và Playwright (cài ngoài repo) phục vụ kiểm thử E2E.

---

## Data & Responsibility

- **Lưu trữ dữ liệu:** bản cục bộ lưu vào tệp `sona.sqlite` trên máy người dùng và **không đẩy lên repository**; bản deploy Vercel lưu trạng thái ứng dụng trong Private Vercel Blob (`access: private`, chỉ truy cập qua hàm phía máy chủ, không lộ điểm thành viên). Không lưu hay đẩy thông tin cá nhân của người tham gia lên repo công khai; phiếu đo chỉ dùng mã ẩn danh (`P1`–`P4`, `KS01`–`KS10`).
- **Không thu âm và không chẩn đoán:** Sona **không thu microphone**, **không đo thính lực**, không đưa ra kết luận y tế và **không hiển thị hay tuyên bố số dB ngoài đời**.
- **Phạm vi kết luận:** kết quả nghe thử và đối chứng chỉ phản ánh khả năng nghe thấy **khi đang thức** dưới đúng điều kiện thiết bị, loa, vị trí và âm lượng lúc đo; **không đảm bảo bạn cùng phòng sẽ ngủ tiếp**.
- **An toàn sử dụng:** âm phát ngắn ở mức nhỏ, có nút dừng tức thì; dừng ngay nếu có người khó chịu.
- **Giới hạn bản web:** **không dùng làm báo thức duy nhất** cho việc quan trọng. Bản web yêu cầu **luôn giữ tab mở và máy thức**; tải lại trang hoặc đổi phiên sẽ tắt âm theo chính sách trình duyệt và thiết kế an toàn.

---

## What's Next

- Hoàn tất khảo sát thực tế ít nhất 10 sinh viên ở ghép và chạy đo đối chứng 5+5 lượt trên thiết bị thật (cập nhật đầy đủ cả các ca kết quả xấu).
- Thử nghiệm thực tế qua đêm với người tình nguyện đã đồng ý trước và luôn có báo thức dự phòng.
- Phát triển cơ chế báo thức gốc trên điện thoại (OS-level alarm) để không còn phụ thuộc vào việc giữ tab trình duyệt mở và máy tính không ngủ.

---

## Tài liệu tham chiếu trong repo

- [Phiếu đo 22 lượt và đối chứng in A4](docs/qa/phieu-do-22-luot.html)
- [Biểu mẫu khảo sát, đối chứng và kiểm tra âm vật lý](docs/qa/khao-sat-va-doi-chung.md)
- [Báo cáo QA độc lập](docs/qa/qa-report.md) · [Ma trận 25 ca đối chiếu (fixture)](sona/tests/evidence/case-matrix.md)
- [Luồng V3](demos/SONA-V3.md) · [Luồng V2](demos/SONA-V2.md) · [Điều kiện phát hành](demos/PRODUCTION.md) · [Ghi chú chung về demo](.shared-memory/README.md)
