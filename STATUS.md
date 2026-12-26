# STATUS · Sona V3 (`main`)

Cập nhật: 26/12/2026 (sau hardening Phase 1 cục bộ, chưa push / chưa re-deploy Vercel).

## Kiến trúc hiện hành trên `main`
- **Sản phẩm chính:** `sona/` (`index.html`, `app.js`, `style.css`, `domain.mjs`, `server.mjs`) theo trục tần số `800 / 1200 / 1800 / 2400 Hz` (22 lượt = 4×5 + 2 lượt im lặng).
- **Triển khai Vercel:** `api/index.mjs` + `vercel.json` (`buildCommand: "npm run build"`, `outputDirectory: "public"` chỉ xuất 3 file tĩnh, chặn `/demos/`, `/docs/`, `/.shared-memory/`, `/tests/`, `/sona/`, `STATUS.md`, `README.md`).
- **Tài liệu dự phòng:** `demos/` đánh dấu `[ARCHIVED — bản mẫu HTML tĩnh dự phòng]`, chỉ tải ZIP/mở cục bộ.
- **Đã dọn split-brain:** xóa `tests/chon-am/`, `docs/phieu-do.pdf`, `docs/phieu-do.html` khỏi `main` (lịch sử bản mức phát `M1–M4` giữ nguyên trên `app/nghe-thu-ho-so` và `son/ca-kiem-tra`).

## Hardening Phase 1 đã áp dụng cục bộ
- 5 security headers (`Cache-Control: no-store`, `CSP`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy: microphone=()`).
- Chặn `measure` và `erase` khi báo thức đang hoạt động (`409`).
- Rate-limit 60s (`auth` 8/user, 30/IP; `measure` 6/user → `429`) và giới hạn `scrypt` (4 đồng thời, 16 chờ → `503`).
- Giới hạn tài nguyên (`body < 16384` byte, 20 phòng sở hữu, 20 lời mời chờ).
- Ẩn `coverage` bộ phận (`0` nếu chưa đủ 3 bạn chia sẻ) và ẩn `trial.hz`/`count`/`heard` với bạn cùng phòng.
- Hỗ trợ tùy chọn `meta` (`speaker`, `systemVolume`) ở `domain.mjs`/API (UI web chưa có ô nhập).

## Kiểm chứng đã chạy (Node `v24.20.0`)
| Lệnh | Kết quả |
|---|---|
| `npm test` (0 dependency, `domain` + `api` + `contract`) | **31/31 PASS** (exit 0) |
| `npm run test:vercel` (`vercel-api.test.mjs`) | **8/8 PASS** (exit 0) |
| `node demos/tests/core.cjs` | **PASS** (exit 0) |
| `node sona/tests/e2e.cjs` (Chrome `--mute-audio`, Playwright ngoài repo) | **8/8 PASS** *(kết quả Phase 1; chưa chạy lại trong phiên chỉ sửa docs)* |

Chi tiết đối chiếu và mốc thời gian xem [docs/qa/qa-report.md](docs/qa/qa-report.md).

## Chưa đo / Chờ nhóm thực hiện
- Khảo sát sinh viên ở ghép: **CHƯA ĐO (0/10)** ([khao-sat-va-doi-chung.md](docs/qa/khao-sat-va-doi-chung.md)).
- Đo đối chứng 5+5 trong phòng & kiểm tra loa vật lý: **CHƯA ĐO**.
- Video dự phòng 1–2 phút: **CHƯA BÀN GIAO**.
- Push & re-deploy các commit hardening Phase 1 lên Vercel (`https://sona-v3-liard.vercel.app`).

## AI Usage
| Công cụ | Mục đích |
|---|---|
| Claude Code | Lập kế hoạch, rà soát mã nguồn, sinh ca biên trên fixture giả, hỗ trợ viết mã kiểm thử và tài liệu *(phần từng thành viên chờ nhóm xác nhận)* |
| Codex | Lập kế hoạch, rà soát mã, sinh ca kiểm thử trên dữ liệu mô phỏng và hỗ trợ hoàn thiện tài liệu *(chờ nhóm xác nhận)* |
| Antigravity | Điều phối rà soát QA, kiểm tra tính nhất quán hợp đồng/tài liệu và tổng hợp hồ sơ dự thi *(chờ nhóm xác nhận)* |
