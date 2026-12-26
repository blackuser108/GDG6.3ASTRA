# Sona · Điều kiện chuyển từ demo sang sản phẩm

Đây là **đề xuất kỹ thuật**. Đổi tài khoản trong một trang chỉ mô phỏng các thành viên. Để phát hành, cần kiểm tra nhiều phiên đăng nhập trên nhiều máy, có lưu trữ phía máy chủ và có bằng chứng phát âm trên thiết bị thật.

## 1. Ai quyết định điều gì?

Trình duyệt phụ trách tương tác, thử loa và phát âm trên thiết bị được chọn. API xác thực người dùng, kiểm tra quyền từng thao tác, quản lý phòng và tính gợi ý. Cơ sở dữ liệu quan hệ giữ bản ghi chính. Máy chủ chỉ gửi sự kiện cập nhật cho phiên có quyền. Mỗi lần mất kết nối, ứng dụng đọc lại phiên bản mới nhất trước khi tiếp tục ghi.

| Bản ghi | Khóa và dữ liệu tối thiểu | Bất biến |
|---|---|---|
| Hồ sơ | user_id, version, preferred_hz, updated_at | Chỉ chính chủ đọc bảng kết quả, cập nhật và xóa hồ sơ. Không phụ thuộc phòng. |
| Kết quả thử | user_id, version, hz, hits, trials, gain, output_hint, tested_at, source | Mỗi tần số có một hàng cho mỗi phiên bản. Chỉ chấp nhận tần số trong danh mục, 0 ≤ hits ≤ trials. Phân biệt mẫu và tự thử. |
| Phòng | room_id, owner_id, revision | Đúng một chủ trong các thành viên đang tham gia. Chuyển chủ và rời phòng trong cùng giao dịch nếu chủ muốn rời. |
| Thành viên và lời mời | room_id, user_id, state, expires_at, consent | Duy nhất theo cặp phòng và người. Chỉ người nhận chấp nhận hoặc từ chối. Chỉ chủ được mời, hủy mời và gỡ. |
| Thiết bị | device_id, user_id, revoked_at | Phiên phát phải thuộc chủ báo thức. Không định danh bằng tên máy hay mã phòng. |
| Lần hẹn | alarm_id, user_id, device_id, due_at_utc, timezone, hz, gain, state, version | Lưu bản sao âm tại lúc đặt. Đổi phòng, đổi gợi ý, cập nhật hồ sơ hoặc xóa phòng không sửa lần hẹn. |

## 2. Giao dịch và đồng bộ

Lấy danh tính từ phiên đã xác thực. Từ chối mặc định và kiểm quyền với từng tài nguyên, kể cả khi kết nối lại. Tách bản demo khỏi bản triển khai, bỏ bộ chuyển tài khoản mẫu. Dùng HTTPS, cookie phiên HttpOnly, Secure và SameSite, kiểm tra nguồn yêu cầu thay đổi dữ liệu. Không ghi mã phiên, định danh loa hay bảng kết quả nghe vào nhật ký.

| Thao tác đề xuất | Điều kiện và hành vi |
|---|---|
| PUT /me/profile | Xác minh phiên bản qua If-Match. Lưu hồ sơ và các điểm nghe trong cùng giao dịch. Nếu phiên bản cũ, trả 412, yêu cầu xem lại trước khi ghi. |
| POST /rooms/{id}/invitations | Chủ phòng mời tài khoản đích. Giới hạn tần suất. Không công khai danh bạ toàn hệ thống. |
| POST /invitations/{id}/accept | Khóa hàng mời, kiểm người nhận, thời hạn và trạng thái. Chấp nhận lặp lại không tạo thêm thành viên. Lời mời bị thu hồi hoặc hết hạn không có hiệu lực. |
| DELETE /rooms/{id}/members/{uid} | Thành viên tự rời hoặc chủ gỡ người khác. Tăng revision, thu hồi kết nối, vô hiệu gợi ý cũ và kết thúc vòng thử chung đang mở. |
| GET /rooms/{id}/recommendation | Chỉ thành viên hiện tại, chỉ cho chính người gọi. Trả âm đề xuất, mức đầy đủ dữ liệu và revision. Không trả điểm từng bạn. |
| POST /me/alarms | Kiểm quyền sở hữu thiết bị và âm đã chọn. Dùng Idempotency-Key theo người, lưu một lần hẹn duy nhất. Thiết bị xác nhận sẵn sàng trước khi hiển thị trạng thái đã bật. |
| POST /me/alarms/{id}/events | Xác thực phiên thiết bị và phiên bản. Loại sự kiện trùng theo event_id. Không chuyển ngược từ trạng thái kết thúc. |

Khi hai máy cùng sửa phòng, yêu cầu revision mới nhất. Trả 409 nếu thao tác không còn hợp lệ. Khi mất mạng, báo rõ phần chưa đồng bộ. Dừng âm tại máy ngay cả khi API lỗi, lưu sự kiện dừng để gửi lại. Khi đăng xuất hoặc thu hồi thiết bị, hủy lịch cục bộ và dọn dữ liệu riêng. Khi xóa tài khoản, xử lý chuyển chủ, hủy lịch, xóa hồ sơ và phản hồi theo chính sách lưu trữ công bố trước khi phát hành.

