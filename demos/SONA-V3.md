> **[ARCHIVED — bản mẫu HTML tĩnh dự phòng]** Lưu để tham khảo và dự phòng ngoại tuyến; không triển khai lên Vercel live (chỉ tải ZIP hoặc mở cục bộ). Phiên bản hiện hành là ứng dụng `sona/` trên nhánh `main`.

# Sona V3 · Đo một lần, dùng lại ở mọi phòng

Giải nén toàn bộ, giữ sona-core.js cạnh tệp HTML rồi mở **sona-profile.html** bằng Chrome. Mọi tài khoản ở thanh xanh đều là vai mô phỏng trong cùng trình duyệt. Chọn **Sơ đồ V3** để xem hành trình.

## Demo nhanh cho designer

1. Mở **Xem hồ sơ** của An. Bốn tài khoản ban đầu có số liệu mẫu. Chọn một âm đạt từ 4/5 lượt rồi tạo **Phòng mới**.
2. Mời Bình. Chuyển sang Bình để thử từ chối hoặc tham gia. Người tạo có thể hủy lời mời, chuyển quyền, gỡ thành viên hoặc xóa phòng khi chỉ còn mình họ. Những thao tác này giữ nguyên hồ sơ.
3. Chọn **Mời tài khoản mẫu mới** để thấy người chưa có hồ sơ. Họ có thể tham gia trước, nhưng cần chọn âm trước khi đặt giờ. Bấm **Bắt đầu đo** để tự nghe 22 lượt có hai lượt im lặng. Bấm **Dừng ngay** để bỏ dở. Nếu đánh dấu nghe ở cả hai lượt im lặng hoặc không có âm đạt 4/5, kết quả cũ được giữ.
4. Quay về An, chọn **Báo thức của tôi** rồi **Thử sau 5 giây**. Mặc định chỉ có hình ảnh. Muốn có tiếng, tháo tai nghe, giảm âm lượng, bấm **Thử loa** và tích **Bật âm lần này** trước khi hẹn.
5. Thử **Đã nghe**, dừng không xác nhận, hoặc chờ tự dừng sau 60 giây. Tải lại giữ lịch nhưng tắt âm. Muốn bật lại phải hủy và hẹn lại.

## Quy tắc đề xuất trong prototype

- Mỗi người có một âm mặc định và một lịch đang hoạt động. Không tự đổi âm khi danh sách phòng thay đổi.
- Quyền dùng kết quả để gợi ý mặc định tắt. Công tắc áp dụng cho tất cả phòng của tài khoản, lưu kết quả đo mới sẽ tắt lại. Chỉ gợi ý khi có ít nhất ba bạn cùng phòng, tất cả đều đồng ý và có dữ liệu. Ngưỡng này là lựa chọn thiết kế để hạn chế suy đoán kết quả cá nhân, cần đánh giá thêm.
- Trong các âm người đặt nghe từ 4/5, ưu tiên tổng lượt nghe của các bạn thấp nhất, sau đó ưu tiên người đặt nghe rõ hơn. Người dùng tự quyết định có thay âm trong hồ sơ hay không. Khác biệt loa, âm lượng và vị trí khiến kết quả chỉ mang tính tham khảo.
- Thử chung trong phòng là mô phỏng phản hồi. Nghe thử cá nhân và thử loa sử dụng Web Audio. Không thu mic, không đo thính lực, không đảm bảo người khác sẽ ngủ tiếp.

## Giới hạn và kiểm thử

Dữ liệu lưu bằng localStorage, có thể mất nếu đổi máy, đổi đường dẫn hoặc xóa dữ liệu trình duyệt. Khi tab khác thay đổi dữ liệu, tab cũ dừng và yêu cầu tải lại. Không có xác thực hay đồng bộ đa máy trong HTML. Đổi tài khoản tắt âm. Giữ máy thức và tab mở. Không dùng làm báo thức duy nhất.

Chạy node tests/core.cjs từ thư mục demos để kiểm tra dữ liệu và 1.296 tổ hợp hồ sơ. Bốn bài kiểm thử trình duyệt dùng Node.js, Playwright và Chrome. Chạy lần lượt từ thư mục demos bằng node tests/profile.cjs, node tests/rooms.cjs, node tests/alarm.cjs và node tests/tabs.cjs. Các ca âm thanh tắt đầu ra để kiểm tra logic. Câu trả lời tự động không phải số đo của người thật.

Xem [kiến trúc và điều kiện phát hành](PRODUCTION.md).
