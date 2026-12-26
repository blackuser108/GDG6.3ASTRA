// Đồng hồ chạy ngoài trang chính. Trình duyệt làm chậm hẹn giờ của tab bị ẩn, có khi mỗi phút mới chạy một lần,
// nhưng không làm chậm đồng hồ ở đây.
setInterval(() => postMessage(0), 200)
