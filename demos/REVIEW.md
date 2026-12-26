# Sona V3 · Biên bản phản biện prototype

Ba vai trò phản biện gồm UX phòng, báo thức và reviewer tích hợp. Điểm do reviewer nội bộ đánh giá sau khi đọc mã và kết quả kiểm thử. Đây không phải phần trăm người dùng thành công, độ chính xác âm học hay chứng nhận vận hành.

## Luồng 47 → 88 → 92/100

| Hạng mục | Điểm | Giới hạn |
|---|---:|---|
| Hồ sơ | 19/20 | Chưa phân biệt các loại loa thực tế |
| Phòng | 19/20 | Lời mời chưa tự hết hạn |
| Gợi ý và riêng tư | 14/15 | Chia sẻ theo tài khoản, chưa tách từng phòng |
| Báo thức | 22/25 | Chuyển tài khoản, tải lại hoặc xung đột tab có thể tắt âm |
| Khôi phục | 9/10 | Chưa hợp nhất các chỉnh sửa đồng thời |
| Kiểm thử | 9/10 | Chưa có người thật sử dụng trên nhiều máy |

## Kỹ thuật prototype 86 → 91/100

| Hạng mục | Điểm | Bằng chứng |
|---|---:|---|
| Quy tắc nghiệp vụ | 24/25 | sona-core.js tách chọn âm, ngưỡng, ngày hẹn và vòng đời lịch |
| Dữ liệu | 18/20 | Kiểm tra cấu trúc, giữ bản lỗi, phát hiện tab khác thay đổi |
| Âm thanh | 18/20 | Thử loa chủ động, giới hạn thời gian, xử lý gián đoạn |
| Kiểm thử | 19/20 | Một bộ Node và bốn bộ Chrome, gồm 1.296 tổ hợp điểm hồ sơ |
| Bảo trì | 12/15 | Logic dùng chung tách riêng, giao diện vẫn phụ thuộc biến toàn cục và xử lý sự kiện nội tuyến |

## Các điểm đã tranh luận

- **Tự đổi âm hay chỉ gợi ý?** Giữ quyền quyết định ở người đặt. Số lượt nghe trên máy khác không đặc trưng cho loa và vị trí hiện tại.
- **Phòng hai người có được so sánh?** Vẫn hẹn được. Gợi ý tự động cần ít nhất ba bạn cùng phòng đã đồng ý và không ai thiếu dữ liệu. Đây là lựa chọn thận trọng của prototype, không đảm bảo ẩn danh.
- **Tải lại có tự bật loa?** Khôi phục lịch, yêu cầu bật lại âm. Tab cũ dừng khi phát hiện dữ liệu bị thay đổi ở tab khác. Đã tái hiện lỗi hủy ở tab B mà tab A vẫn reo, sau đó bổ sung tests/tabs.cjs.
- **Hồ sơ phiên bản cũ** có thể lưu âm dưới 4/5. Giữ dữ liệu để người dùng chọn lại và chặn hẹn bằng âm không đạt.

Chưa chấm mức sẵn sàng production. Xem [điều kiện phát hành](PRODUCTION.md) trước khi triển khai.
