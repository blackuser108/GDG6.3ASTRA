# Sona · Bàn giao V3 cho team

[Tải V3](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer-V3.zip) và giải nén toàn bộ. Mở **sona-profile.html** bằng Chrome, giữ **sona-core.js** cùng thư mục. [Hướng dẫn từng màn hình](../demos/SONA-V3.md) · [Phản biện](../demos/REVIEW.md) · [Điều kiện phát hành](../demos/PRODUCTION.md)

## Những điểm cần giữ khi triển khai

- V1 dùng một laptop, V2 mô phỏng bốn tài khoản. **V3 là luồng hiện tại.** Hồ sơ thuộc từng người. Thêm, gỡ thành viên hoặc đổi phòng không bắt đo lại và không tự đổi âm đã hẹn.
- Mỗi người nghe 22 lượt gồm 4 tần số × 5 và 2 lượt im lặng. Âm phải đạt tối thiểu 4/5. Dừng hoặc thử không đạt vẫn giữ kết quả cũ.
- Trong demo, gợi ý chỉ hiện khi có ít nhất ba bạn cùng phòng, tất cả đã chia sẻ và có kết quả. Đây là lựa chọn của prototype. Phòng ít người vẫn đặt báo thức cá nhân được.
- Mặc định chỉ hiện trên màn hình. Để có tiếng, thử loa rồi bật âm cho lần hẹn đó. Đổi tài khoản hoặc tải lại sẽ tắt âm. Nếu tab khác thay đổi dữ liệu, tab cũ dừng và yêu cầu tải lại.

## Kiểm thử và việc tiếp theo

Cả 5 bộ trong [demos/tests](../demos/tests) đã qua. Node kiểm tra 1.296 tổ hợp điểm. Chrome kiểm tra hồ sơ, phòng, báo thức và hủy lịch giữa hai tab. Các ca âm thanh chạy tắt tiếng. Chưa xác minh loa thật hoặc đồng bộ nhiều máy. Tài khoản và lưu trữ trong HTML chỉ phục vụ demo.

Khi tích hợp, đối chiếu [schema T-003](../docs/T-003-data-schema.md) và [phiên mẫu](../docs/sample-session.json). Demo lưu điểm bằng mảng theo thứ tự 800, 1200, 1800, 2400 Hz. T-003 dùng khóa tần số. Cần chuyển đổi rõ ràng và kiểm tra hai chiều trước khi dùng chung dữ liệu.

## Trạng thái triển khai và bàn giao (26/12/2026)

- **Bản hợp nhất trên `main`:** đã gộp đủ Frontend (`feat/sona-ui`), Backend (`feat/sona-api`), QA độc lập (`feat/sona-evidence`) và adapter triển khai Vercel (`api/index.mjs`, `vercel.json`).
- **Live production (Vercel):** https://sona-v3-liard.vercel.app *(dùng chung `sona/` + `sona/domain.mjs`, lưu trạng thái trên Private Vercel Blob; **chưa push/re-deploy hardening Phase 1**).* Demo HTML tĩnh (`demos/`, đã gắn `[ARCHIVED]`) chỉ tải ZIP hoặc mở cục bộ, **không còn phục vụ trên Vercel** vì `outputDirectory: "public"` đã chặn thư mục `demos/`.
- **Chạy cục bộ:** `node sona/server.mjs` tại `http://127.0.0.1:4317` (Node.js 24, `node:sqlite`, không cần cài gói ngoài).
- **Build frontend tĩnh Vercel:** `npm run build` (xuất `public/` chỉ gồm `index.html`, `app.js`, `style.css`).
- **Kiểm thử đã qua (sau hardening Phase 1 + mở rộng test Phase 3 cục bộ, Node `v24.20.0`):** `31/31` local (`npm test`) + `8/8` Vercel adapter (`npm run test:vercel`) + `node demos/tests/core.cjs` PASS + `8/8` Playwright E2E (`sona/tests/e2e.cjs`, chạy với Playwright ngoài repo trên giao diện Figma `57377c6`).
- **Lịch sử checkpoint sạch cho team:** xem thư mục [sessions](sessions/).
