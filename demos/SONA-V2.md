> **[ARCHIVED — bản mẫu HTML tĩnh dự phòng]** Lưu để tham khảo giao diện cũ; không triển khai lên Vercel live (chỉ tải ZIP hoặc mở cục bộ). Phiên bản hiện hành là ứng dụng `sona/` trên nhánh `main`.

# Sona V2 · Phòng chung, báo thức riêng

Bản V2 thay đổi phạm vi một máy trong SONA.md. Bản HTML mô phỏng bốn phiên trên một tab, không có đăng nhập, gửi lời mời, đồng bộ, đo hay phát âm thật. Tải lại sẽ đặt lại dữ liệu.

## Xem thử

Mở sona-room.html. Chọn **Tạo từ đầu** để An tạo phòng, mời Bình, Chi và Dũng. Đổi tài khoản ở vùng xanh đậm để nhận lời mời. Mỗi người chọn **Tự nghe thử** và lưu một mẫu. Có thể vào **Âm cá nhân** trước khi nhận lời mời.

Chọn **Phòng mẫu** để bỏ qua thiết lập. Đặt giờ cho Bình rồi chọn **Thử sau 5 giây**. Chuyển sang An. Máy Bình hiện trạng thái reo, màn hình An không đổi. Quay lại Bình và bấm **Đã nghe**.

## Quy tắc cho bản web

- Phòng quản lý thành viên. Chủ phòng không đặt âm hoặc giờ thay người khác.
- Hồ sơ âm thuộc về tài khoản và thiết bị phát. Mỗi người có thể chọn cùng tần số với người khác. Thiếu hồ sơ thì yêu cầu thử âm, không lấy hồ sơ của bạn cùng phòng.
- Khi đến giờ, chỉ thiết bị đã đặt báo thức được phát âm đã lưu. Dừng báo thức theo từng người và lần hẹn. Hai người đặt trùng giờ vẫn hoạt động độc lập.
- Đề xuất khi triển khai thật dùng ba trạng thái lời mời (đang chờ, đã tham gia, từ chối), báo lỗi nếu loa bị chặn và yêu cầu xác nhận lại khi đổi thiết bị.
- Tự thử chỉ cho biết người đặt có nghe được trên máy mình. Để đánh giá mức làm phiền, chọn **Thử trong phòng**. Một máy phát, ba máy nhận phản hồi riêng. Nếu có bạn nghe thấy, có thể thử âm khác. Không cam kết người khác sẽ không thức giấc.

Các tần số, số lượt và tên trong demo chỉ để minh họa giao diện.
