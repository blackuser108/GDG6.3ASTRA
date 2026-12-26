# Shared Project Memory — Sona V3 (Team Handoff)

- **Cập nhật:** 2026-12-26 13:47 +07:00
- **Nhánh chính:** `main` (đã đồng bộ đủ A Frontend + B Backend + C QA + Vercel deploy)

## Kiến trúc & Hợp đồng đã khóa trên `main`
- **Mô hình đo (V3):** 22 lượt gồm 4 tần số `800 / 1200 / 1800 / 2400 Hz` × 5 lượt + 2 lượt im lặng (`hz: 0`). Chỉ giữ âm đạt `>= 4/5`; đánh dấu `2/2` im lặng hoặc không có âm đạt chuẩn sẽ không ghi đè hồ sơ cũ.
- **Ngưỡng gợi ý phòng:** yêu cầu tối thiểu **3 bạn cùng phòng** đều bật chia sẻ (`share: true`, `protocol: 1`); API trả `recommendationStatus` (`solo` | `insufficient` | `incomplete` | `keep` | `suggest`) và chỉ trả `recommendation` (Hz) mà **không lộ điểm từng cá nhân**.
- **Báo thức:** mặc định chỉ báo hình ảnh; muốn phát âm cần thử loa và bật âm cho từng lần hẹn; lưu `alarm.endedAt` khi kết thúc; tắt âm khi reload hoặc đổi phiên.
- **Hai chế độ chạy chung 1 codebase (`sona/domain.mjs` + `sona/`):**
  1. Cục bộ: `node sona/server.mjs` → `http://127.0.0.1:4317` (`node:sqlite`, không cần phụ thuộc ngoài).
  2. Production web: https://sona-v3-liard.vercel.app (`api/index.mjs` + `vercel.json` + Private Vercel Blob `@vercel/blob` với CAS `ifMatch`, `Accept-Encoding: identity`, fallback `head()` chống weak gzip ETag, cookie `HttpOnly; SameSite=Strict; Secure`, kiểm tra `Origin`).
- **Nhánh tham khảo khác:** bản React thử nghiệm theo mức phát âm lượng được giữ nguyên trên nhánh `app/nghe-thu-ho-so` (không ghi đè).

## Kết quả kiểm chứng gần nhất (sau hardening Phase 1 cục bộ — chưa push/re-deploy Vercel)
- **Tình trạng Phase 1:** `vercel.json` tách `outputDirectory: "public"` + `.vercelignore`, chặn `/demos/`, `/docs/`, `/.shared-memory/`, `/tests/`, `/sona/`, `STATUS.md`, `README.md`; 5 security headers (`Permissions-Policy: microphone=()`, `Referrer-Policy: no-referrer`, `CSP`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`); chặn `measure`/`erase` khi hẹn; rate-limit `auth`/`measure` + semaphore `scrypt`; ẩn `coverage` bộ phận & ẩn `trial.hz`/`count`/`heard` khỏi bạn cùng phòng; hỗ trợ `meta` tùy chọn ở API.
- `npm test` (`domain.test.mjs`, `api.test.mjs`, `evidence/contract.test.mjs`): **31/31 PASS** (0 fail, Node `v24.20.0`).
- `npm run test:vercel` (`vercel-api.test.mjs`): **8/8 PASS** (0 fail, Node `v24.20.0`).
- `node demos/tests/core.cjs`: **PASS** (0 fail, Node `v24.20.0`).
- `node sona/tests/e2e.cjs` (Chrome `--mute-audio`, 4 phiên cookie tách biệt, `390x844` & `1366x768`): **8/8 PASS**, `0 pageerror`, `0` unexpected `console.error` *(kết quả Phase 1 với Playwright ngoài repo)*.
- **Lưu ý live:** bản demo HTML tĩnh (`demos/`) **không còn mở trên Vercel live** sau khi re-deploy cấu hình `outputDirectory: "public"`. Mốc smoke test Vercel cũ (`6cf6e51`) cần chạy lại sau khi push & re-deploy hardening Phase 1.

## Chưa xác minh bằng tự động hóa / Việc tiếp theo của team
1. **Kiểm tra loa vật lý thật** trên điện thoại và laptop ở khoảng cách giường ký túc xá (toàn bộ E2E chạy `--mute-audio`; không tự suy diễn hiệu quả đánh thức khi ngủ).
2. **Khảo sát thực tế (>=10 sinh viên ở ghép)** và **đo đối chứng 5+5 lượt** (âm chọn vs chuông thường khi đang thức) rồi điền số liệu thật vào `docs/qa/khao-sat-va-doi-chung.md` và `README.md`.
3. **Slide 5–7 trang + video demo dự phòng 1–2 phút** trước mốc chốt code nội bộ `15:05` và hạn nộp `15:30`.
