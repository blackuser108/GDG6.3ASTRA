# Trạng thái Phase 1: tự nghe thử và lưu hồ sơ

Cập nhật 26/12/2026. Trạng thái: code xong, chờ QA.

## Đã làm

- Nghe thử 20 lượt bằng âm thật: 800, 1200, 1800, 2400 Hz, mỗi mẫu 5 lượt, thứ tự ngẫu nhiên.
- Mỗi lượt dài 5 giây. Âm dài 1 giây, bắt đầu ở thời điểm ngẫu nhiên trong lượt để không đoán được theo nhịp.
- Mức phát 1–10, mặc định 4, có âm 1000 Hz để chỉnh mức trước khi thử. Bốn mẫu luôn có cùng độ lớn tín hiệu.
- Ghi lượt nghe khi đang phát, xem lại và sửa trước khi nộp. Nộp 0 lượt vẫn được.
- Gợi ý mẫu nghe được nhiều lượt nhất trong các mẫu từ 4/5. Bằng nhau thì lấy tần số thấp hơn. Chỉ đổi được sang mẫu từ 4/5.
- Không mẫu nào đạt 4/5 thì không lưu và mời chỉnh mức phát. Cả bốn mẫu 5/5 thì mời giảm mức phát, người dùng vẫn có thể tự chọn âm để lưu.
- Nhiều hồ sơ trên một laptop, có ghi rõ là mô phỏng. Khóa chuyển hồ sơ khi đang thử.

## Lệnh

| Việc | Lệnh |
|---|---|
| Cài | `npm install` |
| Chạy | `npm run dev`, mở http://localhost:5173 |
| Kiểm thử | `npm test` |
| Build | `npm run build` |

## Các file chính

- `src/logic/listening.js`: xếp lượt, đếm, gợi ý âm. Chạy được bằng Node. Bộ ca của Sơn nối vào `computeUserCounts` ở đây.
- `src/audio/player.js`: phát âm bằng Web Audio API.
- `src/data/store.js`: đọc, ghi hồ sơ.
- `src/App.jsx`, `src/ui/`: giao diện.
- `tests/nghe-thu/`: kiểm thử, dùng số giả lập.

## Dữ liệu được lưu thế nào

- Lưu trong localStorage, khóa `sona.profiles.v3`, cấu trúc `3.0-profile` theo T-003 của Dũng.
- `users[id].profile`: số lượt nghe từng mẫu, âm đã chọn, thiết bị, độ lớn phát, âm lượng máy, ngày thử. Mức 1–10 trên màn hình tính ra từ `gain`.
- `volumeLevel` là âm lượng máy do người dùng tự ghi, để trống nếu không ghi.
- `calibrationSessions`: thứ tự phát và các lượt đã nghe của những lần thử đã lưu, để đối chiếu lại số đếm.
- Lần thử bị dừng hoặc bị bỏ thì không ghi gì.
- Không có dữ liệu mẫu trong ứng dụng.

## Chưa làm

- Phòng, thành viên, gợi ý theo phòng (Phase 2). Hẹn giờ (Phase 3). Thử trong phòng, so với chuông thường (Phase 4).
- Chưa có nút xóa hồ sơ.

## Cần biết

- Khóa lưu trùng với demo `sona-profile.html` nhưng khác cấu trúc. Mở demo từ cùng địa chỉ với ứng dụng thì demo báo lỗi. Mở demo bằng file như hướng dẫn trong README thì không sao.
- Hồ sơ gắn với địa chỉ và cổng. Đổi cổng, đổi trình duyệt thì không thấy hồ sơ cũ.
- Kết quả chỉ đúng cho lúc đang thức. Sona không đo độ lớn thật của âm phát ra.

## Thư viện, template và AI

- Thư viện: React, React DOM, Vite, @vitejs/plugin-react, Tailwind CSS, @tailwindcss/vite. Phiên bản ghi trong `package.json`.
- Không dùng template. Màu, bố cục và mặt đồng hồ lấy từ `demos/sona-profile.html` của nhóm.
- Claude Code (Claude Opus 5.6) viết code, test và tài liệu này, rồi tự kiểm tra trong trình duyệt. Nhóm quyết định phạm vi, luật và nghiệm thu.
- Không có AI trong sản phẩm.