## 3. Gợi ý theo phòng

1. Lấy các âm chính chủ nghe ít nhất 4/5 lượt trong cùng quy trình thử. Không đủ dữ liệu thì giữ lựa chọn thủ công, hiển thị lý do và cho phép thử lại.
2. Chỉ tính người đã tham gia và đồng ý dùng dữ liệu. Loại người đang chờ, người đã rời và hồ sơ thiếu bộ tần số tương ứng. Không biến dữ liệu thiếu thành 0 lượt nghe.
3. Tính trên cùng tập người cho mọi âm. Chọn tổng lượt nghe của bạn cùng phòng thấp nhất. Khi hòa, ưu tiên người đặt nghe rõ hơn, rồi âm ưa thích, rồi thứ tự danh mục. Không tự đổi âm.
4. Phòng nhỏ dễ suy ra câu trả lời từ tổng. Đề xuất chỉ trả gợi ý nhóm khi ít nhất ba bạn khác đồng ý, không hiện tổng chi tiết. Phòng nhỏ hơn vẫn đặt âm riêng được. Đây là phương án giảm lộ dữ liệu, chưa bảo đảm ẩn danh.
5. Đổi loa, mức phát hoặc vị trí có thể làm kết quả thay đổi. Cho thử nhanh trên loa thực tế. Không tuyên bố đo thính lực hay bảo đảm người khác không thức giấc.

## 4. Vòng đời báo thức

Người dùng chọn giờ địa phương, xác nhận ngày và thiết bị. Giờ đã qua chuyển sang hôm sau. Nếu múi giờ có giờ trùng hoặc giờ bị bỏ qua, yêu cầu chọn thời điểm rõ ràng. Lưu mốc UTC tuyệt đối và múi giờ gốc.

- **Chưa sẵn sàng → Đã hẹn.** Bật âm bằng thao tác người dùng, thử loa ở mức nhỏ và cho xác nhận. Nếu không mở được âm, hiển thị lỗi hoặc cho chọn chỉ báo bằng hình ảnh. Không báo đã sẵn sàng phát âm nếu chưa qua bước này.
- **Đã hẹn → Đang reo, đã hủy, lỗi hoặc bỏ lỡ.** Chỉ một tab sở hữu quyền phát trên thiết bị tại một thời điểm. Đối chiếu thời gian tuyệt đối khi mở lại trang và khi máy thức. Đề xuất sau 60 giây trễ thì ghi bỏ lỡ thay vì reo bù. Ghi rõ cần kích hoạt lại âm khi tải lại nếu trình duyệt yêu cầu.
- **Đang reo → Đã xác nhận hoặc hết giờ.** Dừng bằng một thao tác. Đề xuất tự dừng sau 60 giây. Phân biệt yêu cầu phát, phát lỗi và người dùng bấm xác nhận. Không suy ra người dùng nghe thấy chỉ từ việc bộ đếm về 0.

[Trình duyệt có thể trì hoãn bộ hẹn giờ](https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout#reasons_for_delays_longer_than_specified) và [chặn phát âm tự động](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay). Giới hạn bản web ở tab đang mở, máy thức và loa hoạt động. Nếu cần reo khi đóng trình duyệt, phải chọn cơ chế báo thức cấp hệ điều hành và kiểm tra riêng trước khi cam kết.

## 5. Điều kiện phát hành

| Kiểm tra bắt buộc | Bằng chứng cần lưu |
|---|---|
| Bốn tài khoản trên bốn máy, cùng giờ và khác giờ | Nhật ký từng lần hẹn và xác nhận tại loa. Không phát nhầm máy, không reo trùng khi mở hai tab. |
| Dữ liệu và quyền | Kiểm thử API từ phiên không đăng nhập, thành viên, chủ phòng, người bị gỡ. Không đọc hồ sơ người khác, không sửa báo thức người khác. Rà soát theo [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html). |
| Xung đột và khôi phục | Hai phiên cùng nhận hoặc hủy lời mời, mất mạng khi dừng, tải lại, phiên hết hạn, xóa phòng, dữ liệu cũ hoặc hỏng. Kiểm tra không mất hồ sơ và không khôi phục lịch đã hủy. |
| Độ trễ và lỗi | Ghi độ trễ từ giờ hẹn đến lúc phát, tỉ lệ bỏ lỡ và lỗi mở loa trên từng tổ hợp máy, hệ điều hành và trình duyệt hỗ trợ. Tách kiểm thử tab nền, khóa màn hình, máy ngủ và đổi loa. |
| Khả năng sử dụng | Hoàn thành đặt và dừng bằng bàn phím, đọc trạng thái bằng trình đọc màn hình, không mất nút dừng khi thu nhỏ. Kiểm tra hủy, từ chối, thử lại và dữ liệu thiếu. |
| Vận hành | Thử khôi phục bản sao lưu, quay lui phiên bản lỗi, cảnh báo khi tỉ lệ bỏ lỡ tăng. Thử xóa dữ liệu và kiểm tra nhật ký đã loại thông tin riêng tư. |

Chưa có bằng chứng trên thì chỉ giới thiệu là prototype. Điểm thiết kế dù cao cũng không thay thế điều kiện phát hành.
