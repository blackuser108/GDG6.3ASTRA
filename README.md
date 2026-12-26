# GDG6.3ASTRA · Sona V3 — Chung một phòng, riêng một nhịp

> **MiniHack 2026: Student Life, Reimagined** (GDG on Campus VinUniversity × GDG on Campus HUST · 26/12/2026)  
> **Sona V3** giúp sinh viên ở ghép ký túc xá/phòng trọ chọn âm báo thức cá nhân dễ nghe hơn và ít làm phiền bạn cùng phòng hơn qua lần tự nghe thử mù một lần (22 lượt · chấm 4 mức nghe), tái sử dụng hồ sơ ở nhiều phòng, bảo vệ riêng tư bạn cùng phòng và giữ trọn quyền tự quyết của người đặt chuông. **V3 (`sona/` + Vercel) là phiên bản hiện hành.**

[![Live Demo](https://img.shields.io/badge/Live%20Production-sona--v3--liard.vercel.app-1D4ED8?style=flat-square)](https://sona-v3-liard.vercel.app)
[![Domain & API QA](https://img.shields.io/badge/Core%20Node%20QA-33%2F33%20PASS-65A30D?style=flat-square)](docs/qa/qa-report.md)
[![Runtime AI](https://img.shields.io/badge/Runtime%20LLM-0%20(Deterministic%20JS)-0F172A?style=flat-square)](#ai-usage-mandatory)
[![Figma](https://img.shields.io/badge/Design%20System-Figma%20Synced-2563EB?style=flat-square)](https://www.figma.com/design/qJU5wec8wiP8NW2vejx07I/Untitled?node-id=0-1)

- **Website triển khai thực tế (Vercel · `sin1`):** https://sona-v3-liard.vercel.app
- **Thiết kế UI/UX chuẩn (Figma):** https://www.figma.com/design/qJU5wec8wiP8NW2vejx07I/Untitled?node-id=0-1
- **Trạng thái dự án & bằng chứng QA:** [STATUS.md](STATUS.md) · [docs/qa/qa-report.md](docs/qa/qa-report.md)

---

## Team

| Thành viên | Trường | Vai trò |
|---|---|---|
| **Long** *(Trưởng nhóm)* | HUST | Điều phối, Frontend SPA chuẩn Figma, tích hợp & triển khai Vercel |
| **Dũng** | HUST | Web Audio API, thuật toán chọn âm (4 mức nghe), bảo mật & lưu dữ liệu cục bộ |
| **Sơn** | HUST | AI hỗ trợ phát triển, kiểm thử độc lập (25 ca biên, E2E) & tài liệu QA |
| **Thảo** | HUST | Thiết kế luồng trải nghiệm, hệ thống giao diện Figma, logo & slide |

---

## Problem

- **Công việc lặp lại gây khó chịu:** đặt báo thức buổi sáng khi ở chung phòng ký túc xá (4–8 người) hoặc nhà trọ ở ghép có giờ thức dậy khác nhau.
- **Người dùng mục tiêu:** sinh viên ở ghép cần dậy sớm hơn bạn cùng phòng; nhóm chịu ảnh hưởng trực tiếp là các bạn cùng phòng muốn ngủ tiếp.
- **Vấn đề thực tế:** người dậy sớm phải đánh đổi mỗi sáng giữa chuông to làm gián đoạn giấc ngủ cả phòng và chuông nhỏ/tắt chuông dễ ngủ quên.

### Bằng chứng khảo sát thực tế (Lớp IT1 · 26/12/2026 · Trả lời ẩn danh)

Nhóm thực hiện khảo sát nhanh ẩn danh trên lớp **IT1** ngày **26/12/2026** với **37 sinh viên trả lời**, trong đó **28 người đang ở ký túc xá hoặc trọ chung phòng** (mẫu phân tích chính) và **9 người không ở ghép** (không tính vào các câu hỏi sau).

![Biểu đồ số liệu khảo sát báo thức khi ở ghép — lớp IT1 ngày 26/12/2026](docs/diagrams/sona-survey-chart.svg)

| Câu hỏi khảo sát (`n = 28` sinh viên ở ghép · 37 tổng trả lời) | Kết quả chính |
|---|---|
| **Câu 2 · Bị chuông người khác đánh thức trong 7 ngày qua** | **22/28 người (79%)** bị đánh thức ít nhất 1 lần: `0 lần` **6/28 (21%)** · `1–2 lần` **10/28 (36%)** · `3–5 lần` **8/28 (29%)** · `Trên 5 lần` **4/28 (14%)** |
| **Câu 3 · Từng vặn nhỏ hoặc tắt chuông vì sợ phiền bạn cùng phòng** | **19/28 người (68%)** trả lời **Rồi** · `Chưa`: **9/28 (32%)** |
| **Câu 4 · Cách xoay xở hiện nay** *(chọn nhiều, tổng > 100%)* | **Đặt nhiều chuông liên tiếp 17/28 (61%)** · Để máy sát người **12/28 (43%)** · Đồng hồ/điện thoại rung **8/28 (29%)** · Nút bịt tai/tai nghe **7/28 (25%)** · Không làm gì **5/28 (18%)** · Hỏi giờ dậy **4/28 (14%)** · Khác **1/28 (4%)** |

> **Giới hạn bắt buộc của số liệu khảo sát:** (1) Khảo sát một lớp (`IT1`), **không đại diện cho sinh viên nói chung**; (2) Người trả lời tự nhớ lại 7 ngày qua nên có thể không chính xác tuyệt đối; (3) Tỉ lệ phần trăm đã làm tròn và tính trên đúng `28` người ở ghép (khi trình bày nói rõ dạng `22/28 người`).

---

## Solution

### 1. Kiến trúc hệ thống 3 tầng & Máy trạng thái báo thức (`sona/domain.mjs`)

Thay vì dùng AI/LLM gây tốn chi phí token hoặc rủi ro không xác định trong tác vụ báo thức, **Sona V3** gom toàn bộ quy tắc đo 22 lượt (4 mức nghe), thuật toán chọn âm bảo vệ riêng tư và máy trạng thái báo thức 8 pha vào một lõi JavaScript thuần duy nhất (`sona/domain.mjs`), dùng chung cho cả **Node.js 24 cục bộ (`sona/server.mjs` + SQLite WAL)** và **Vercel Production (`api/index.mjs` + Private Vercel Blob CAS)**.

![Kiến trúc 3 tầng, lưu trữ kép và máy trạng thái báo thức 8 pha — Sona V3](docs/diagrams/sona-architecture.svg)

### 2. Khác gì việc tự vặn nhỏ âm lượng + bật chuông to dần trên iOS/Android?

Báo thức gốc trên iOS/Android cho phép tự chỉnh âm lượng hoặc bật chuông tăng dần, nhưng **không có quy trình đo mù 22 lượt kèm 2 lượt im lặng** chống bấm đoán bừa, **không chấm độ rõ 4 mức nghe** để phá thế hòa khi mọi tần số đều nghe được, **không tự giữ hồ sơ cũ** khi đo hỏng hoặc dừng giữa chừng, và **không có luồng gợi ý theo tập thể phòng** bảo vệ điểm cá nhân của bạn cùng phòng.

### 3. Quy tắc cốt lõi của Sona V3

- **Tự nghe thử mù 22 lượt · 4 mức nghe (`profile` & `profileLoudness`):** phát ngẫu nhiên Fisher-Yates gồm 4 tần số sóng sin `800 / 1200 / 1800 / 2400 Hz × 5 lượt` + `2 lượt im lặng kín (hz = 0)` ở mức an toàn (`gain = 0.025`), kèm nút phát lại và chấm 4 mức nghe (`level: 0..3`, tổng `0..15`/tần số). Chỉ nhận tần số đạt **`>= 4/5` lượt**. Dừng giữa chừng, đánh dấu **`2/2` lượt im lặng** (`400`) hoặc `0` âm đạt chuẩn (`422`) đều **giữ nguyên hồ sơ cũ**. Đo lại tự reset `share = false` và tăng phiên bản phòng `rev`; chặn `measure`/`erase` khi đang có báo thức (`409`).
- **Gợi ý theo phòng bảo vệ riêng tư (`recommendRoom`):** quyền chia sẻ mặc định **TẮT** (opt-in). Chỉ gợi ý khi có **ít nhất 3 bạn cùng phòng** đều đồng ý chia sẻ (`share = true`, `protocol = 1`); khi chưa đủ 3 bạn, API ẩn luôn `coverage` bộ phận (trả `0`). Khi đủ dữ liệu 4 mức nghe, thuật toán ưu tiên cực tiểu hóa tổng mức nghe của bạn cùng phòng `Σ peerLoudness[hz]` (hoặc tổng lượt nghe nhị phân `Σ peerScores[hz]` khi chưa có đủ 4 mức), phá hòa theo điểm chủ → âm đang dùng → tần số thấp, và chỉ đề xuất khi chi phí thấp hơn nghiêm ngặt. Tuyệt đối **không lộ điểm từng bạn cùng phòng**; trong lượt thử tại phòng (`trial`), `hz`, `count` và `heard` chỉ trả về cho người tạo.
- **Quyền tự quyết & Báo thức an toàn 8 pha (`phase`):** thêm/gỡ thành viên hay đổi gợi ý **không tự sửa** âm mặc định hoặc báo thức đang hẹn; nút **Dùng lần này** kiểm tra phiên bản phòng `rev` (`409` nếu cũ). Báo thức mặc định **chỉ báo hình ảnh**; bật tiếng cần thử loa (`0,5s`) và bật chọn cho lần hẹn đó; tải lại trang tự tắt âm. Đồng bộ đa tab bằng `BroadcastChannel` + `Web Locks API`, tự dừng sau 60 giây (`unanswered`) hoặc chốt bỏ lỡ sau 15 giây (`missed`) kèm `endedAt`.

### 4. Đồ thị tri thức mã nguồn (Graphify AST Analysis · Commit `66b6f00`)

Trích xuất trực tiếp bằng **Graphify** (`graphifyy` · tree-sitter + Leiden clustering) trên 11 tệp mã nguồn lõi của phiên bản hiện hành xác nhận kiến trúc **DAG không vòng lặp phụ thuộc** gồm **221 đỉnh AST, 614 cạnh `EXTRACTED`, 10 cụm cộng đồng**, trong đó lõi nghiệp vụ `sona/domain.mjs` đạt độ gắn kết cao nhất (**`0.30`**) và tách biệt hoàn toàn khỏi I/O:

![Graphify Codebase Knowledge Graph — Sona V3 (221 AST nodes, 614 edges, 10 communities)](docs/diagrams/sona-knowledge-graph.svg)

### 5. Bằng chứng kiểm thử tự động & Hiện trạng đo đối chứng thực địa

| Hạng mục kiểm chứng | Phạm vi & đối tượng | Kết quả xác minh |
|---|---|---|
| **Kiểm thử lõi & hợp đồng (Node 24)** | `domain.test.mjs` (7), `api.test.mjs` (9), `evidence/contract.test.mjs` (17) — gồm 4-level tie-break, `meta`, rate-limit, privacy guard & vét cạn 1.296 tổ hợp | **33/33 PASS** (`exit 0` trên `66b6f00`) |
| **Adapter Vercel & Private Blob CAS** | `sona/tests/vercel-api.test.mjs` (8 test: `ifMatch` CAS + backoff, CSRF, 5 security headers, rate limit) | **8 test** *(cần `npm install` `@vercel/blob` để chạy cục bộ)* |
| **E2E Trình duyệt thật (Playwright + Chrome)** | `sona/tests/e2e.cjs` (4 context tách cookie, `--mute-audio`, 4-level test, `intro.js`, WCAG, `390×844` & `1366×768`) | **8 chặng** *(xem chi tiết tại [docs/qa/qa-report.md](docs/qa/qa-report.md))* |
| **Hồi quy bộ demo tĩnh `[ARCHIVED]`** | `demos/tests/{core,profile,rooms,alarm,tabs}.cjs` | **5/5 PASS** (`exit 0`) |

#### So sánh Before vs After (5 lượt âm chọn xen 5 lượt chuông thường — Đo khi thức)

| Chỉ số *(cố định loa, vị trí, âm lượng; đo khi đang thức)* | Chuông thường (trước) | Âm Sona chọn (sau) |
|---|---|---|
| Người đặt chuông nghe thấy | **chưa đo** | **chưa đo** |
| Tổng các bạn cùng phòng nghe thấy (`5 × số bạn`) | **chưa đo** | **chưa đo** |

*(Phiếu đối chứng trắng và mẫu in A4 nằm tại [docs/qa/khao-sat-va-doi-chung.md](docs/qa/khao-sat-va-doi-chung.md) và [docs/qa/phieu-do-22-luot.html](docs/qa/phieu-do-22-luot.html). Nhóm không thay thế số đo thực địa bằng dữ liệu mô phỏng.)*

### 6. Lộ trình V1 → V2 → V3 & Bản demo HTML tĩnh dự phòng (`[ARCHIVED]`)

Các tệp HTML dưới `demos/` được gắn nhãn **`[ARCHIVED]`** và **không được phục vụ trên Vercel live** (`vercel.json` tách `outputDirectory: "public"` và chặn `/demos/*`). Muốn xem ngoại tuyến không cần mạng, tải ZIP về giải nén và mở bằng Chrome:

| Phiên bản | Tải về | Mở sau khi giải nén | Tài liệu |
|---|---|---|---|
| **V3 · Hồ sơ 22 lượt dùng lại ở nhiều phòng `[ARCHIVED]`** | [ZIP](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer-V3.zip) | `sona-profile.html` | [Luồng V3](demos/SONA-V3.md) |
| **V2 · Bốn tài khoản mô phỏng `[ARCHIVED]`** | [ZIP](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer-V2.zip) | `sona-room.html` | [Luồng V2](demos/SONA-V2.md) |
| **V1 · Ba người chung laptop `[ARCHIVED]`** | [ZIP](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer.zip) | `sona-demo.html` | `sona-flow.html` |

---

## How to Run

### 1. Truy cập bản triển khai trực tuyến
- **Live Production (Vercel):** https://sona-v3-liard.vercel.app

### 2. Chạy máy chủ cục bộ Node.js 24 (`sona/` — 0 thư viện ngoài, không cần `.env`)

- **Yêu cầu:** Node.js **24.x** (đã kiểm trên `v24.20.0` và `v24.24.0`, tích hợp sẵn `node:sqlite`).
- **Khởi chạy:**

```bash
node sona/server.mjs
```

Mở trình duyệt tới `http://127.0.0.1:4317`.

### 3. Chạy kiểm thử tự động

```bash
# Kiểm thử lõi domain, API cục bộ và 25 ca hợp đồng (33/33 PASS không cần npm install)
node --test sona/tests/domain.test.mjs sona/tests/api.test.mjs sona/tests/evidence/contract.test.mjs

# Kiểm thử Vercel API adapter (yêu cầu npm install để có @vercel/blob)
node --test sona/tests/vercel-api.test.mjs

# Kiểm thử E2E Playwright + Chrome thật (--mute-audio, yêu cầu Playwright ngoài repo)
node sona/tests/e2e.cjs
```

---

## Tech Stack

- **Lõi nghiệp vụ chung:** Vanilla JavaScript ESM (`sona/domain.mjs`) — 0 phụ thuộc ngoài, 0 chi phí API LLM runtime (ước tính hạ tầng vận hành ~26–112 VNĐ/sinh viên/tháng khi mở rộng quy mô).
- **Backend cục bộ:** Node.js 24 (`node:http`, `node:crypto` `scrypt`, `node:sqlite` WAL + `BEGIN IMMEDIATE`).
- **Triển khai đám mây:** Vercel Functions Node.js 24 (`api/index.mjs`, region `sin1`) + Private Vercel Blob (`@vercel/blob`, ghi có điều kiện `ifMatch`) + bề mặt tĩnh tách biệt `public/`.
- **Frontend:** Vanilla HTML5, CSS3, JavaScript, Web Audio API (`OscillatorNode`, `GainNode`), Canvas motion intro (`sona/intro.js`), `BroadcastChannel`, `Web Locks API`, logo & SVG Figma, 16 font `.woff2` tự lưu nội bộ.
- **Kiểm thử & Phân tích:** `node:test`, `node:assert`, Playwright + Google Chrome, Graphify (`graphifyy`).
- **AI / LLM trong sản phẩm:** **không có**.
- **Công nghệ Google trong tính năng lõi:** không có (chỉ dùng Google Fonts mã nguồn mở SIL OFL 1.1 tự lưu cục bộ).

---

## AI Usage (MANDATORY)

| Công cụ AI | Mục đích sử dụng trong quá trình phát triển và QA |
|---|---|
| **Claude Code** | Lập kế hoạch, rà soát thiết kế và mã nguồn, hardening bảo mật, sinh fixture kiểm thử, hỗ trợ viết test và tài liệu |
| **Codex** | Lập kế hoạch, rà soát mã nguồn, sinh ca kiểm thử trên dữ liệu mô phỏng và hoàn thiện tài liệu |
| **Antigravity** | Điều phối tích hợp A+B+C, chuyển giao hệ thống giao diện Figma, triển khai Vercel Private Blob, vẽ sơ đồ tài liệu và tổng hợp báo cáo |

- **AI trong sản phẩm:** **không có**. Luật đo 22 lượt 4 mức nghe, `recommendRoom()` và vòng đời báo thức viết hoàn toàn bằng JavaScript xác định.
- **Đối chiếu thủ công QA:** CLI `claude -p` cục bộ báo chưa đăng nhập nên toàn bộ 25 ca biên trong [sona/tests/evidence/case-matrix.md](sona/tests/evidence/case-matrix.md) được tính tay trực tiếp.
- **Dữ liệu đưa vào AI:** **không đưa dữ liệu người thật** hay thông tin cá nhân vào bất kỳ công cụ AI nào; kiểm thử chạy trên fixture giả và khảo sát lớp IT1 chỉ lưu thống kê tổng hợp ẩn danh.

---

## Pre-existing Code & Templates (MANDATORY)

- Không sử dụng mã sản phẩm viết trước **08:35 ngày 26/12/2026**.
- Chỉ sử dụng API chuẩn của Node.js 24 (`node:http`, `node:sqlite`, `node:crypto`), Web APIs chuẩn trình duyệt, gói `@vercel/blob` cho adapter triển khai Vercel tại `api/index.mjs` (bản chạy cục bộ `node sona/server.mjs` không cần gói ngoài), 3 bộ font mã nguồn mở `Be Vietnam Pro`, `Outfit`, `JetBrains Mono` (Google Fonts, SIL OFL 1.1, tự lưu trong `sona/assets/fonts/`), tài nguyên SVG/logo xuất từ thiết kế Figma của thành viên Thảo trong `sona/assets/`, và Playwright / `graphifyy` (cài ngoài repo) phục vụ kiểm thử và sinh đồ thị tài liệu.

---

## Data & Responsibility

- **Tách bề mặt tĩnh & 5 security headers (Hardening Phase 1):** `vercel.json` đặt `outputDirectory: "public"` và chặn truy cập trực tiếp `demos/`, `.shared-memory/`, `docs/`, `tests/`, `sona/`, `STATUS.md`, `README.md`; `.vercelignore` loại các thư mục đó khỏi gói triển khai. Cả `sona/server.mjs`, `api/index.mjs` và `vercel.json` đặt 5 header bảo mật: `Cache-Control: no-store`, `Content-Security-Policy` (`default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy: microphone=()`.
- **Chống lạm dụng & toàn vẹn dữ liệu:** rate limit cửa sổ 60s (`auth`: 8 lượt/tài khoản, 30 lượt/IP; `measure`: 6 lượt/tài khoản → `429`), hàng đợi `scrypt` tối đa 4 tác vụ đồng thời / 16 chờ (`503`), body `< 16384` byte (`413`), tối đa 20 phòng sở hữu và 20 lời mời chờ (`409`), chặn `measure`/`erase` khi báo thức đang chạy (`409`), chống prototype pollution (`Object.create(null)`, `Object.hasOwn`).
- **Quyền riêng tư & giới hạn đã biết (nói thẳng):**
  - Bản cục bộ lưu `sona.sqlite` trên máy người dùng (bị `.gitignore` chặn); bản Vercel lưu trong Private Vercel Blob (`access: private`, `ifMatch`). Ẩn `coverage` bộ phận (`0` nếu chưa đủ 3 bạn chia sẻ) và ẩn `trial.hz`/`count`/`heard` khỏi bạn cùng phòng.
  - Ngưỡng `≥ 3` bạn chỉ **hạn chế suy đoán vô tình**, **không chống tấn công Sybil** (tạo tài khoản giả có chủ đích) trên bản web mở.
  - Khác biệt thiết bị, loa, âm lượng hệ thống và khoảng cách khiến gợi ý đa máy **chỉ mang tính tham khảo** (API hỗ trợ `meta`: `speaker`, `systemVolume` 0–100; UI web chưa có ô nhập).
  - Số liệu khảo sát `22/28` thuộc một lớp (`IT1`), không đại diện cho sinh viên nói chung.
- **Không thu âm & không chẩn đoán:** Sona **không thu microphone**, **không đo thính lực**, không đưa ra kết luận y tế và **không tuyên bố số dB ngoài đời**.
- **An toàn & giới hạn bản web:** kết quả đo chỉ phản ánh khả năng nghe **khi đang thức**; **không đảm bảo bạn cùng phòng sẽ ngủ tiếp**. Âm phát ngắn ở mức nhỏ (`gain = 0.025`), dừng ngay nếu khó chịu. **Không dùng làm báo thức duy nhất** cho việc quan trọng; bản web yêu cầu **giữ tab mở và máy thức** và tự tắt âm khi tải lại trang.

---

## What's Next

1. **Hoàn tất thực nghiệm loa vật lý:** đo đối chứng 5+5 lượt khi thức trên thiết bị thật tại KTX HUST và VinUniversity (cập nhật cả ca kết quả xấu) và mở rộng khảo sát vượt ra ngoài lớp IT1.
2. **Bổ sung ngữ cảnh thiết bị trên UI:** thêm ô nhập `speaker`/`systemVolume` trên giao diện web để lưu vào trường `meta` đã có sẵn ở API.
3. **Báo thức gốc hệ điều hành (OS-level alarm):** phát triển ứng dụng di động (Android `AlarmManager` / iOS `AlarmKit`) để không còn phụ thuộc giữ tab mở/máy thức, kết hợp chuyển lưu trữ đám mây sang PostgreSQL khi mở rộng quy mô.

---

## Tài liệu tham chiếu trong repo

- [Trạng thái dự án](STATUS.md) · [Báo cáo QA độc lập](docs/qa/qa-report.md) · [Ma trận 25 ca đối chiếu](sona/tests/evidence/case-matrix.md)
- [Biểu mẫu khảo sát, đối chứng và kiểm tra âm vật lý](docs/qa/khao-sat-va-doi-chung.md) · [Phiếu đo 22 lượt in A4](docs/qa/phieu-do-22-luot.html)
- [Biểu đồ khảo sát IT1 (SVG)](docs/diagrams/sona-survey-chart.svg) · [Sơ đồ kiến trúc 3 tầng (SVG)](docs/diagrams/sona-architecture.svg) · [Đồ thị tri thức Graphify (SVG)](docs/diagrams/sona-knowledge-graph.svg)
- [Luồng V3 (`[ARCHIVED]`)](demos/SONA-V3.md) · [Luồng V2 (`[ARCHIVED]`)](demos/SONA-V2.md) · [Điều kiện phát hành bản demo](demos/PRODUCTION.md) · [Ghi chú chung](.shared-memory/README.md)