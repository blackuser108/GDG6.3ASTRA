# Sona V3 · Đo một lần, dùng lại ở mọi phòng

Mở sona-profile.html. Chọn **Xem hồ sơ**, chọn một âm, tạo **Phòng mới** rồi mời thêm tài khoản. Đổi tài khoản trên nền xanh để nhận lời mời. Quay lại chủ phòng để gỡ thành viên. Tải lại trang để xem hồ sơ vẫn còn. Mở **Báo thức của tôi** để xem gợi ý theo phòng.

## Quy tắc sản phẩm

- Lần đầu, mỗi người tự nghe thử. Lưu số lượt nghe theo từng tần số, mức phát, thiết bị, ngày thử và âm mặc định theo ID tài khoản. Người dùng có thể chủ động cập nhật. Không cần ghi âm giọng nói.
- Phòng lưu thành viên theo ID. Rời, đổi hoặc xóa phòng không xóa hồ sơ. Lần sau vào thẳng hẹn giờ.
- Khi danh sách thay đổi, tính lại gợi ý từ dữ liệu đã có. Chỉ dùng hồ sơ của người đã tham gia. Thiếu hồ sơ thì báo thiếu dữ liệu, vẫn cho đặt âm riêng. Không tự thay đổi âm đã lưu hay báo thức đã hẹn.
- Ví dụ về cách gợi ý trong demo là lọc mẫu người đặt nghe từ 4/5 lượt, rồi so tổng lượt nghe của các bạn còn lại. Khác biệt loa, âm lượng và vị trí khiến gợi ý chỉ mang tính tham khảo. Thử trong phòng là tùy chọn.

## Giới hạn prototype

Demo có sẵn hồ sơ mẫu, lưu bằng localStorage trong trình duyệt hiện tại. Hẹn giờ chỉ chạy khi tab còn mở, tải lại sẽ hủy bộ đếm. Không có đăng nhập, phát âm hay đồng bộ thật. Bản web cần cơ sở dữ liệu gắn với tài khoản và quyền truy cập riêng cho hồ sơ.
