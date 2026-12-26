# GDG6.3ASTRA · Sona

Sona giúp người ở chung phòng chọn báo thức cá nhân. **V3 là bản mới nhất.** Mỗi người lưu kết quả nghe thử vào hồ sơ một lần. Khi phòng thay đổi thành viên, Sona dùng lại kết quả đó để gợi ý âm.

## Mở demo

[Tải bộ V3](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer-V3.zip), giải nén và mở **sona-profile.html** bằng Chrome. Chọn **Sơ đồ V3** để xem luồng. Không cần cài đặt.

1. Chọn **Xem hồ sơ**, đổi âm rồi chọn **Phòng mới**.
2. Mời một bạn, đổi tài khoản ở vùng xanh đậm để nhận lời mời.
3. Trở lại tài khoản đầu tiên, mở **Báo thức của tôi** và chọn **Thử sau 5 giây**.

| Phiên bản | Tải về | Mở sau khi giải nén | Tài liệu |
|---|---|---|---|
| V3 · Hồ sơ dùng lại ở nhiều phòng | [ZIP](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer-V3.zip) | sona-profile.html | [Luồng V3](demos/SONA-V3.md) |
| V2 · Bốn tài khoản mô phỏng | [ZIP](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer-V2.zip) | sona-room.html | [Luồng V2](demos/SONA-V2.md) |
| V1 · Ba người chung laptop | [ZIP](https://github.com/blackuser108/GDG6.3ASTRA/raw/refs/heads/main/demos/Sona-Designer.zip) | sona-demo.html | Mở sona-flow.html |

V3 có tự nghe thử và thử loa bằng Web Audio. Báo thức mặc định chỉ hiển thị. Tải lại hoặc chuyển tài khoản sẽ tắt âm. Các tài khoản được mô phỏng và dữ liệu lưu trong trình duyệt hiện tại. Xem [điều kiện phát hành](demos/PRODUCTION.md). Kết quả nghe khi thức không đảm bảo người khác sẽ ngủ tiếp.

## Chạy ứng dụng

Ứng dụng phát âm thật, khác với các demo ở trên. Cần Node.js từ 22.12 và Chrome.

```
git clone https://github.com/blackuser108/GDG6.3ASTRA.git
cd GDG6.3ASTRA
npm install
npm run dev
```

Mở http://localhost:5173 và tạo hồ sơ.

1. Chọn **Tự nghe thử**, kéo tới mức vừa đủ nghe rồi nghe 22 lượt, khoảng 2 phút. Sona tìm mức nhỏ nhất bạn nghe được.
2. Mở **Báo thức**, đặt giờ hoặc bấm **Thử sau 5 giây**. Chuông bắt đầu từ mức đó rồi to dần. Bấm **Đã nghe** để dừng.
3. Mở **Phòng** để tạo phòng, mời các hồ sơ khác và so mức nghe. Đổi phòng không phải đo lại.
4. Mở **Thử trong phòng** để cả phòng cùng nghe 10 lượt, so mức đã lưu với chuông thường.

Chuông chỉ reo khi tab còn mở và máy không ngủ. Hồ sơ lưu trong trình duyệt, theo đúng địa chỉ này. Nếu cổng 5173 đang bận, hãy tắt chương trình đang dùng cổng đó rồi chạy lại.

Chạy kiểm thử: `npm test` và `node tests/chon-am/run.mjs`. Tạo bản build: `npm run build`.

[Ghi chú chung về demo](.shared-memory/README.md)
