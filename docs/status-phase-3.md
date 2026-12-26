# Trạng thái Phase 3: hẹn giờ và chuông to dần

Cập nhật 26/12/2026. Trạng thái: code xong, chờ QA.

## Đã làm

- Mỗi hồ sơ đặt một giờ, hủy được, thấy thời gian còn lại. Giờ đã qua thì ghi rõ là ngày mai.
- "Thử sau 5 giây" lưu riêng, không đụng tới giờ đã đặt.
- Chuông bắt đầu từ mức đã lưu, to dần trong 30 giây tới mức trần, tự dừng sau 60 giây. Mức trần bằng mức to nhất của phần nghe thử.
- Mức bắt đầu được chép lại lúc hẹn. Đo lại sau đó không làm đổi chuông đã hẹn.
- Lưu phản hồi: giờ đặt, giờ reo, giờ bấm, mức phát lúc bấm. Không ai bấm thì ghi "không phản hồi".
- Tải lại trang khi đang hẹn: ứng dụng báo cần bấm một lần để bật âm. Tới giờ mà chưa bật thì vẫn hiện màn hình reo kèm nút bật âm. Quá 60 giây thì ghi là bị lỡ.
- Hai hồ sơ reo cùng lúc thì lần lượt mỗi chuông một tiếng, nên âm không cộng dồn vượt trần.
- Mở hai tab thì chỉ một tab phát chuông: tab được bấm hẹn giờ hoặc bật âm sau cùng.
- Có chuông reo khi đang nghe thử thì hủy lần nghe thử và báo cho người dùng.

## Các file chính

- `src/logic/alarm.js`: giờ reo, trạng thái, mức to dần. Chạy được bằng Node.
- `src/audio/alarm-player.js`: phát chuông.
- `src/audio/ticker.worker.js`: đồng hồ không bị trình duyệt làm chậm khi tab ẩn.
- `src/ui/useAlarms.js`, `src/ui/Alarm.jsx`: theo dõi giờ và giao diện.

## Theo luật báo thức của bản demo

Lấy luật, không chép code: tự dừng sau 60 giây, quá 60 giây thì tính là lỡ, tải lại vẫn giữ lịch và yêu cầu bật lại âm, chuông bị tắt ở tab khác thì tab này cũng dừng.

## Dữ liệu

- `users[id].alarm`: giờ đã đặt. `users[id].quickTest`: lần thử 5 giây.
- `alarmLogs`: theo T-003, thêm `scheduledAt`, `startGain`, `stoppedGain` và trạng thái `missed`.

## Giới hạn

- Chuông chỉ reo khi tab còn mở và máy không ngủ.
- Chưa gợi ý đổi mức bắt đầu từ mức phát lúc bấm. Mới chỉ lưu và hiển thị.
- Công cụ AI và thư viện: như `docs/status-phase-1.md`. Phase này không thêm thư viện.
